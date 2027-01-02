package com.cloudresilience.modules.orders;

import static org.assertj.core.api.Assertions.assertThat;

import com.cloudresilience.modules.orders.application.AdminAnalyticsService;
import java.math.BigDecimal;
import java.time.LocalDate;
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
class AdminAnalyticsCurrencyAndEmptyIntegrationTest {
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
    void emptyReportIsZeroSafeAndPaidTotalsStaySeparatedByCurrency() {
        LocalDate todayUtc = LocalDate.now(java.time.ZoneOffset.UTC);
        var empty = analytics.report(todayUtc, todayUtc);
        assertThat(empty.totalOrders()).isZero();
        assertThat(empty.paidOrders()).isZero();
        assertThat(empty.currencies()).isEmpty();
        assertThat(empty.categories()).isEmpty();
        assertThat(empty.topProducts()).isEmpty();

        UUID customer = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name) VALUES(?,?,?,'Analytics','Currency')",
                customer, "analytics-currency-" + customer + "@example.test", "synthetic-test-hash");
        insertPaidOrder(customer, "USD", "11.25");
        insertPaidOrder(customer, "INR", "956.25");

        var report = analytics.report(todayUtc, todayUtc);
        assertThat(report.paidOrders()).isEqualTo(2);
        assertThat(report.currencies()).hasSize(2);
        assertThat(report.currencies()).extracting(AdminAnalyticsService.CurrencyPerformance::currency)
                .containsExactly("INR", "USD");
        assertThat(report.currencies()).extracting(AdminAnalyticsService.CurrencyPerformance::capturedRevenue)
                .containsExactly(new BigDecimal("956.25"), new BigDecimal("11.25"));
        assertThat(report.currencies()).extracting(AdminAnalyticsService.CurrencyPerformance::netRevenue)
                .containsExactly(new BigDecimal("956.25"), new BigDecimal("11.25"));
    }

    private void insertPaidOrder(UUID customer, String currency, String amount) {
        UUID order = UUID.randomUUID();
        BigDecimal total = new BigDecimal(amount);
        String key = "analytics-currency-" + order;
        jdbc.update("""
                INSERT INTO customer_orders(id,order_number,customer_id,status,payment_status,subtotal,discount_amount,
                    tax_amount,shipping_amount,total_amount,currency,idempotency_key,request_hash)
                VALUES(?,?,?,'CONFIRMED','SUCCEEDED',?,0,0,0,?,?,?,?)
                """, order, "AN-CURRENCY-" + order.toString().substring(0, 12).toUpperCase(), customer,
                total, total, currency, key, "d".repeat(64));
        jdbc.update("INSERT INTO payments(id,order_id,request_id,status,amount,currency) VALUES(?,?,?,'SUCCEEDED',?,?)",
                UUID.randomUUID(), order, UUID.randomUUID(), total, currency);
    }
}
