package com.cloudresilience.modules.orders.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import com.cloudresilience.modules.events.application.AdminAuditService;
import com.cloudresilience.modules.identity.application.UserPrincipal;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Collections;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Restricted administration for the existing demo promotion rules. */
@RestController
@RequestMapping("/api/v1/admin/promotions")
@PreAuthorize("hasRole('ADMIN')")
public class AdminPromotionController {
    public record PromotionView(UUID id, String code, String discountType, BigDecimal discountValue,
            String currency, BigDecimal minimumSubtotal, OffsetDateTime startsAt, OffsetDateTime endsAt,
            int maxRedemptions, int maxPerCustomer, boolean active, long redemptions, OffsetDateTime createdAt,
            List<UUID> eligibleProductIds, List<UUID> eligibleCategoryIds) {}

    public record CreatePromotionRequest(
            @NotBlank @Size(min = 3, max = 32) @Pattern(regexp = "[A-Za-z0-9_-]+") String code,
            @NotNull DiscountType discountType,
            @NotNull @DecimalMin(value = "0.01") @Digits(integer = 12, fraction = 2) BigDecimal discountValue,
            @Pattern(regexp = "[A-Za-z]{3}") String currency,
            @NotNull @DecimalMin(value = "0.00") @Digits(integer = 12, fraction = 2) BigDecimal minimumSubtotal,
            @NotNull OffsetDateTime startsAt,
            @NotNull OffsetDateTime endsAt,
            @Min(1) @Max(10000000) int maxRedemptions,
            @Min(1) @Max(10000000) int maxPerCustomer,
            @Size(max = 300) List<@NotNull UUID> eligibleProductIds,
            @Size(max = 100) List<@NotNull UUID> eligibleCategoryIds) {}

    public record ActiveRequest(@NotNull Boolean active) {}
    public enum DiscountType { PERCENTAGE, FIXED }

    private final JdbcTemplate jdbc;
    private final AdminAuditService audit;

    public AdminPromotionController(JdbcTemplate jdbc, AdminAuditService audit) { this.jdbc = jdbc; this.audit = audit; }

