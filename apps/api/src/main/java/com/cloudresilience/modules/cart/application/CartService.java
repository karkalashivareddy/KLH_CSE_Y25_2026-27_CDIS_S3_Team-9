package com.cloudresilience.modules.cart.application;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CartService {
    public record CartItemView(UUID itemId, UUID productId, String sku, String name, String status,
            BigDecimal unitPrice, String currency, int quantity, BigDecimal lineTotal,
            long availableQuantity, boolean productAvailable) {}
    public record CartView(UUID cartId, List<CartItemView> items, int itemCount, long totalQuantity,
            BigDecimal subtotal, String currency) {}
    public record CartSummary(int itemCount, long totalQuantity, BigDecimal subtotal, String currency) {}

    private final JdbcTemplate jdbc;
    private final String defaultCurrency;
    public CartService(JdbcTemplate jdbc, @Value("${app.commerce.default-currency:INR}") String defaultCurrency) {
        this.jdbc = jdbc;
        this.defaultCurrency = defaultCurrency;
    }

    @Transactional
    public CartView get(UUID userId) {
        UUID cartId = findOrCreateAndLock(userId);
        return view(cartId);
    }

    @Transactional(readOnly = true)
    public CartSummary summary(UUID userId) {
        return calculateSummary(findActiveCart(userId));
    }

    @Transactional
    public CartView add(UUID userId, UUID productId, int quantity) {
        return addToCart(findOrCreateAndLock(userId), productId, quantity);
    }

    private CartView addToCart(UUID cartId, UUID productId, int quantity) {
        var products = jdbc.query("""
                SELECT p.id,p.currency FROM products p JOIN categories c ON c.id=p.category_id
                WHERE p.id=? AND p.status='ACTIVE' AND c.active FOR SHARE OF p,c
                """, (rs, row) -> new ProductCurrency(rs.getObject("id", UUID.class), rs.getString("currency").trim()), productId);
        if (products.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Active product not found");
        String productCurrency = products.getFirst().currency();
        var cartCurrencies = jdbc.query("""
                SELECT DISTINCT p.currency FROM cart_items ci JOIN products p ON p.id=ci.product_id WHERE ci.cart_id=?
                """, (rs, row) -> rs.getString(1).trim(), cartId);
        if (cartCurrencies.size() > 1 || (!cartCurrencies.isEmpty() && !productCurrency.equals(cartCurrencies.getFirst())))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cart products must use the same currency");

        var existing = jdbc.query("SELECT id,quantity FROM cart_items WHERE cart_id=? AND product_id=? FOR UPDATE",
                (rs, row) -> new ExistingItem(rs.getObject("id", UUID.class), rs.getInt("quantity")), cartId, productId);
        if (existing.isEmpty()) {
            jdbc.update("INSERT INTO cart_items(id,cart_id,product_id,quantity) VALUES(?,?,?,?)",
                    UUID.randomUUID(), cartId, productId, quantity);
        } else {
            int next = Math.addExact(existing.getFirst().quantity(), quantity);
            if (next > 9999) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cart quantity exceeds the limit");
            jdbc.update("UPDATE cart_items SET quantity=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", next, existing.getFirst().id());
        }
        touch(cartId);
        return view(cartId);
    }

    @Transactional
    public CartView update(UUID userId, UUID itemId, int quantity) {
        return updateCart(findOrCreateAndLock(userId), itemId, quantity);
    }

    private CartView updateCart(UUID cartId, UUID itemId, int quantity) {
        int changed = jdbc.update("UPDATE cart_items SET quantity=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND cart_id=?",
                quantity, itemId, cartId);
        if (changed == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart item not found");
        touch(cartId);
        return view(cartId);
    }

    @Transactional
    public CartView remove(UUID userId, UUID itemId) {
        return removeFromCart(findOrCreateAndLock(userId), itemId);
    }

    private CartView removeFromCart(UUID cartId, UUID itemId) {
        if (jdbc.update("DELETE FROM cart_items WHERE id=? AND cart_id=?", itemId, cartId) == 0)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart item not found");
        touch(cartId);
        return view(cartId);
    }

    @Transactional
    public CartView clear(UUID userId) {
        return clearCart(findOrCreateAndLock(userId));
    }

    private CartView clearCart(UUID cartId) {
        if (cartId == null) return view(null);
        jdbc.update("DELETE FROM cart_items WHERE cart_id=?", cartId);
        touch(cartId);
        return view(cartId);
    }

    @Transactional(readOnly = true)
    public CartView getGuest(UUID key) {
        return view(guestId(key, false));
    }

    @Transactional
    public CartView addGuest(UUID key, UUID productId, int quantity) {
        jdbc.update("INSERT INTO carts(id,guest_key) VALUES (?,?) ON CONFLICT (guest_key) DO NOTHING",
                UUID.randomUUID(), key);
        return addToCart(requireGuestCart(key), productId, quantity);
    }

    @Transactional
    public CartView updateGuest(UUID key, UUID itemId, int quantity) {
        return updateCart(requireGuestCart(key), itemId, quantity);
    }

    @Transactional
    public CartView removeGuest(UUID key, UUID itemId) {
        return removeFromCart(requireGuestCart(key), itemId);
    }

    @Transactional
    public CartView clearGuest(UUID key) {
        return clearCart(guestId(key, true));
    }

    @Transactional
    public CartView mergeGuest(UUID userId, UUID guestKey) {
        UUID guest = guestId(guestKey, true);
        UUID customer = findOrCreateAndLock(userId);
        if (guest == null) return view(customer);
        // Rows on both carts are locked. Copy even unavailable items so they stay visible for review.
        boolean overflow = Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM cart_items source JOIN cart_items target ON target.product_id=source.product_id
                    WHERE source.cart_id=? AND target.cart_id=? AND source.quantity+target.quantity>9999)
                """, Boolean.class, guest, customer));
        if (overflow) throw new ResponseStatusException(HttpStatus.CONFLICT, "Reduce cart quantities before merging");
        jdbc.update("""
                INSERT INTO cart_items(id,cart_id,product_id,quantity)
                SELECT gen_random_uuid(),?,product_id,quantity FROM cart_items WHERE cart_id=?
                ON CONFLICT (cart_id,product_id) DO UPDATE SET
                    quantity=cart_items.quantity+excluded.quantity,updated_at=CURRENT_TIMESTAMP
                """, customer, guest);
        jdbc.update("UPDATE carts SET status='CLOSED',updated_at=CURRENT_TIMESTAMP WHERE id=?", guest);
        jdbc.update("DELETE FROM cart_items WHERE cart_id=?", guest);
        touch(customer);
        return view(customer);
    }

    private UUID guestId(UUID key, boolean lock) {
        if (key == null) return null;
        String query = "SELECT id FROM carts WHERE guest_key=? AND status='ACTIVE'" + (lock ? " FOR UPDATE" : "");
        return jdbc.query(query, rs -> rs.next() ? rs.getObject(1, UUID.class) : null, key);
    }

    private UUID requireGuestCart(UUID key) {
        UUID cart = guestId(key, true);
        if (cart == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Guest cart not found");
        return cart;
    }

    private UUID findOrCreateAndLock(UUID userId) {
        UUID candidate = UUID.randomUUID();
        jdbc.update("INSERT INTO carts(id,user_id,status) VALUES(?,?,'ACTIVE') ON CONFLICT (user_id) WHERE status='ACTIVE' DO NOTHING",
                candidate, userId);
        return jdbc.query("SELECT id FROM carts WHERE user_id=? AND status='ACTIVE' FOR UPDATE",
                rs -> rs.next() ? rs.getObject(1, UUID.class) : null, userId);
    }

    private UUID findActiveCart(UUID userId) {
        return jdbc.query("SELECT id FROM carts WHERE user_id=? AND status='ACTIVE'",
                rs -> rs.next() ? rs.getObject(1, UUID.class) : null, userId);
    }

    private CartView view(UUID cartId) {
        if (cartId == null) return new CartView(null, List.of(), 0, 0, BigDecimal.ZERO, defaultCurrency());
        List<CartItemView> items = jdbc.query("""
                SELECT ci.id item_id,p.id product_id,p.sku,p.name,p.status,p.price,p.currency,ci.quantity,
                       (p.price * ci.quantity) line_total,COALESCE(i.quantity_on_hand-i.quantity_reserved,0) available_quantity,
                       (p.status='ACTIVE' AND c.active) product_available
                FROM cart_items ci JOIN products p ON p.id=ci.product_id JOIN categories c ON c.id=p.category_id
                LEFT JOIN inventory i ON i.product_id=p.id WHERE ci.cart_id=? ORDER BY ci.created_at,ci.id
                """, (rs, row) -> new CartItemView(rs.getObject("item_id", UUID.class),
                rs.getObject("product_id", UUID.class), rs.getString("sku"), rs.getString("name"),
                rs.getString("status"), rs.getBigDecimal("price"), rs.getString("currency").trim(),
                rs.getInt("quantity"), rs.getBigDecimal("line_total"), rs.getLong("available_quantity"),
                rs.getBoolean("product_available")), cartId);
        BigDecimal subtotal = items.stream().map(CartItemView::lineTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        long quantity = items.stream().mapToLong(CartItemView::quantity).sum();
        String currency = sameCurrency(items);
        return new CartView(cartId, List.copyOf(items), items.size(), quantity, subtotal, currency);
    }

    private CartSummary calculateSummary(UUID cartId) {
        if (cartId == null) return new CartSummary(0, 0, BigDecimal.ZERO, defaultCurrency());
        var rows = jdbc.query("""
                SELECT count(*) item_count,COALESCE(sum(quantity),0) total_quantity,
                       COALESCE(sum(p.price*ci.quantity),0) subtotal,count(DISTINCT p.currency) currency_count,
                       min(p.currency) currency
                FROM cart_items ci JOIN products p ON p.id=ci.product_id WHERE ci.cart_id=?
                """, (rs, row) -> new CartSummaryRow(rs.getInt("item_count"), rs.getLong("total_quantity"),
                rs.getBigDecimal("subtotal"), rs.getInt("currency_count"), rs.getString("currency")), cartId);
        CartSummaryRow row = rows.getFirst();
        if (row.currencyCount() > 1) throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Cart products must use the same currency");
        String currency = row.currencyCount() == 0 ? defaultCurrency() : row.currency().trim();
        return new CartSummary(row.itemCount(), row.totalQuantity(), row.subtotal(), currency);
    }

    private String sameCurrency(List<CartItemView> items) {
        if (items.isEmpty()) return defaultCurrency();
        String currency = items.getFirst().currency();
        if (items.stream().anyMatch(item -> !currency.equals(item.currency())))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cart products must use the same currency");
        return currency;
    }

    private String defaultCurrency() {
        return defaultCurrency;
    }

    private void touch(UUID cartId) { jdbc.update("UPDATE carts SET updated_at=CURRENT_TIMESTAMP WHERE id=?", cartId); }
    private record ExistingItem(UUID id, int quantity) {}
    private record ProductCurrency(UUID id, String currency) {}
    private record CartSummaryRow(int itemCount, long totalQuantity, BigDecimal subtotal, int currencyCount, String currency) {}
}
