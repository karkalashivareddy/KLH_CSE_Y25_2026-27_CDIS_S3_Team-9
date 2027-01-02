package com.cloudresilience.modules.orders;

import static org.assertj.core.api.Assertions.assertThat;

import com.cloudresilience.modules.orders.application.AdminAnalyticsService;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(properties = {"app.messaging.enabled=false", "app.outbox.publisher.enabled=false"})
@Testcontainers(disabledWithoutDocker = true)
@EnabledIfSystemProperty(named = "runIntegrationTests", matches = "true")
class AdminAnalyticsReturnedOrdersIntegrationTest {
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
    @Autowired AdminAnalyticsService analytics;

    @Test
    void analyticsCountsDistinctOrdersWithNonRejectedReturns() {
        UUID customer = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name) VALUES(?,?,?,'Returns','Analytics')",
                customer, "analytics-returns-" + customer + "@example.test", "synthetic-test-hash");
        UUID returnedOrder = insertOrder(customer, "RETURNED");
        UUID rejectedOrder = insertOrder(customer, "REJECTED");
        insertReturn(customer, returnedOrder, "REQUESTED");
        insertReturn(customer, returnedOrder, "REFUNDED");
        insertReturn(customer, rejectedOrder, "REJECTED");

        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        assertThat(analytics.report(today, today).returnedOrders()).isEqualTo(1);
    }

    private UUID insertOrder(UUID customer, String suffix) {
        UUID order = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO customer_orders(id,order_number,customer_id,status,payment_status,subtotal,discount_amount,
                    tax_amount,shipping_amount,total_amount,currency,idempotency_key,request_hash)
                VALUES(?,?,?,'CONFIRMED','SUCCEEDED',10.00,0,0,0,10.00,'INR',?,?)
                """, order, "AN-RETURN-" + suffix + "-" + order.toString().substring(0, 8).toUpperCase(), customer,
                "analytics-return-" + order, "b".repeat(64));
        return order;
    }

    private void insertReturn(UUID customer, UUID order, String status) {
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO customer_return_requests(id,order_id,customer_id,idempotency_key,request_hash,status,reason)
                VALUES(?,?,?,?,?,?,?)
                """, id, order, customer, "return-" + id, "c".repeat(64), status, "Synthetic analytics return fixture");
    }
}
