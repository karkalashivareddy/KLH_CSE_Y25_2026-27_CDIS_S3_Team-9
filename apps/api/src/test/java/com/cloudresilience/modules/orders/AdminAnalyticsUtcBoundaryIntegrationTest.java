package com.cloudresilience.modules.orders;

import static org.assertj.core.api.Assertions.assertThat;

import com.cloudresilience.modules.orders.application.AdminAnalyticsService;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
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
class AdminAnalyticsUtcBoundaryIntegrationTest {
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
    void reportIncludesUtcStartAndLastMicrosecondButExcludesFollowingMidnight() {
        UUID customer = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name) VALUES(?,?,?,'UTC','Boundary')",
                customer, "analytics-boundary-" + customer + "@example.test", "synthetic-test-hash");
        LocalDate day = LocalDate.of(2027, 1, 1);
        Instant start = day.atStartOfDay(ZoneOffset.UTC).toInstant();
        Instant end = day.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
        insertPaidOrder(customer, start.minusSeconds(1));
        insertPaidOrder(customer, start);
        insertPaidOrder(customer, end.minusNanos(1_000));
        insertPaidOrder(customer, end);

        var report = analytics.report(day, day);
        assertThat(report.totalOrders()).isEqualTo(2);
        assertThat(report.paidOrders()).isEqualTo(2);
        assertThat(report.currencies()).singleElement().satisfies(currency -> {
            assertThat(currency.currency()).isEqualTo("USD");
            assertThat(currency.capturedRevenue()).isEqualByComparingTo("20.00");
        });
    }

    private void insertPaidOrder(UUID customer, Instant createdAt) {
        UUID order = UUID.randomUUID();
        Timestamp timestamp = Timestamp.from(createdAt);
        BigDecimal total = new BigDecimal("10.00");
        String suffix = order.toString().replace("-", "").substring(0, 12).toUpperCase();
        jdbc.update("""
                INSERT INTO customer_orders(id,order_number,customer_id,status,payment_status,subtotal,discount_amount,
                    tax_amount,shipping_amount,total_amount,currency,idempotency_key,request_hash,created_at,updated_at)
                VALUES(?,?,?,'CONFIRMED','SUCCEEDED',?,0,0,0,?,'USD',?,?,?,?)
                """, order, "AN-UTC-" + suffix, customer, total, total, "analytics-utc-" + order,
                "a".repeat(64), timestamp, timestamp);
        jdbc.update("INSERT INTO payments(id,order_id,request_id,status,amount,currency) VALUES(?,?,?,'SUCCEEDED',?,'USD')",
                UUID.randomUUID(), order, UUID.randomUUID(), total);
    }
}
