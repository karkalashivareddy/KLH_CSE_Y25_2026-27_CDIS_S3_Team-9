package com.cloudresilience.modules.orders.application;

import com.cloudresilience.modules.events.application.AdminAuditService;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Persists the approved synthetic pick, pack and carrier tracking lifecycle. */
@Service
public class FulfillmentService {
    public record Event(UUID id, UUID eventKey, String state, String description, String location, Instant occurredAt) {}
    public record Shipment(UUID id, UUID orderId, String carrierCode, String trackingNumber, String state,
            Instant createdAt, List<Event> events) {}

    private final JdbcTemplate jdbc;
    private final OrderWorkflowService workflow;
    private final AdminAuditService audit;

    public FulfillmentService(JdbcTemplate jdbc, OrderWorkflowService workflow, AdminAuditService audit) {
        this.jdbc = jdbc;
        this.workflow = workflow;
        this.audit = audit;
    }

    @Transactional
    public Shipment start(UUID adminId, UUID orderId) {
        List<String> statuses = jdbc.query("SELECT status FROM customer_orders WHERE id=? FOR UPDATE",
                (rs, row) -> rs.getString(1), orderId);
        if (statuses.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found.");
        List<UUID> existing = jdbc.query("SELECT id FROM order_fulfillments WHERE order_id=?", (rs, row) -> rs.getObject(1, UUID.class), orderId);
        if (!existing.isEmpty()) return getById(existing.getFirst());
        if (!"PROCESSING".equals(statuses.getFirst())) throw new ResponseStatusException(HttpStatus.CONFLICT, "Only processing orders can enter fulfillment.");
        UUID id = UUID.randomUUID();
        String tracking = "CRS-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase(java.util.Locale.ROOT);
        jdbc.update("INSERT INTO order_fulfillments(id,order_id,carrier_code,tracking_number,current_state) VALUES(?,?,'CLOUDRESILIENCE-SIM',?,'ALLOCATED')",
                id, orderId, tracking);
        append(id, UUID.randomUUID(), "ALLOCATED", "Order allocated to the fulfillment queue.", null, adminId);
        audit.record(adminId, "FULFILLMENT_STARTED", "ORDER", orderId.toString(), "Started fulfillment allocation.");
        return getById(id);
    }

    @Transactional
    public Shipment append(UUID adminId, UUID orderId, UUID eventKey, String nextState, String description, String location) {
        List<UUID> ids = jdbc.query("SELECT id FROM order_fulfillments WHERE order_id=? FOR UPDATE", (rs, row) -> rs.getObject(1, UUID.class), orderId);
        if (ids.isEmpty()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Start fulfillment before recording carrier events.");
        UUID id = ids.getFirst();
        List<EventFingerprint> duplicate = jdbc.query("SELECT state,description,location FROM order_fulfillment_events WHERE fulfillment_id=? AND event_key=?",
                (rs, row) -> new EventFingerprint(rs.getString("state"), rs.getString("description"), rs.getString("location")), id, eventKey);
        if (!duplicate.isEmpty()) {
            EventFingerprint prior = duplicate.getFirst();
            String normalizedLocation = location == null || location.isBlank() ? null : location.strip();
            if (!prior.state().equals(nextState) || !prior.description().equals(description.strip())
                    || !java.util.Objects.equals(prior.location(), normalizedLocation))
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This event key was already used for a different tracking event.");
            return getById(id);
        }
        String current = jdbc.queryForObject("SELECT current_state FROM order_fulfillments WHERE id=?", String.class, id);
        if (!allowed(current, nextState)) throw new ResponseStatusException(HttpStatus.CONFLICT, "That fulfillment transition is not allowed.");
        if ("IN_TRANSIT".equals(nextState)) {
            String orderStatus = jdbc.queryForObject("SELECT status FROM customer_orders WHERE id=? FOR UPDATE", String.class, orderId);
            if ("PROCESSING".equals(orderStatus)) workflow.transitionAdmin(adminId, orderId, com.cloudresilience.modules.orders.domain.OrderStatus.SHIPPED, description);
            else if (!"SHIPPED".equals(orderStatus)) throw new ResponseStatusException(HttpStatus.CONFLICT, "The order must be processing or shipped before transit events.");
        }
        if ("DELIVERED".equals(nextState)) {
            String orderStatus = jdbc.queryForObject("SELECT status FROM customer_orders WHERE id=? FOR UPDATE", String.class, orderId);
            if (!"SHIPPED".equals(orderStatus)) throw new ResponseStatusException(HttpStatus.CONFLICT, "The order must be shipped before delivery can be confirmed.");
            workflow.transitionAdmin(adminId, orderId, com.cloudresilience.modules.orders.domain.OrderStatus.DELIVERED, description);
        }
        if ("EXCEPTION".equals(nextState)) workflow.recordShipmentException(adminId, orderId, description);
        jdbc.update("UPDATE order_fulfillments SET current_state=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", nextState, id);
        append(id, eventKey, nextState, description, location, adminId);
        audit.record(adminId, "FULFILLMENT_EVENT_RECORDED", "ORDER", orderId.toString(), "Recorded fulfillment state " + nextState + ".");
        return getById(id);
    }

    @Transactional(readOnly = true)
    public Shipment forCustomer(UUID customerId, UUID orderId) {
        List<UUID> ids = jdbc.query("SELECT f.id FROM order_fulfillments f JOIN customer_orders o ON o.id=f.order_id WHERE f.order_id=? AND o.customer_id=?",
                (rs, row) -> rs.getObject(1, UUID.class), orderId, customerId);
        if (ids.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tracking information not found.");
        return getById(ids.getFirst());
    }

    @Transactional(readOnly = true)
    public Shipment forAdmin(UUID orderId) {
        List<UUID> ids = jdbc.query("SELECT id FROM order_fulfillments WHERE order_id=?", (rs, row) -> rs.getObject(1, UUID.class), orderId);
        if (ids.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Fulfillment not found.");
        return getById(ids.getFirst());
    }

    private void append(UUID fulfillmentId, UUID eventKey, String state, String description, String location, UUID actor) {
        jdbc.update("INSERT INTO order_fulfillment_events(id,fulfillment_id,event_key,state,description,location,actor_user_id,occurred_at) VALUES(?,?,?,?,?,?,?,CURRENT_TIMESTAMP)",
                UUID.randomUUID(), fulfillmentId, eventKey, state, description.strip(), location == null || location.isBlank() ? null : location.strip(), actor);
    }

    private Shipment getById(UUID id) {
        List<Shipment> records = jdbc.query("SELECT id,order_id,carrier_code,tracking_number,current_state,created_at FROM order_fulfillments WHERE id=?",
                (rs, row) -> new Shipment(rs.getObject("id", UUID.class), rs.getObject("order_id", UUID.class), rs.getString("carrier_code"),
                        rs.getString("tracking_number"), rs.getString("current_state"), rs.getTimestamp("created_at").toInstant(), List.of()), id);
        Shipment shipment = records.getFirst();
        return new Shipment(shipment.id(), shipment.orderId(), shipment.carrierCode(), shipment.trackingNumber(),
                shipment.state(), shipment.createdAt(), events(id));
    }

    private List<Event> events(UUID id) {
        return jdbc.query("SELECT id,event_key,state,description,location,occurred_at FROM order_fulfillment_events WHERE fulfillment_id=? ORDER BY occurred_at,id",
                (rs, row) -> new Event(rs.getObject("id", UUID.class), rs.getObject("event_key", UUID.class), rs.getString("state"),
                        rs.getString("description"), rs.getString("location"), rs.getTimestamp("occurred_at").toInstant()), id);
    }

    private boolean allowed(String current, String next) {
        return Map.of("ALLOCATED", List.of("PICKED"), "PICKED", List.of("PACKED"), "PACKED", List.of("IN_TRANSIT"),
                "IN_TRANSIT", List.of("EXCEPTION", "DELIVERED"), "EXCEPTION", List.of("IN_TRANSIT")).getOrDefault(current, List.of()).contains(next);
    }

    private record EventFingerprint(String state, String description, String location) {}
}
