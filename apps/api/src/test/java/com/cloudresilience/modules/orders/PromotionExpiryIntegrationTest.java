package com.cloudresilience.modules.orders;

import static org.assertj.core.api.Assertions.assertThat;

import com.cloudresilience.modules.orders.application.PromotionService;
import java.util.List;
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
class PromotionExpiryIntegrationTest {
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
    @Autowired PromotionService promotions;

    @Test
    void expiredAndNotYetStartedPromotionsAreRejectedAtQuoteTime() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase();
        String expiredCode = "EXPIRED-" + suffix;
        String futureCode = "FUTURE-" + suffix;
        insertPromotion(expiredCode, "CURRENT_TIMESTAMP - INTERVAL '2 days'", "CURRENT_TIMESTAMP - INTERVAL '1 minute'");
        insertPromotion(futureCode, "CURRENT_TIMESTAMP + INTERVAL '1 minute'", "CURRENT_TIMESTAMP + INTERVAL '2 days'");

        var expired = promotions.quote(expiredCode, List.of(), null, "time@example.test", "INR");
        var future = promotions.quote(futureCode, List.of(), null, "time@example.test", "INR");

        assertThat(expired.applied()).isFalse();
        assertThat(expired.message()).contains("not currently active");
        assertThat(future.applied()).isFalse();
        assertThat(future.message()).contains("not currently active");
    }

    private void insertPromotion(String code, String startsAt, String endsAt) {
        jdbc.update("""
                INSERT INTO promotions(id,code,discount_type,discount_value,currency,minimum_subtotal,starts_at,ends_at,max_redemptions,max_per_customer)
                VALUES(?,?,'FIXED',5.00,'INR',0,%s,%s,10,1)
                """.formatted(startsAt, endsAt), UUID.randomUUID(), code);
    }
}
