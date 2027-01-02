package com.cloudresilience.modules.orders.application;

import com.cloudresilience.modules.events.application.AdminAuditService;
import com.cloudresilience.modules.events.application.OutboxWriter;
import com.cloudresilience.modules.events.domain.EventType;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Owns return eligibility, quantity reservation, demo refund and inventory-restock transactions. */
@Service
public class CustomerReturnService {
    public record RequestedLine(UUID orderItemId, int quantity) {}
    public record ReturnLine(UUID orderItemId, String sku, String productName, int quantity, BigDecimal refundAmount) {}
    public record ReturnRequest(UUID id, UUID orderId, String orderNumber, String currency, String status, String reason,
            String resolutionReason, OffsetDateTime requestedAt, List<ReturnLine> items, BigDecimal refundAmount,
            List<ReturnHistory> history) {}
    public record ReturnHistory(String fromStatus, String toStatus, UUID actorUserId, String reason, OffsetDateTime createdAt) {}
    public enum Decision { APPROVED, REJECTED, RECEIVED, REFUNDED }

    private static final Set<String> RETURN_STATUSES = Set.of("REQUESTED", "APPROVED", "REJECTED", "RECEIVED", "REFUNDED");
    private static final java.util.regex.Pattern IDEMPOTENCY_KEY = java.util.regex.Pattern.compile("[A-Za-z0-9._:-]{1,128}");

    private final JdbcTemplate jdbc;
    private final OutboxWriter outbox;
    private final AdminAuditService audit;

    public CustomerReturnService(JdbcTemplate jdbc, OutboxWriter outbox, AdminAuditService audit) {
        this.jdbc = jdbc;
        this.outbox = outbox;
        this.audit = audit;
    }

