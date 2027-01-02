package com.cloudresilience.modules.orders.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.HashSet;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Authoritative coupon eligibility, exact discount allocation and serialized redemption. */
@Service
public class PromotionService {
    public record CartLine(UUID productId, BigDecimal lineTotal) {}
    public record Quote(boolean applied, String code, String message, BigDecimal subtotal,
            BigDecimal eligibleSubtotal, BigDecimal discountAmount, BigDecimal totalAfterDiscount,
            String currency) {}
    public record Redemption(UUID promotionId, String code, BigDecimal discountAmount,
            Map<UUID, BigDecimal> lineDiscounts) {
        public boolean applied() { return promotionId != null; }
    }

    private final JdbcTemplate jdbc;

    public PromotionService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional(readOnly = true)
    public Quote quote(String rawCode, List<CartLine> cart, UUID customerId, String customerEmail, String currency) {
        BigDecimal subtotal = subtotal(cart);
        try {
            RedemptionResult result = evaluate(rawCode, cart, subtotal, customerId, normalizeEmail(customerEmail), currency, false);
            if (result.rejection() != null) return rejected(rawCode, subtotal, currency, result.rejection());
            return new Quote(true, result.redemption().code(), "Code is valid. Discount is subject to availability at checkout.",
                    subtotal, result.eligibleSubtotal(), result.redemption().discountAmount(),
                    subtotal.subtract(result.redemption().discountAmount()).setScale(2), currency);
        } catch (ResponseStatusException invalid) {
            return rejected(rawCode, subtotal, currency, "Enter a valid promotion code.");
        }
    }

    /** Must be called inside checkout's transaction before creating the order; the rule row lock serializes limits. */
    @Transactional
    public Redemption redeemForCheckout(String rawCode, List<CartLine> cart, BigDecimal subtotal,
            UUID customerId, String customerEmail, String currency) {
        if (rawCode == null || rawCode.isBlank()) return none();
        RedemptionResult result = evaluate(rawCode, cart, subtotal, customerId, normalizeEmail(customerEmail), currency, true);
        if (result.rejection() != null) throw new ResponseStatusException(HttpStatus.CONFLICT, result.rejection());
        return result.redemption();
    }

    @Transactional
    public void recordReservation(Redemption redemption, UUID orderId, UUID customerId, String customerEmail) {
        if (!redemption.applied()) return;
        String email = normalizeEmail(customerEmail);
        jdbc.update("""
                INSERT INTO promotion_redemptions(id,promotion_id,order_id,customer_id,guest_email,
                    coupon_code_snapshot,discount_amount,status)
                VALUES(?,?,?,?,?,?,?,'RESERVED')
                """, UUID.randomUUID(), redemption.promotionId(), orderId, customerId,
                customerId == null ? email : null, redemption.code(), redemption.discountAmount());
    }

    @Transactional
    public void settle(UUID orderId, boolean paid) {
        jdbc.update("""
                UPDATE promotion_redemptions SET status=?,updated_at=CURRENT_TIMESTAMP
                WHERE order_id=? AND status='RESERVED'
                """, paid ? "REDEEMED" : "RELEASED", orderId);
    }

    @Transactional
    public void release(UUID orderId) {
        jdbc.update("""
                UPDATE promotion_redemptions SET status='RELEASED',updated_at=CURRENT_TIMESTAMP
                WHERE order_id=? AND status IN ('RESERVED','REDEEMED')
                """, orderId);
    }

