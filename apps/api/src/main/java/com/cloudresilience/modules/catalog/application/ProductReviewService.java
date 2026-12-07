package com.cloudresilience.modules.catalog.application;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Verified-purchase reviews; only moderated public entries contribute to aggregates. */
@Service
public class ProductReviewService {
    private static final Set<String> MODERATION_STATUSES = Set.of("PUBLISHED", "REJECTED");

    public record PublicReview(UUID id, UUID productId, String productName, Integer rating,
            String title, String body, String displayName, boolean verifiedPurchase, OffsetDateTime createdAt) {}
    public record CustomerReview(UUID id, UUID productId, String productName, String sku, UUID orderItemId,
            Integer rating, String title, String body, String status, OffsetDateTime createdAt,
            OffsetDateTime updatedAt, String moderationNote) {}
    public record AdminReview(UUID id, UUID productId, String productName, String sku, UUID customerId,
            String customerDisplayName, Integer rating, String title, String body, String status,
            OffsetDateTime createdAt, OffsetDateTime updatedAt, String moderationNote) {}
    public record PublicReviewPage(UUID productId, BigDecimal averageRating, long reviewCount,
            int page, int size, long totalElements, int totalPages, List<PublicReview> items) {}
    public record CustomerReviewPage(int page, int size, long totalElements, int totalPages, List<CustomerReview> items) {}
    public record AdminReviewPage(String status, int page, int size, long totalElements,
            int totalPages, List<AdminReview> items) {}

    private final JdbcTemplate jdbc;

    public ProductReviewService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional(readOnly = true)
    public PublicReviewPage publicReviews(UUID productId, int page, int size) {
        validatePage(page, size);
        requireActiveProduct(productId);
        long count = jdbc.queryForObject(
                "SELECT count(*) FROM product_reviews WHERE product_id=? AND status='PUBLISHED'", Long.class, productId);
        BigDecimal average = jdbc.queryForObject(
                "SELECT COALESCE(round(avg(rating)::numeric,2),0.00) FROM product_reviews WHERE product_id=? AND status='PUBLISHED'",
                BigDecimal.class, productId);
        List<PublicReview> items = jdbc.query("""
                SELECT r.id,r.product_id,p.name product_name,r.rating,r.title,r.body,
                       concat(u.first_name, CASE WHEN btrim(u.last_name)='' THEN '' ELSE ' ' || left(u.last_name,1) || '.' END) display_name,
                       r.created_at
                FROM product_reviews r JOIN users u ON u.id=r.customer_id JOIN products p ON p.id=r.product_id
                WHERE r.product_id=? AND r.status='PUBLISHED'
                ORDER BY r.created_at DESC,r.id DESC LIMIT ? OFFSET ?
                """, (rs, row) -> new PublicReview(rs.getObject("id", UUID.class),
                rs.getObject("product_id", UUID.class), rs.getString("product_name"), rs.getInt("rating"),
                rs.getString("title"), rs.getString("body"), rs.getString("display_name"), true,
                rs.getObject("created_at", OffsetDateTime.class)), productId, size, (long) page * size);
        return new PublicReviewPage(productId, average, count, page, size, count, pages(count, size), items);
    }

