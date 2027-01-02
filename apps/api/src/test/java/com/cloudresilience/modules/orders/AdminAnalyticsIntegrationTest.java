package com.cloudresilience.modules.orders;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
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
class AdminAnalyticsIntegrationTest {
    @Container static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17.7-alpine3.22");
    @Container static final GenericContainer<?> REDIS = new GenericContainer<>("redis:8.4.0-alpine3.22").withExposedPorts(6379);

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        properties.add("spring.datasource.username", POSTGRES::getUsername);
        properties.add("spring.datasource.password", POSTGRES::getPassword);
        properties.add("spring.session.store-type", () -> "redis");
        properties.add("spring.data.redis.host", REDIS::getHost);
        properties.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    private UUID actorId;

    @BeforeEach
    void insertKnownSyntheticBusinessRecords() {
        actorId = UUID.randomUUID();
        UUID customerId = UUID.randomUUID();
        UUID categoryId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name) VALUES(?,?,?,?,?)",
                actorId, "analytics-admin-" + actorId + "@example.test", "synthetic-hash", "Analytics", "Admin");
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name) VALUES(?,?,?,?,?)",
                customerId, "analytics-shopper-" + customerId + "@example.test", "synthetic-hash", "Analytics", "Shopper");
        jdbc.update("INSERT INTO categories(id,name,slug) VALUES(?,?,?)", categoryId, "Analytics Fixtures", "analytics-fixtures-" + categoryId);
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,currency,category_id,status) VALUES(?,?,?,?,?,'INR',?,'ACTIVE')",
                productId, "CR-ANALYTICS-" + productId.toString().substring(0, 8).toUpperCase(), "Analytics fixture product",
                "analytics-product-" + productId, new BigDecimal("100.00"), categoryId);
        jdbc.update("INSERT INTO inventory(id,product_id,quantity_on_hand,quantity_reserved) VALUES(?,?,4,0)", UUID.randomUUID(), productId);

        UUID promotionId = UUID.randomUUID();
        String couponCode = "ANALYTICS" + promotionId.toString().substring(0, 8).toUpperCase();
        jdbc.update("""
                INSERT INTO promotions(id,code,discount_type,discount_value,minimum_subtotal,starts_at,ends_at,max_redemptions,max_per_customer)
                VALUES(?,?,'PERCENTAGE',10,0,'2026-12-01T00:00:00Z','2027-01-10T00:00:00Z',10,1)
                """, promotionId, couponCode);

        UUID deliveredOrder = insertOrder(customerId, "DELIVERED", "SUCCEEDED", "100.00", "10.00", "90.00", "INR", "2026-12-31T23:59:59Z", null, promotionId, couponCode);
        UUID processingOrder = insertOrder(customerId, "PROCESSING", "SUCCEEDED", "50.00", "0.00", "50.00", "USD", "2026-12-31T12:00:00Z", null, null, null);
        insertOrder(customerId, "CANCELLED", "VOIDED", "0.00", "0.00", "0.00", "INR", "2027-01-01T00:00:00Z", "synthetic date-boundary cancellation", null, null);
        jdbc.update("UPDATE payments SET refunded_amount=20.00 WHERE order_id=?", deliveredOrder);
        insertItem(deliveredOrder, productId, "100.00", "1", "100.00", "10.00");
        insertItem(processingOrder, productId, "50.00", "1", "50.00", "0.00");
        jdbc.update("INSERT INTO order_fulfillments(id,order_id,carrier_code,tracking_number,current_state) VALUES(?,?,?,?,?)",
                UUID.randomUUID(), processingOrder, "SYNTHETIC", "AN-" + processingOrder.toString().substring(0, 28), "EXCEPTION");
    }

    @Test
    void administratorGetsUtcBoundedRevenueCategoryFulfillmentAndStockAggregates() throws Exception {
        mvc.perform(get("/api/v1/admin/analytics?from=2026-12-31&through=2026-12-31").with(admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.timeZone").value("UTC"))
                .andExpect(jsonPath("$.totalOrders").value(2))
                .andExpect(jsonPath("$.deliveredOrders").value(1))
                .andExpect(jsonPath("$.cancelledOrders").value(0))
                .andExpect(jsonPath("$.paidOrders").value(2))
                .andExpect(jsonPath("$.currencies.length()").value(2))
                .andExpect(jsonPath("$.currencies[0].currency").value("INR"))
                .andExpect(jsonPath("$.currencies[0].capturedRevenue").value(90.00))
                .andExpect(jsonPath("$.currencies[0].refundedRevenue").value(20.00))
                .andExpect(jsonPath("$.currencies[0].netRevenue").value(70.00))
                .andExpect(jsonPath("$.currencies[0].averagePaidOrderValue").value(90.00))
                .andExpect(jsonPath("$.currencies[1].currency").value("USD"))
                .andExpect(jsonPath("$.currencies[1].capturedRevenue").value(50.00))
                .andExpect(jsonPath("$.processingOrders").value(1))
                .andExpect(jsonPath("$.shippedOrders").value(0))
                .andExpect(jsonPath("$.activeDeliveryExceptions").value(1))
                .andExpect(jsonPath("$.lowStockProducts").value(1))
                .andExpect(jsonPath("$.categories[0].category").value("Analytics Fixtures"))
                .andExpect(jsonPath("$.categories[0].currency").value("INR"))
                .andExpect(jsonPath("$.categories[0].quantity").value(1))
                .andExpect(jsonPath("$.categories[0].netSales").value(90.00))
                .andExpect(jsonPath("$.categories[1].currency").value("USD"))
                .andExpect(jsonPath("$.categories[1].netSales").value(50.00));
    }

    @Test
    void customerCannotReadAdministrativeAnalyticsAndDateRangeIsBounded() throws Exception {
        mvc.perform(get("/api/v1/admin/analytics?from=2026-12-31&through=2026-12-31").with(customer()))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/admin/analytics?from=2025-01-01&through=2026-12-31").with(admin()))
                .andExpect(status().isBadRequest());
    }

    private UUID insertOrder(UUID customerId, String status, String paymentStatus, String subtotal,
            String discount, String total, String currency, String createdAt, String cancellationReason, UUID promotionId, String couponCode) {
        UUID orderId = UUID.randomUUID();
        Timestamp timestamp = Timestamp.from(Instant.parse(createdAt));
        jdbc.update("""
                INSERT INTO customer_orders(id,order_number,customer_id,status,payment_status,subtotal,discount_amount,
                    tax_amount,shipping_amount,total_amount,currency,idempotency_key,request_hash,cancellation_reason,promotion_id,coupon_code_snapshot,created_at,updated_at)
                VALUES(?,?,?,?,?,?,?,0,0,?,?,?,?,?,?,?,?,?)
                """, orderId, "AN-" + orderId.toString().substring(0, 28), customerId, status, paymentStatus, new BigDecimal(subtotal),
                new BigDecimal(discount), new BigDecimal(total), currency, "analytics-" + orderId,
                "a".repeat(64), cancellationReason, promotionId, couponCode, timestamp, timestamp);
        jdbc.update("""
                INSERT INTO payments(id,order_id,request_id,status,amount,currency,refunded_amount,created_at,updated_at)
                VALUES(?,?,?,?,?,?,0,?,?)
                """, UUID.randomUUID(), orderId, UUID.randomUUID(), paymentStatus, new BigDecimal(total), currency, timestamp, timestamp);
        return orderId;
    }

    private void insertItem(UUID orderId, UUID productId, String price, String quantity, String lineTotal, String discount) {
        jdbc.update("""
                INSERT INTO order_items(id,order_id,product_id,sku_snapshot,product_name_snapshot,unit_price,quantity,line_total,discount_amount)
                VALUES(?,?,?,?,?,?,?, ?,?)
                """, UUID.randomUUID(), orderId, productId, "CR-ANALYTICS-SNAPSHOT", "Analytics fixture snapshot",
                new BigDecimal(price), Integer.valueOf(quantity), new BigDecimal(lineTotal), new BigDecimal(discount));
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor admin() { return principal("ADMIN"); }
    private org.springframework.test.web.servlet.request.RequestPostProcessor customer() { return principal("CUSTOMER"); }
    private org.springframework.test.web.servlet.request.RequestPostProcessor principal(String role) {
        var principal = new UserPrincipal(actorId, "analytics@example.test", null, "Synthetic", "User", true, false,
                List.of(com.cloudresilience.modules.identity.domain.RoleName.valueOf(role)));
        var authentication = UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
        return SecurityMockMvcRequestPostProcessors.authentication(authentication);
    }
}