    @Transactional
    public ReturnRequest request(UUID customerId, UUID orderId, String key, String rawReason, List<RequestedLine> lines) {
        key = key == null ? "" : key.strip();
        if (!IDEMPOTENCY_KEY.matcher(key).matches())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A valid Idempotency-Key header is required.");
        String reason = rawReason == null ? "" : rawReason.strip();
        List<RequestedLine> submitted = lines == null ? List.of() : lines;
        if (submitted.stream().anyMatch(line -> line == null || line.orderItemId() == null || line.quantity() < 1 || line.quantity() > 9999))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Return item identifiers and quantities must be valid.");
        List<RequestedLine> canonical = submitted.stream()
                .sorted(Comparator.comparing(line -> line.orderItemId().toString())).toList();
        String hash = requestHash(orderId, reason, canonical);

        var orders = jdbc.query("""
                SELECT id,status,payment_status,order_number FROM customer_orders
                WHERE id=? AND customer_id=? FOR UPDATE
                """, (rs, row) -> new OrderEligibility(rs.getString("status"), rs.getString("payment_status"), rs.getString("order_number")), orderId, customerId);
        if (orders.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found.");
        var prior = jdbc.query("SELECT id,request_hash FROM customer_return_requests WHERE customer_id=? AND idempotency_key=?",
                (rs, row) -> new ExistingRequest(rs.getObject("id", UUID.class), rs.getString("request_hash")), customerId, key);
        if (!prior.isEmpty()) {
            if (!prior.getFirst().requestHash().equals(hash))
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This return request key was already used with different details.");
            return view(prior.getFirst().id(), customerId, false);
        }
        OrderEligibility order = orders.getFirst();
        if (!"DELIVERED".equals(order.status()) || !"SUCCEEDED".equals(order.paymentStatus()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only delivered, paid orders can be returned.");
        if (reason.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A return reason is required.");
        if (canonical.isEmpty() || canonical.size() > 50)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select between one and fifty order items.");
        for (int index = 0; index < canonical.size(); index++) {
            RequestedLine line = canonical.get(index);
            if (index > 0 && canonical.get(index - 1).orderItemId().equals(line.orderItemId()))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Each order item can appear only once per request.");
        }

        UUID requestId = UUID.randomUUID();
        int inserted = jdbc.update("""
                INSERT INTO customer_return_requests(id,order_id,customer_id,idempotency_key,request_hash,status,reason)
                VALUES(?,?,?,?,?,'REQUESTED',?) ON CONFLICT (customer_id,idempotency_key) DO NOTHING
                """, requestId, orderId, customerId, key, hash, reason);
        if (inserted == 0) {
            var winner = jdbc.query("SELECT id,request_hash FROM customer_return_requests WHERE customer_id=? AND idempotency_key=?",
                    (rs, row) -> new ExistingRequest(rs.getObject("id", UUID.class), rs.getString("request_hash")), customerId, key);
            if (winner.isEmpty() || !winner.getFirst().requestHash().equals(hash))
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This return request key was already used with different details.");
            return view(winner.getFirst().id(), customerId, false);
        }
        jdbc.update("INSERT INTO customer_return_history(id,return_request_id,from_status,to_status,actor_user_id,reason) VALUES(?,?,NULL,'REQUESTED',?,?)",
                UUID.randomUUID(), requestId, customerId, reason);
        for (RequestedLine line : canonical) {
            var rows = jdbc.query("""
                    SELECT oi.quantity,
                           COALESCE((SELECT sum(ri.quantity) FROM customer_return_items ri
                               JOIN customer_return_requests rr ON rr.id=ri.return_request_id
                               WHERE ri.order_item_id=oi.id AND rr.status IN ('REQUESTED','APPROVED','RECEIVED','REFUNDED')),0) returned
                    FROM order_items oi WHERE oi.id=? AND oi.order_id=?
                    """, (rs, row) -> new Quantity(rs.getInt("quantity"), rs.getLong("returned")), line.orderItemId(), orderId);
            if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A selected item does not belong to this order.");
            Quantity quantity = rows.getFirst();
            if (quantity.returned() + line.quantity() > quantity.ordered())
                throw new ResponseStatusException(HttpStatus.CONFLICT, "The requested return quantity exceeds the eligible quantity.");
            jdbc.update("INSERT INTO customer_return_items(id,return_request_id,order_item_id,quantity) VALUES(?,?,?,?)",
                    UUID.randomUUID(), requestId, line.orderItemId(), line.quantity());
        }
        appendReturnEvent(requestId, orderId, customerId, order.orderNumber(), order.status(), "REQUESTED");
        return view(requestId, customerId, false);
    }

    @Transactional(readOnly = true)
    public List<ReturnRequest> customerReturns(UUID customerId) {
        List<UUID> ids = jdbc.query("SELECT id FROM customer_return_requests WHERE customer_id=? ORDER BY requested_at DESC,id DESC",
                (rs, row) -> rs.getObject(1, UUID.class), customerId);
        return ids.stream().map(id -> view(id, customerId, false)).toList();
    }

    @Transactional(readOnly = true)
    public List<ReturnRequest> adminReturns(int page, int limit, String rawStatus) {
        if (page < 0 || page > 10_000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Return page is outside the supported range.");
        int bounded = Math.max(1, Math.min(limit, 100));
        String status = rawStatus == null || rawStatus.isBlank() ? null : rawStatus.strip().toUpperCase(java.util.Locale.ROOT);
        if (status != null && !RETURN_STATUSES.contains(status))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown return status filter.");
        List<UUID> ids = jdbc.query("""
                SELECT id FROM customer_return_requests
                WHERE (?::varchar IS NULL OR status=?)
                ORDER BY requested_at DESC,id DESC LIMIT ? OFFSET ?
                """, (rs, row) -> rs.getObject(1, UUID.class), status, status, bounded, (long) page * bounded);
        return ids.stream().map(id -> view(id, null, false)).toList();
    }

    @Transactional
    public ReturnRequest decide(UUID adminId, UUID returnId, Decision target, String rawReason) {
        List<UUID> parent = jdbc.query("SELECT order_id FROM customer_return_requests WHERE id=?",
                (rs, row) -> rs.getObject(1, UUID.class), returnId);
        if (parent.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Return request not found.");
        UUID orderId = parent.getFirst();
        jdbc.query("SELECT id FROM customer_orders WHERE id=? FOR UPDATE", (rs, row) -> rs.getObject(1, UUID.class), orderId);
        var rows = jdbc.query("SELECT status,customer_id,order_id FROM customer_return_requests WHERE id=? FOR UPDATE",
                (rs, row) -> new LockedRequest(rs.getString("status"), rs.getObject("customer_id", UUID.class), rs.getObject("order_id", UUID.class)), returnId);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Return request not found.");
        LockedRequest request = rows.getFirst();
        if (request.status().equals(target.name())) return view(returnId, null, false);

        boolean allowed = switch (request.status()) {
            case "REQUESTED" -> target == Decision.APPROVED || target == Decision.REJECTED;
            case "APPROVED" -> target == Decision.RECEIVED;
            case "RECEIVED" -> target == Decision.REFUNDED;
            default -> false;
        };
        if (!allowed) throw new ResponseStatusException(HttpStatus.CONFLICT, "That return status transition is not allowed.");
        String reason = rawReason == null ? null : rawReason.strip();
        if (target == Decision.REJECTED && (reason == null || reason.isBlank()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A rejection reason is required.");
        if (reason != null && reason.length() > 500)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The resolution reason is too long.");
        if (target == Decision.REFUNDED) refundAndRestock(adminId, returnId, orderId);
        jdbc.update("""
                UPDATE customer_return_requests SET status=?,resolution_reason=?,resolved_by=?,updated_at=CURRENT_TIMESTAMP
                WHERE id=?
                """, target.name(), reason, adminId, returnId);
        jdbc.update("""
                INSERT INTO customer_return_history(id,return_request_id,from_status,to_status,actor_user_id,reason)
                VALUES(?,?,?,?,?,?)
                """, UUID.randomUUID(), returnId, request.status(), target.name(), adminId, reason);
        OrderEligibility order = jdbc.queryForObject("SELECT status,payment_status,order_number FROM customer_orders WHERE id=?",
                (rs, row) -> new OrderEligibility(rs.getString("status"), rs.getString("payment_status"), rs.getString("order_number")), request.orderId());
        appendReturnEvent(returnId, request.orderId(), request.customerId(), order.orderNumber(), order.status(), target.name());
        audit.record(adminId, "RETURN_STATUS_CHANGED", "RETURN", returnId.toString(), "Changed return status to " + target.name() + ".");
        return view(returnId, null, false);
    }

    private void appendReturnEvent(UUID returnId, UUID orderId, UUID customerId, String orderNumber,
            String orderStatus, String returnStatus) {
        outbox.append(EventType.ORDER_RETURN_UPDATED, orderId, Map.of(
                "orderId", orderId.toString(), "customerId", customerId.toString(), "orderNumber", orderNumber,
                "status", orderStatus, "returnId", returnId.toString(), "returnStatus", returnStatus), orderId, null);
    }

    private void refundAndRestock(UUID adminId, UUID returnId, UUID orderId) {
        var payments = jdbc.query("""
                SELECT p.id,p.amount,p.refunded_amount,p.currency FROM payments p WHERE p.order_id=? FOR UPDATE
                """, (rs, row) -> new Payment(rs.getObject("id", UUID.class), rs.getBigDecimal("amount"),
                rs.getBigDecimal("refunded_amount"), rs.getString("currency").trim()), orderId);
        if (payments.isEmpty()) throw new ResponseStatusException(HttpStatus.CONFLICT, "The order payment is unavailable.");
        Payment payment = payments.getFirst();
        List<RefundLine> lines = jdbc.query("""
                SELECT ri.order_item_id,ri.quantity,oi.product_id,oi.quantity original_quantity,oi.line_total,
                       oi.discount_amount,oi.sku_snapshot,oi.product_name_snapshot
                FROM customer_return_items ri JOIN order_items oi ON oi.id=ri.order_item_id
                WHERE ri.return_request_id=? ORDER BY ri.order_item_id FOR UPDATE OF ri,oi
                """, (rs, row) -> new RefundLine(rs.getObject("order_item_id", UUID.class), rs.getInt("quantity"),
                rs.getObject("product_id", UUID.class), rs.getInt("original_quantity"), rs.getBigDecimal("line_total"),
                rs.getBigDecimal("discount_amount"), rs.getString("sku_snapshot"), rs.getString("product_name_snapshot")), returnId);
        BigDecimal totalRefund = BigDecimal.ZERO.setScale(2);
        for (RefundLine line : lines) {
            BigDecimal priorRefund = jdbc.queryForObject("""
                    SELECT COALESCE(sum(ri.refund_amount),0) FROM customer_return_items ri
                    JOIN customer_return_requests rr ON rr.id=ri.return_request_id
                    WHERE ri.order_item_id=? AND rr.status='REFUNDED'
                    """, BigDecimal.class, line.orderItemId()).setScale(2, RoundingMode.UNNECESSARY);
            long priorReturned = jdbc.queryForObject("""
                    SELECT COALESCE(sum(ri.quantity),0) FROM customer_return_items ri
                    JOIN customer_return_requests rr ON rr.id=ri.return_request_id
                    WHERE ri.order_item_id=? AND rr.status='REFUNDED'
                    """, Long.class, line.orderItemId());
            BigDecimal lineNet = line.lineTotal().subtract(line.discountAmount()).setScale(2, RoundingMode.UNNECESSARY);
            BigDecimal amount = priorReturned + line.quantity() == line.originalQuantity()
                    ? lineNet.subtract(priorRefund)
                    : lineNet.multiply(BigDecimal.valueOf(line.quantity()))
                            .divide(BigDecimal.valueOf(line.originalQuantity()), 2, RoundingMode.DOWN);
            if (amount.signum() < 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "Refund allocation exceeds the purchased line value.");
            totalRefund = totalRefund.add(amount).setScale(2, RoundingMode.UNNECESSARY);
            jdbc.update("UPDATE customer_return_items SET refund_amount=? WHERE return_request_id=? AND order_item_id=?",
                    amount, returnId, line.orderItemId());

            var stocks = jdbc.query("SELECT quantity_on_hand,quantity_reserved FROM inventory WHERE product_id=? FOR UPDATE",
                    (rs, row) -> new Stock(rs.getLong(1), rs.getLong(2)), line.productId());
            if (stocks.isEmpty()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Inventory is unavailable for a return restock.");
            Stock stock = stocks.getFirst();
            long newOnHand = stock.onHand() + line.quantity();
            jdbc.update("UPDATE inventory SET quantity_on_hand=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE product_id=?",
                    newOnHand, line.productId());
            jdbc.update("""
                    INSERT INTO inventory_movements(id,product_id,movement_type,quantity_delta,reserved_delta,
                        previous_quantity,new_quantity,previous_reserved,new_reserved,reason,reference_id,performed_by)
                    VALUES(?,?,'RETURN_RESTOCK',?,0,?,?,?,?,'Return received and simulated refund issued',?,?)
                    """, UUID.randomUUID(), line.productId(), line.quantity(), stock.onHand(), newOnHand,
                    stock.reserved(), stock.reserved(), returnId, adminId);
        }
        BigDecimal newRefunded = payment.refundedAmount().add(totalRefund).setScale(2, RoundingMode.UNNECESSARY);
        if (newRefunded.compareTo(payment.amount()) > 0)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The refund exceeds the captured simulated payment.");
        jdbc.update("UPDATE payments SET refunded_amount=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", newRefunded, payment.id());
        jdbc.update("""
                INSERT INTO simulated_refunds(id,return_request_id,payment_id,amount,currency,created_by)
                VALUES(?,?,?,?,?,?)
                """, UUID.randomUUID(), returnId, payment.id(), totalRefund, payment.currency(), adminId);
    }

    private ReturnRequest view(UUID id, UUID ownerId, boolean lock) {
        String owner = ownerId == null ? "" : " AND r.customer_id=?";
        String sql = """
                SELECT r.id,r.order_id,o.order_number,o.currency,r.status,r.reason,r.resolution_reason,r.requested_at,r.customer_id
                FROM customer_return_requests r JOIN customer_orders o ON o.id=r.order_id WHERE r.id=?
                """ + owner + (lock ? " FOR UPDATE OF r" : "");
        var rows = ownerId == null
                ? jdbc.query(sql, (rs, row) -> new ReturnHead(rs.getObject("id", UUID.class), rs.getObject("order_id", UUID.class),
                        rs.getString("order_number"), rs.getString("currency").trim(), rs.getString("status"), rs.getString("reason"), rs.getString("resolution_reason"),
                        rs.getObject("requested_at", OffsetDateTime.class)), id)
                : jdbc.query(sql, (rs, row) -> new ReturnHead(rs.getObject("id", UUID.class), rs.getObject("order_id", UUID.class),
                        rs.getString("order_number"), rs.getString("currency").trim(), rs.getString("status"), rs.getString("reason"), rs.getString("resolution_reason"),
                        rs.getObject("requested_at", OffsetDateTime.class)), id, ownerId);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Return request not found.");
        ReturnHead head = rows.getFirst();
        List<ReturnLine> items = jdbc.query("""
                SELECT ri.order_item_id,oi.sku_snapshot,oi.product_name_snapshot,ri.quantity,ri.refund_amount
                FROM customer_return_items ri JOIN order_items oi ON oi.id=ri.order_item_id
                WHERE ri.return_request_id=? ORDER BY oi.product_name_snapshot,oi.sku_snapshot
                """, (rs, row) -> new ReturnLine(rs.getObject("order_item_id", UUID.class), rs.getString("sku_snapshot"),
                rs.getString("product_name_snapshot"), rs.getInt("quantity"), rs.getBigDecimal("refund_amount")), id);
        List<ReturnHistory> history = jdbc.query("""
                SELECT from_status,to_status,actor_user_id,reason,created_at
                FROM customer_return_history WHERE return_request_id=? ORDER BY created_at,id
                """, (rs, row) -> new ReturnHistory(rs.getString("from_status"), rs.getString("to_status"),
                rs.getObject("actor_user_id", UUID.class), rs.getString("reason"), rs.getObject("created_at", OffsetDateTime.class)), id);
        BigDecimal refund = items.stream().map(ReturnLine::refundAmount).reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2);
        return new ReturnRequest(head.id(), head.orderId(), head.orderNumber(), head.currency(), head.status(), head.reason(),
                head.resolutionReason(), head.requestedAt(), items, refund, history);
    }

    private static String requestHash(UUID orderId, String reason, List<RequestedLine> lines) {
        String canonical = orderId + "\n" + reason + "\n" + lines.stream()
                .map(line -> line.orderItemId() + ":" + line.quantity()).reduce("", (a, b) -> a + b + "\n");
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(canonical.getBytes(StandardCharsets.UTF_8))); }
        catch (NoSuchAlgorithmException impossible) { throw new IllegalStateException(impossible); }
    }

    private record OrderEligibility(String status, String paymentStatus, String orderNumber) {}
    private record ExistingRequest(UUID id, String requestHash) {}
    private record Quantity(int ordered, long returned) {}
    private record LockedRequest(String status, UUID customerId, UUID orderId) {}
    private record Payment(UUID id, BigDecimal amount, BigDecimal refundedAmount, String currency) {}
    private record RefundLine(UUID orderItemId, int quantity, UUID productId, int originalQuantity,
            BigDecimal lineTotal, BigDecimal discountAmount, String sku, String name) {}
    private record Stock(long onHand, long reserved) {}
    private record ReturnHead(UUID id, UUID orderId, String orderNumber, String currency, String status, String reason,
            String resolutionReason, OffsetDateTime requestedAt) {}
}