    @Transactional
    public CustomerReview create(UUID customerId, UUID productId, UUID orderItemId, int rating, String title, String body) {
        requireActiveProduct(productId);
        validateContent(rating, title, body);
        var eligibility = jdbc.query("""
                SELECT oi.product_id, o.status order_status, o.payment_status order_payment,
                       pay.status payment_status, pr.status product_status, c.active category_active
                FROM order_items oi
                JOIN customer_orders o ON o.id=oi.order_id
                JOIN payments pay ON pay.order_id=o.id
                JOIN products pr ON pr.id=oi.product_id
                JOIN categories c ON c.id=pr.category_id
                WHERE oi.id=? AND o.customer_id=?
                FOR UPDATE OF o,oi
                """, (rs, row) -> new Eligibility(rs.getObject("product_id", UUID.class),
                rs.getString("order_status"), rs.getString("order_payment"), rs.getString("payment_status"),
                rs.getString("product_status"), rs.getBoolean("category_active")), orderItemId, customerId);
        if (eligibility.isEmpty())
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Qualifying order item not found.");
        Eligibility item = eligibility.getFirst();
        if (!productId.equals(item.productId()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The order item does not belong to this product.");
        if (!item.categoryActive() || !"ACTIVE".equals(item.productStatus()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This product is not available for review.");
        if (!"DELIVERED".equals(item.orderStatus()) || !"SUCCEEDED".equals(item.orderPaymentStatus())
                || !"SUCCEEDED".equals(item.paymentStatus()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only delivered purchases with successful payment can be reviewed.");

        try {
            jdbc.update("""
                    INSERT INTO product_reviews(id,product_id,order_item_id,customer_id,rating,title,body)
                    VALUES(?,?,?,?,?,?,?)
                    """, UUID.randomUUID(), productId, orderItemId, customerId, rating, title.strip(), body.strip());
        } catch (DataIntegrityViolationException duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This purchased item has already been reviewed.", duplicate);
        }
        return customerReview(orderItemId, customerId);
    }

    @Transactional(readOnly = true)
    public CustomerReviewPage customerReviews(UUID customerId, int page, int size) {
        validatePage(page, size);
        long count = jdbc.queryForObject("SELECT count(*) FROM product_reviews WHERE customer_id=?", Long.class, customerId);
        List<CustomerReview> items = jdbc.query("""
                SELECT r.id,r.product_id,p.name product_name,p.sku,r.order_item_id,r.rating,r.title,r.body,r.status,
                       r.created_at,r.updated_at,r.moderation_note
                FROM product_reviews r JOIN products p ON p.id=r.product_id WHERE r.customer_id=?
                ORDER BY r.created_at DESC,r.id DESC LIMIT ? OFFSET ?
                """, (rs, row) -> mapCustomerReview(rs), customerId, size, (long) page * size);
        return new CustomerReviewPage(page, size, count, pages(count, size), items);
    }

    @Transactional
    public CustomerReview edit(UUID customerId, UUID reviewId, int rating, String title, String body) {
        validateContent(rating, title, body);
        int updated = jdbc.update("""
                UPDATE product_reviews SET rating=?,title=?,body=?,status='PENDING',moderated_by=NULL,
                       moderation_note=NULL,moderated_at=NULL,updated_at=CURRENT_TIMESTAMP
                WHERE id=? AND customer_id=?
                """, rating, title.strip(), body.strip(), reviewId, customerId);
        if (updated == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found.");
        return jdbc.query("""
                SELECT r.id,r.product_id,p.name product_name,p.sku,r.order_item_id,r.rating,r.title,r.body,r.status,
                       r.created_at,r.updated_at,r.moderation_note
                FROM product_reviews r JOIN products p ON p.id=r.product_id
                WHERE r.id=? AND r.customer_id=?
                """, (rs, row) -> mapCustomerReview(rs), reviewId, customerId).getFirst();
    }

    @Transactional(readOnly = true)
    public AdminReviewPage moderationQueue(String rawStatus, int page, int size) {
        validatePage(page, size);
        String status = rawStatus == null ? "PENDING" : rawStatus.strip().toUpperCase();
        if (!Set.of("PENDING", "PUBLISHED", "REJECTED").contains(status))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported review status.");
        long count = jdbc.queryForObject("SELECT count(*) FROM product_reviews WHERE status=?", Long.class, status);
        List<AdminReview> items = jdbc.query("""
                SELECT r.id,r.product_id,p.name product_name,p.sku,r.customer_id,
                       concat(u.first_name, CASE WHEN btrim(u.last_name)='' THEN '' ELSE ' ' || left(u.last_name,1) || '.' END) display_name,
                       r.rating,r.title,r.body,r.status,r.created_at,r.updated_at,r.moderation_note
                FROM product_reviews r JOIN products p ON p.id=r.product_id JOIN users u ON u.id=r.customer_id
                WHERE r.status=? ORDER BY r.created_at,r.id LIMIT ? OFFSET ?
                """, (rs, row) -> mapAdminReview(rs), status, size, (long) page * size);
        return new AdminReviewPage(status, page, size, count, pages(count, size), items);
    }

    @Transactional
    public AdminReview moderate(UUID adminId, UUID reviewId, String rawStatus, String rawNote) {
        String status = rawStatus == null ? "" : rawStatus.strip().toUpperCase();
        if (!MODERATION_STATUSES.contains(status))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Review moderation status must be PUBLISHED or REJECTED.");
        String note = rawNote == null ? null : rawNote.strip();
        if (note != null && note.isEmpty()) note = null;
        if (note != null && note.length() > 500)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Moderation note is too long.");
        int updated = jdbc.update("""
                UPDATE product_reviews SET status=?,moderated_by=?,moderation_note=?,moderated_at=CURRENT_TIMESTAMP,
                       updated_at=CURRENT_TIMESTAMP WHERE id=?
                """, status, adminId, note, reviewId);
        if (updated == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found.");
        return jdbc.query("""
                SELECT r.id,r.product_id,p.name product_name,p.sku,r.customer_id,
                       concat(u.first_name, CASE WHEN btrim(u.last_name)='' THEN '' ELSE ' ' || left(u.last_name,1) || '.' END) display_name,
                       r.rating,r.title,r.body,r.status,r.created_at,r.updated_at,r.moderation_note
                FROM product_reviews r JOIN products p ON p.id=r.product_id JOIN users u ON u.id=r.customer_id
                WHERE r.id=?
                """, (rs, row) -> mapAdminReview(rs), reviewId).getFirst();
    }

    private CustomerReview customerReview(UUID orderItemId, UUID customerId) {
        return jdbc.query("""
                SELECT r.id,r.product_id,p.name product_name,p.sku,r.order_item_id,r.rating,r.title,r.body,r.status,
                       r.created_at,r.updated_at,r.moderation_note
                FROM product_reviews r JOIN products p ON p.id=r.product_id
                WHERE r.order_item_id=? AND r.customer_id=?
                """, (rs, row) -> mapCustomerReview(rs), orderItemId, customerId).getFirst();
    }

    private CustomerReview mapCustomerReview(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new CustomerReview(rs.getObject("id", UUID.class), rs.getObject("product_id", UUID.class),
                rs.getString("product_name"), rs.getString("sku"), rs.getObject("order_item_id", UUID.class),
                rs.getInt("rating"), rs.getString("title"), rs.getString("body"), rs.getString("status"),
                rs.getObject("created_at", OffsetDateTime.class), rs.getObject("updated_at", OffsetDateTime.class),
                rs.getString("moderation_note"));
    }

    private AdminReview mapAdminReview(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new AdminReview(rs.getObject("id", UUID.class), rs.getObject("product_id", UUID.class),
                rs.getString("product_name"), rs.getString("sku"), rs.getObject("customer_id", UUID.class),
                rs.getString("display_name"), rs.getInt("rating"), rs.getString("title"), rs.getString("body"),
                rs.getString("status"), rs.getObject("created_at", OffsetDateTime.class),
                rs.getObject("updated_at", OffsetDateTime.class), rs.getString("moderation_note"));
    }

    private void requireActiveProduct(UUID productId) {
        if (jdbc.query("""
                SELECT p.id FROM products p JOIN categories c ON c.id=p.category_id
                WHERE p.id=? AND p.status='ACTIVE' AND c.active
                """, (rs, row) -> rs.getObject(1, UUID.class), productId).isEmpty())
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found.");
    }

    private void validateContent(int rating, String title, String body) {
        if (rating < 1 || rating > 5) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Rating must be from 1 to 5.");
        if (title == null || title.isBlank() || title.strip().length() > 120)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Review title must contain 1 to 120 characters.");
        if (body == null || body.isBlank() || body.strip().length() > 2000)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Review text must contain 1 to 2000 characters.");
    }

    private void validatePage(int page, int size) {
        if (page < 0 || size < 1 || size > 50)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pagination must use a non-negative page and size 1 to 50.");
    }

    private int pages(long count, int size) { return (int) ((count + size - 1) / size); }

    private record Eligibility(UUID productId, String orderStatus, String orderPaymentStatus,
            String paymentStatus, String productStatus, boolean categoryActive) {}
}
