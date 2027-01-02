package com.cloudresilience.modules.orders;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.identity.domain.RoleName;
import com.cloudresilience.modules.events.application.EventEnvelopeCodec;
import com.cloudresilience.modules.events.application.OrderNotificationProjection;
import com.cloudresilience.modules.events.domain.EventEnvelope;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(properties = {"app.messaging.enabled=false", "app.outbox.publisher.enabled=false"})
@AutoConfigureMockMvc
@Testcontainers(disabledWithoutDocker = true)
@EnabledIfSystemProperty(named = "runIntegrationTests", matches = "true")
class ReturnsIntegrationTest {
    @Container static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17.7-alpine3.22");
    @Container static final GenericContainer<?> REDIS = new GenericContainer<>("redis:8.4.0-alpine3.22").withExposedPorts(6379);

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry p) {
        p.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        p.add("spring.datasource.username", POSTGRES::getUsername);
        p.add("spring.datasource.password", POSTGRES::getPassword);
        p.add("spring.session.store-type", () -> "redis");
        p.add("spring.data.redis.host", REDIS::getHost);
        p.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    @Autowired EventEnvelopeCodec eventCodec;
    @Autowired OrderNotificationProjection notificationProjection;
    private UUID customer;
    private UUID otherCustomer;
    private UUID admin;
    private UUID product;
    private UUID order;
    private UUID orderItem;

    @BeforeEach
    void fixture() {
        clearReturnFixtures();
        customer = user("returns-customer", RoleName.CUSTOMER);
        otherCustomer = user("returns-other", RoleName.CUSTOMER);
        admin = user("returns-admin", RoleName.ADMIN);
        UUID category = UUID.randomUUID();
        product = UUID.randomUUID();
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        jdbc.update("INSERT INTO categories(id,name,slug,active) VALUES(?,?,?,true)", category, "Return test", "return-test-" + suffix);
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,currency,category_id,status) VALUES(?,?,?, ?,10.00,'INR',?,'ACTIVE')",
                product, "RET-" + suffix.toUpperCase(), "Return item", "return-item-" + suffix, category);
        jdbc.update("INSERT INTO inventory(id,product_id,quantity_on_hand,quantity_reserved) VALUES(?,?,3,0)", UUID.randomUUID(), product);

        order = UUID.randomUUID();
        String orderNumber = "CR-RETURN-" + suffix.toUpperCase();
        jdbc.update("""
                INSERT INTO customer_orders(id,order_number,customer_id,status,payment_status,subtotal,discount_amount,
                    tax_amount,shipping_amount,total_amount,currency,idempotency_key,request_hash)
                VALUES(?,?,?,'DELIVERED','SUCCEEDED',30,0,0,0,30,'INR',?,'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')
                """, order, orderNumber, customer, "return-order-" + suffix);
        orderItem = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO order_items(id,order_id,product_id,sku_snapshot,product_name_snapshot,unit_price,quantity,line_total)
                VALUES(?,?,?,?,?,10,3,30)
                """, orderItem, order, product, "RET-" + suffix.toUpperCase(), "Return item");
        jdbc.update("INSERT INTO payments(id,order_id,request_id,provider,status,amount,currency) VALUES(?,?,?,'SIMULATED','SUCCEEDED',30,'INR')",
                UUID.randomUUID(), order, UUID.randomUUID());
    }

    private void clearReturnFixtures() {
        jdbc.update("DELETE FROM in_app_notifications WHERE event_type='OrderReturnUpdated'");
        jdbc.update("DELETE FROM outbox_events WHERE event_type='OrderReturnUpdated'");
        jdbc.update("DELETE FROM simulated_refunds");
        // The domain trigger forbids DELETE even in tests. TRUNCATE is confined
        // to this disposable Testcontainers database and preserves that invariant.
        jdbc.execute("TRUNCATE TABLE customer_return_history");
        jdbc.update("DELETE FROM customer_return_items");
        jdbc.update("DELETE FROM customer_return_requests");
    }

    @Test
    void customerOwnsReturnAndAdminReceiptIssuesOneSimulatedPartialRefundAndRestock() throws Exception {
        String key = "return-" + UUID.randomUUID();
        String response = mvc.perform(post("/api/v1/account/returns/orders/{orderId}", order)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .header("Idempotency-Key", key).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Arrived damaged\",\"items\":[{\"orderItemId\":\"" + orderItem + "\",\"quantity\":2}]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("REQUESTED"))
                .andExpect(jsonPath("$.items[0].quantity").value(2)).andReturn().getResponse().getContentAsString();
        UUID returnId = UUID.fromString(com.jayway.jsonpath.JsonPath.read(response, "$.id"));

        mvc.perform(post("/api/v1/account/returns/orders/{orderId}", order)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .header("Idempotency-Key", key).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Arrived damaged\",\"items\":[{\"orderItemId\":\"" + orderItem + "\",\"quantity\":2}]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(returnId.toString()));
        mvc.perform(get("/api/v1/account/returns").with(authentication(token(otherCustomer, RoleName.CUSTOMER))))
                .andExpect(status().isOk()).andExpect(jsonPath("$", org.hamcrest.Matchers.empty()));

        transition(returnId, "APPROVED");
        transition(returnId, "RECEIVED");
        mvc.perform(patch("/api/v1/admin/returns/{id}/status", returnId).with(authentication(token(admin, RoleName.ADMIN))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"REFUNDED\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("REFUNDED"))
                .andExpect(jsonPath("$.refundAmount").value(20.00));

        assertThat(jdbc.queryForObject("SELECT quantity_on_hand FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(5L);
        assertThat(jdbc.queryForObject("SELECT refunded_amount FROM payments WHERE order_id=?", java.math.BigDecimal.class, order)).isEqualByComparingTo("20.00");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM simulated_refunds WHERE return_request_id=? AND status='SIMULATED'", Integer.class, returnId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inventory_movements WHERE reference_id=? AND movement_type='RETURN_RESTOCK'", Integer.class, returnId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM admin_audit_activity WHERE resource_type='RETURN' AND resource_id=? AND action='RETURN_STATUS_CHANGED'",
                Integer.class, returnId.toString())).isEqualTo(3);

        List<String> returnEvents = jdbc.query("SELECT payload::text FROM outbox_events WHERE event_type='OrderReturnUpdated' AND aggregate_id=? ORDER BY occurred_at,id",
                (rs, row) -> rs.getString(1), order);
        assertThat(returnEvents).hasSize(4);
        List<EventEnvelope> decodedEvents = returnEvents.stream().map(json -> eventCodec.decode(json.getBytes(java.nio.charset.StandardCharsets.UTF_8))).toList();
        decodedEvents.forEach(notificationProjection::project);
        decodedEvents.forEach(notificationProjection::project); // Event delivery may be repeated; projection is idempotent.
        assertThat(jdbc.queryForObject("SELECT count(*) FROM in_app_notifications WHERE customer_id=? AND event_type='OrderReturnUpdated'", Integer.class, customer)).isEqualTo(4);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM in_app_notifications WHERE customer_id=? AND event_type='OrderReturnUpdated' AND body LIKE '%completed with a simulated refund%'", Integer.class, customer))
                .isEqualTo(1);

        mvc.perform(patch("/api/v1/admin/returns/{id}/status", returnId).with(authentication(token(admin, RoleName.ADMIN))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"REFUNDED\"}"))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT quantity_on_hand FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(5L);
        assertThat(jdbc.queryForObject("SELECT refunded_amount FROM payments WHERE order_id=?", java.math.BigDecimal.class, order))
                .isEqualByComparingTo("20.00");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM simulated_refunds WHERE return_request_id=? AND status='SIMULATED'",
                Integer.class, returnId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inventory_movements WHERE reference_id=? AND movement_type='RETURN_RESTOCK'",
                Integer.class, returnId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM admin_audit_activity WHERE resource_type='RETURN' AND resource_id=? AND action='RETURN_STATUS_CHANGED'",
                Integer.class, returnId.toString())).isEqualTo(3);
    }

    @Test
    void splitPartialRefundsAllocateFinalCentWithoutOverRefunding() throws Exception {
        order = UUID.randomUUID();
        orderItem = UUID.randomUUID();
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        UUID promotionId = UUID.randomUUID();
        String couponCode = "SPLIT" + suffix.toUpperCase();
        jdbc.update("""
                INSERT INTO promotions(id,code,discount_type,discount_value,currency,minimum_subtotal,starts_at,ends_at,max_redemptions,max_per_customer)
                VALUES(?,?,'FIXED',0.01,'INR',0,CURRENT_TIMESTAMP - INTERVAL '1 day',CURRENT_TIMESTAMP + INTERVAL '1 day',10,1)
                """, promotionId, couponCode);
        jdbc.update("""
                INSERT INTO customer_orders(id,order_number,customer_id,status,payment_status,subtotal,discount_amount,
                    tax_amount,shipping_amount,total_amount,currency,idempotency_key,request_hash,promotion_id,coupon_code_snapshot)
                VALUES(?,?,?,'DELIVERED','SUCCEEDED',9.99,0.01,0,0,9.98,'INR',?,?,?,?)
                """, order, "CR-SPLIT-" + suffix, customer, "split-refund-order-" + suffix,
                "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb", promotionId, couponCode);
        jdbc.update("""
                INSERT INTO order_items(id,order_id,product_id,sku_snapshot,product_name_snapshot,unit_price,quantity,line_total,discount_amount)
                VALUES(?,?,?,?,?,3.33,3,9.99,0.01)
                """, orderItem, order, product, "RET-SPLIT-" + suffix.toUpperCase(), "Return item snapshot");
        jdbc.update("INSERT INTO payments(id,order_id,request_id,provider,status,amount,currency) VALUES(?,?,?,'SIMULATED','SUCCEEDED',9.98,'INR')",
                UUID.randomUUID(), order, UUID.randomUUID());

        for (int index = 1; index <= 3; index++) {
            UUID returnId = requestReturn("split-refund-" + index, 1);
            transition(returnId, "APPROVED");
            transition(returnId, "RECEIVED");
            mvc.perform(patch("/api/v1/admin/returns/{id}/status", returnId)
                            .with(authentication(token(admin, RoleName.ADMIN))).with(csrf())
                            .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"REFUNDED\"}"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("REFUNDED"));
        }

        assertThat(jdbc.query("SELECT refund_amount FROM customer_return_items ri JOIN customer_return_requests rr ON rr.id=ri.return_request_id ORDER BY rr.requested_at,rr.id",
                (rs, row) -> rs.getBigDecimal(1))).containsExactly(
                        new java.math.BigDecimal("3.32"), new java.math.BigDecimal("3.32"), new java.math.BigDecimal("3.34"));
        assertThat(jdbc.queryForObject("SELECT refunded_amount FROM payments WHERE order_id=?", java.math.BigDecimal.class, order))
                .isEqualByComparingTo("9.98");
        assertThat(jdbc.queryForObject("SELECT quantity_on_hand FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(6L);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM simulated_refunds r JOIN payments p ON p.id=r.payment_id WHERE p.order_id=? AND r.status='SIMULATED'",
                Integer.class, order)).isEqualTo(3);
    }

    @Test
    void rejectsAnotherCustomersOrderAndPreventsExcessQuantityAcrossRequests() throws Exception {
        mvc.perform(post("/api/v1/account/returns/orders/{orderId}", order)
                        .with(authentication(token(otherCustomer, RoleName.CUSTOMER))).with(csrf())
                        .header("Idempotency-Key", "return-owner-test").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Not mine\",\"items\":[{\"orderItemId\":\"" + orderItem + "\",\"quantity\":1}]}"))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/account/returns/orders/{orderId}", order)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .header("Idempotency-Key", "return-too-many-1").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Return all\",\"items\":[{\"orderItemId\":\"" + orderItem + "\",\"quantity\":2}]}"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/account/returns/orders/{orderId}", order)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .header("Idempotency-Key", "return-too-many-2").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Extra item\",\"items\":[{\"orderItemId\":\"" + orderItem + "\",\"quantity\":2}]}"))
                .andExpect(status().isConflict());
    }

    @Test
    void rejectsMalformedIdempotencyKeyAsClientErrorAndNormalizesSurroundingWhitespace() throws Exception {
        mvc.perform(post("/api/v1/account/returns/orders/{orderId}", order)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .header("Idempotency-Key", "invalid key!").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Not suitable\",\"items\":[{\"orderItemId\":\"" + orderItem + "\",\"quantity\":1}]}"))
                .andExpect(status().isBadRequest());

        String response = mvc.perform(post("/api/v1/account/returns/orders/{orderId}", order)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .header("Idempotency-Key", "  normalized-key  ").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Not suitable\",\"items\":[{\"orderItemId\":\"" + orderItem + "\",\"quantity\":1}]}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        UUID requestId = UUID.fromString(com.jayway.jsonpath.JsonPath.read(response, "$.id"));
        mvc.perform(post("/api/v1/account/returns/orders/{orderId}", order)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .header("Idempotency-Key", "normalized-key").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Not suitable\",\"items\":[{\"orderItemId\":\"" + orderItem + "\",\"quantity\":1}]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(requestId.toString()));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM customer_return_requests WHERE customer_id=?", Integer.class, customer)).isEqualTo(1);
    }

    @Test
    void adminQueueIsNewestFirstPagedAndFilterableByStatus() throws Exception {
        UUID oldest = requestReturn("queue-oldest", 1);
        UUID middle = requestReturn("queue-middle", 1);
        UUID newest = requestReturn("queue-newest", 1);
        jdbc.update("UPDATE customer_return_requests SET requested_at=CURRENT_TIMESTAMP + (? * INTERVAL '1 second') WHERE id=?", -30, oldest);
        jdbc.update("UPDATE customer_return_requests SET requested_at=CURRENT_TIMESTAMP + (? * INTERVAL '1 second') WHERE id=?", -20, middle);
        jdbc.update("UPDATE customer_return_requests SET requested_at=CURRENT_TIMESTAMP + (? * INTERVAL '1 second') WHERE id=?", -10, newest);

        var adminAuth = authentication(token(admin, RoleName.ADMIN));
        mvc.perform(get("/api/v1/admin/returns?page=0&limit=2").with(adminAuth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(newest.toString()))
                .andExpect(jsonPath("$[1].id").value(middle.toString()));
        mvc.perform(get("/api/v1/admin/returns?page=1&limit=2").with(adminAuth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(oldest.toString()));

        transition(middle, "APPROVED");
        mvc.perform(get("/api/v1/admin/returns?status=approved").with(adminAuth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(middle.toString()));
        mvc.perform(get("/api/v1/admin/returns?status=not-a-status").with(adminAuth)).andExpect(status().isBadRequest());
    }

    private UUID requestReturn(String key, int quantity) throws Exception {
        String response = mvc.perform(post("/api/v1/account/returns/orders/{orderId}", order)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .header("Idempotency-Key", key).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Queue test\",\"items\":[{\"orderItemId\":\"" + orderItem + "\",\"quantity\":" + quantity + "}]}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(com.jayway.jsonpath.JsonPath.read(response, "$.id"));
    }

    private void transition(UUID returnId, String targetStatus) throws Exception {
        mvc.perform(patch("/api/v1/admin/returns/{id}/status", returnId).with(authentication(token(admin, RoleName.ADMIN))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"" + targetStatus + "\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value(targetStatus));
    }

    private UUID user(String prefix, RoleName role) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name) VALUES(?,?,?,'Return','Test')",
                id, prefix + "-" + id + "@example.test", "unused-test-hash");
        jdbc.update("INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE name=?", id, role.name());
        return id;
    }

    private UsernamePasswordAuthenticationToken token(UUID id, RoleName role) {
        UserPrincipal principal = new UserPrincipal(id, "returns-test@example.test", null, "Return", "Test", true, false, List.of(role));
        return UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
    }
}