    @GetMapping
    public List<PromotionView> list() {
        List<PromotionView> promotions = jdbc.query("""
                SELECT p.id,p.code,p.discount_type,p.discount_value,p.currency,p.minimum_subtotal,
                       p.starts_at,p.ends_at,p.max_redemptions,p.max_per_customer,p.active,p.created_at,
                       count(r.id) FILTER (WHERE r.status IN ('RESERVED','REDEEMED')) AS redemptions
                FROM promotions p LEFT JOIN promotion_redemptions r ON r.promotion_id=p.id
                GROUP BY p.id ORDER BY p.created_at DESC,p.code
                """, (rs, row) -> new PromotionView(rs.getObject("id", UUID.class), rs.getString("code"),
                rs.getString("discount_type"), rs.getBigDecimal("discount_value"), trimCurrency(rs.getString("currency")),
                rs.getBigDecimal("minimum_subtotal"), rs.getObject("starts_at", OffsetDateTime.class),
                rs.getObject("ends_at", OffsetDateTime.class), rs.getInt("max_redemptions"),
                rs.getInt("max_per_customer"), rs.getBoolean("active"), rs.getLong("redemptions"),
                rs.getObject("created_at", OffsetDateTime.class), List.of(), List.of()));
        return attachEligibility(promotions);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public PromotionView create(@AuthenticationPrincipal UserPrincipal admin, @Valid @RequestBody CreatePromotionRequest request) {
        String code = request.code().strip().toUpperCase(Locale.ROOT);
        String currency = request.currency() == null || request.currency().isBlank()
                ? null : request.currency().strip().toUpperCase(Locale.ROOT);
        if (request.startsAt().compareTo(request.endsAt()) >= 0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Promotion end must be later than its start.");
        if (request.discountType() == DiscountType.PERCENTAGE) {
            if (request.discountValue().compareTo(new BigDecimal("100")) > 0 || currency != null)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Percentage discounts must be at most 100 and cannot specify a currency.");
        } else if (currency == null || !currency.matches("[A-Z]{3}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fixed discounts require a three-letter currency.");
        }
        List<UUID> productIds = request.eligibleProductIds() == null ? List.of() : List.copyOf(request.eligibleProductIds());
        List<UUID> categoryIds = request.eligibleCategoryIds() == null ? List.of() : List.copyOf(request.eligibleCategoryIds());
        if (new java.util.HashSet<>(productIds).size() != productIds.size() || new java.util.HashSet<>(categoryIds).size() != categoryIds.size())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Promotion eligibility entries must be unique.");
        requireActiveTargets("products", productIds);
        requireActiveTargets("categories", categoryIds);

        UUID id = UUID.randomUUID();
        try {
            jdbc.update("""
                    INSERT INTO promotions(id,code,discount_type,discount_value,currency,minimum_subtotal,
                        starts_at,ends_at,max_redemptions,max_per_customer,active)
                    VALUES(?,?,?,?,?,?,?,?,?,?,TRUE)
                    """, id, code, request.discountType().name(), request.discountValue(), currency,
                    request.minimumSubtotal(), request.startsAt(), request.endsAt(),
                    request.maxRedemptions(), request.maxPerCustomer());
            for (UUID productId : productIds) jdbc.update("INSERT INTO promotion_eligible_products(promotion_id,product_id) VALUES(?,?)", id, productId);
            for (UUID categoryId : categoryIds) jdbc.update("INSERT INTO promotion_eligible_categories(promotion_id,category_id) VALUES(?,?)", id, categoryId);
        } catch (org.springframework.dao.DuplicateKeyException duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A promotion with this code already exists.");
        }
        audit.record(admin.id(), "PROMOTION_CREATED", "PROMOTION", id.toString(), "Created promotion " + code + " with " + request.discountType().name() + " discount.");
        return byId(id);
    }

    @PatchMapping("/{id}/active")
    @Transactional
    public PromotionView setActive(@AuthenticationPrincipal UserPrincipal admin, @PathVariable UUID id, @Valid @RequestBody ActiveRequest request) {
        List<Boolean> current = jdbc.query("SELECT active FROM promotions WHERE id=? FOR UPDATE", (rs, row) -> rs.getBoolean(1), id);
        if (current.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Promotion not found.");
        if (!current.getFirst().equals(request.active())) {
            jdbc.update("UPDATE promotions SET active=? WHERE id=?", request.active(), id);
            audit.record(admin.id(), request.active() ? "PROMOTION_ACTIVATED" : "PROMOTION_DEACTIVATED", "PROMOTION",
                    id.toString(), request.active() ? "Activated promotion." : "Deactivated promotion.");
        }
        return byId(id);
    }

    private PromotionView byId(UUID id) {
        List<PromotionView> promotion = jdbc.query("""
                SELECT p.id,p.code,p.discount_type,p.discount_value,p.currency,p.minimum_subtotal,
                       p.starts_at,p.ends_at,p.max_redemptions,p.max_per_customer,p.active,p.created_at,
                       count(r.id) FILTER (WHERE r.status IN ('RESERVED','REDEEMED')) AS redemptions
                FROM promotions p LEFT JOIN promotion_redemptions r ON r.promotion_id=p.id
                WHERE p.id=? GROUP BY p.id
                """, (rs, row) -> new PromotionView(rs.getObject("id", UUID.class), rs.getString("code"),
                rs.getString("discount_type"), rs.getBigDecimal("discount_value"), trimCurrency(rs.getString("currency")),
                rs.getBigDecimal("minimum_subtotal"), rs.getObject("starts_at", OffsetDateTime.class),
                rs.getObject("ends_at", OffsetDateTime.class), rs.getInt("max_redemptions"),
                rs.getInt("max_per_customer"), rs.getBoolean("active"), rs.getLong("redemptions"),
                rs.getObject("created_at", OffsetDateTime.class), List.of(), List.of()), id);
        if (promotion.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Promotion not found.");
        return attachEligibility(promotion).getFirst();
    }

    private void requireActiveTargets(String table, List<UUID> ids) {
        if (ids.isEmpty()) return;
        String condition = table.equals("products") ? "p.status='ACTIVE' AND c.active" : "active";
        String sql = table.equals("products")
                ? "SELECT count(*) FROM products p JOIN categories c ON c.id=p.category_id WHERE p.id IN (%s) AND " + condition
                : "SELECT count(*) FROM categories WHERE id IN (%s) AND " + condition;
        String placeholders = String.join(",", Collections.nCopies(ids.size(), "?"));
        long count = jdbc.queryForObject(sql.formatted(placeholders), ids.toArray(), Long.class);
        if (count != ids.size()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Every promotion target must be an active product or category.");
    }

    private List<PromotionView> attachEligibility(List<PromotionView> promotions) {
        if (promotions.isEmpty()) return promotions;
        List<UUID> ids = promotions.stream().map(PromotionView::id).toList();
        String placeholders = String.join(",", Collections.nCopies(ids.size(), "?"));
        Map<UUID,List<UUID>> products = new HashMap<>();
        Map<UUID,List<UUID>> categories = new HashMap<>();
        jdbc.query("SELECT promotion_id,product_id FROM promotion_eligible_products WHERE promotion_id IN (" + placeholders + ") ORDER BY promotion_id,product_id",
                ids.toArray(), (org.springframework.jdbc.core.RowCallbackHandler) rs -> products.computeIfAbsent(rs.getObject(1, UUID.class), ignored -> new ArrayList<>()).add(rs.getObject(2, UUID.class)));
        jdbc.query("SELECT promotion_id,category_id FROM promotion_eligible_categories WHERE promotion_id IN (" + placeholders + ") ORDER BY promotion_id,category_id",
                ids.toArray(), (org.springframework.jdbc.core.RowCallbackHandler) rs -> categories.computeIfAbsent(rs.getObject(1, UUID.class), ignored -> new ArrayList<>()).add(rs.getObject(2, UUID.class)));
        return promotions.stream().map(item -> new PromotionView(item.id(), item.code(), item.discountType(), item.discountValue(),
                item.currency(), item.minimumSubtotal(), item.startsAt(), item.endsAt(), item.maxRedemptions(), item.maxPerCustomer(),
                item.active(), item.redemptions(), item.createdAt(), products.getOrDefault(item.id(), List.of()),
                categories.getOrDefault(item.id(), List.of()))).toList();
    }

    private static String trimCurrency(String currency) { return currency == null ? null : currency.trim(); }
}
