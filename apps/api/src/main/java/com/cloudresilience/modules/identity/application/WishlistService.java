package com.cloudresilience.modules.identity.application;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class WishlistService {
    private final JdbcTemplate jdbc;

    public WishlistService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional(readOnly = true)
    public List<SavedProduct> list(UUID customerId) {
        return jdbc.query("""
                SELECT w.product_id, w.created_at FROM customer_wishlist_items w
                JOIN products p ON p.id=w.product_id
                WHERE w.customer_id=? AND p.status='ACTIVE'
                ORDER BY w.created_at DESC, w.product_id
                """, (rs, row) -> new SavedProduct(rs.getObject("product_id", UUID.class),
                rs.getTimestamp("created_at").toInstant()), customerId);
    }

    @Transactional
    public void save(UUID customerId, UUID productId) {
        int inserted = jdbc.update("""
                INSERT INTO customer_wishlist_items(customer_id, product_id)
                SELECT ?, id FROM products WHERE id=? AND status='ACTIVE'
                ON CONFLICT (customer_id, product_id) DO NOTHING
                """, customerId, productId);
        if (inserted == 0) {
            Integer existing = jdbc.queryForObject("""
                    SELECT count(*) FROM customer_wishlist_items w JOIN products p ON p.id=w.product_id
                    WHERE w.customer_id=? AND w.product_id=? AND p.status='ACTIVE'
                    """, Integer.class, customerId, productId);
            if (existing == null || existing == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found");
        }
    }

    @Transactional
    public void remove(UUID customerId, UUID productId) {
        jdbc.update("DELETE FROM customer_wishlist_items WHERE customer_id=? AND product_id=?", customerId, productId);
    }

    public record SavedProduct(UUID productId, Instant createdAt) {}
}