    private RedemptionResult evaluate(String rawCode, List<CartLine> cart, BigDecimal subtotal,
            UUID customerId, String email, String currency, boolean lock) {
        String code = normalizeCode(rawCode);
        if (code.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a promotion code");
        String sql = """
                SELECT id,code,discount_type,discount_value,currency,minimum_subtotal,max_redemptions,
                    max_per_customer,active,starts_at<=CURRENT_TIMESTAMP valid_from,ends_at>CURRENT_TIMESTAMP valid_until
                FROM promotions WHERE code=?
                """ + (lock ? " FOR UPDATE" : "");
        List<Rule> rules = jdbc.query(sql, (rs, row) -> new Rule(rs.getObject("id", UUID.class), rs.getString("code"),
                rs.getString("discount_type"), rs.getBigDecimal("discount_value"), rs.getString("currency")==null?null:rs.getString("currency").trim(),
                rs.getBigDecimal("minimum_subtotal"), rs.getInt("max_redemptions"), rs.getInt("max_per_customer"),
                rs.getBoolean("active"), rs.getBoolean("valid_from"), rs.getBoolean("valid_until")), code);
        if (rules.isEmpty()) return rejectedResult("That promotion code is not available.");
        Rule rule = rules.getFirst();
        if (!rule.active() || !rule.validFrom() || !rule.validUntil()) return rejectedResult("That promotion code is not currently active.");
        if (subtotal.compareTo(rule.minimumSubtotal()) < 0)
            return rejectedResult("This code requires a minimum cart subtotal of " + rule.minimumSubtotal().toPlainString() + " " + currency + ".");
        if (rule.currency() != null && !rule.currency().equals(currency)) return rejectedResult("This code does not apply to the cart currency.");

        List<UUID> eligible = eligibleProducts(rule.id(), cart.stream().map(CartLine::productId).toList());
        BigDecimal eligibleSubtotal = cart.stream().filter(line -> eligible.contains(line.productId()))
                .map(CartLine::lineTotal).reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2);
        if (eligibleSubtotal.signum() <= 0) return rejectedResult("This code does not apply to the items in your cart.");
        int totalUses = jdbc.queryForObject("SELECT count(*) FROM promotion_redemptions WHERE promotion_id=? AND status IN ('RESERVED','REDEEMED')",
                Integer.class, rule.id());
        if (totalUses >= rule.maxRedemptions()) return rejectedResult("This promotion has reached its redemption limit.");
        String emailKey = email == null ? "" : email;
        int customerUses = jdbc.queryForObject("""
                SELECT count(*) FROM promotion_redemptions WHERE promotion_id=? AND status IN ('RESERVED','REDEEMED')
                    AND ((CAST(? AS UUID) IS NOT NULL AND customer_id=?) OR lower(coalesce(guest_email,''))=?
                        OR customer_id IN (SELECT id FROM users WHERE lower(email)=?))
                """, Integer.class, rule.id(), customerId, customerId, emailKey, emailKey);
        if (customerUses >= rule.maxPerCustomer()) return rejectedResult("This code has already been used the maximum number of times for this customer.");

        BigDecimal discount = rule.discountType().equals("PERCENTAGE")
                ? eligibleSubtotal.multiply(rule.discountValue()).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP)
                : rule.discountValue().min(eligibleSubtotal).setScale(2, RoundingMode.UNNECESSARY);
        discount = discount.min(eligibleSubtotal).setScale(2, RoundingMode.UNNECESSARY);
        if (discount.signum() <= 0) return rejectedResult("This code does not produce a discount for the current cart.");
        Map<UUID, BigDecimal> lineDiscounts = allocate(cart, eligible, eligibleSubtotal, discount);
        return new RedemptionResult(new Redemption(rule.id(), rule.code(), discount, lineDiscounts), eligibleSubtotal, null);
    }

    private List<UUID> eligibleProducts(UUID promotionId, List<UUID> cartProductIds) {
        List<UUID> direct = jdbc.query("SELECT product_id FROM promotion_eligible_products WHERE promotion_id=?",
                (rs, row) -> rs.getObject(1, UUID.class), promotionId);
        List<UUID> categories = jdbc.query("SELECT category_id FROM promotion_eligible_categories WHERE promotion_id=?",
                (rs, row) -> rs.getObject(1, UUID.class), promotionId);
        if (direct.isEmpty() && categories.isEmpty()) return cartProductIds;
        Set<UUID> eligible = new HashSet<>(direct);
        if (!categories.isEmpty()) {
            String placeholders = String.join(",", java.util.Collections.nCopies(categories.size(), "?"));
            Object[] parameters = categories.toArray();
            List<UUID> categoryProducts = jdbc.query("""
                    WITH RECURSIVE eligible_categories(id) AS (
                        SELECT id FROM categories WHERE id IN (%s) AND active
                        UNION
                        SELECT child.id FROM categories child
                        JOIN eligible_categories parent ON child.parent_category_id=parent.id
                        WHERE child.active
                    )
                    SELECT p.id FROM products p JOIN eligible_categories c ON c.id=p.category_id
                    WHERE p.status='ACTIVE'
                    """.formatted(placeholders), parameters,
                    (rs, row) -> rs.getObject(1, UUID.class));
            eligible.addAll(categoryProducts);
        }
        return cartProductIds.stream().filter(eligible::contains).distinct().toList();
    }

    private Map<UUID, BigDecimal> allocate(List<CartLine> cart, List<UUID> eligible, BigDecimal eligibleSubtotal,
            BigDecimal discount) {
        List<CartLine> sorted = cart.stream().filter(line -> eligible.contains(line.productId()))
                .sorted(Comparator.comparing(CartLine::productId)).toList();
        Map<UUID, BigDecimal> allocations = new LinkedHashMap<>();
        BigDecimal remaining = discount;
        for (int index = 0; index < sorted.size(); index++) {
            CartLine line = sorted.get(index);
            BigDecimal amount = index == sorted.size() - 1 ? remaining
                    : discount.multiply(line.lineTotal()).divide(eligibleSubtotal, 2, RoundingMode.DOWN);
            amount = amount.min(line.lineTotal()).setScale(2, RoundingMode.UNNECESSARY);
            allocations.put(line.productId(), amount);
            remaining = remaining.subtract(amount).setScale(2, RoundingMode.UNNECESSARY);
        }
        if (remaining.signum() != 0) throw new IllegalStateException("Promotion allocation did not balance");
        return Map.copyOf(allocations);
    }

    private BigDecimal subtotal(List<CartLine> cart) {
        return cart.stream().map(CartLine::lineTotal).reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2);
    }
    private String normalizeCode(String code) { return code == null ? "" : code.strip().toUpperCase(java.util.Locale.ROOT); }
    private String normalizeEmail(String email) { return email == null ? null : email.strip().toLowerCase(java.util.Locale.ROOT); }
    private Redemption none() { return new Redemption(null, null, new BigDecimal("0.00"), Map.of()); }
    private RedemptionResult rejectedResult(String message) { return new RedemptionResult(none(), BigDecimal.ZERO.setScale(2), message); }
    private Quote rejected(String rawCode, BigDecimal subtotal, String currency, String message) {
        return new Quote(false, normalizeCode(rawCode), message, subtotal, BigDecimal.ZERO.setScale(2),
                BigDecimal.ZERO.setScale(2), subtotal, currency);
    }
    private record Rule(UUID id, String code, String discountType, BigDecimal discountValue, String currency,
            BigDecimal minimumSubtotal, int maxRedemptions, int maxPerCustomer, boolean active,
            boolean validFrom, boolean validUntil) {}
    private record RedemptionResult(Redemption redemption, BigDecimal eligibleSubtotal, String rejection) {}
}
