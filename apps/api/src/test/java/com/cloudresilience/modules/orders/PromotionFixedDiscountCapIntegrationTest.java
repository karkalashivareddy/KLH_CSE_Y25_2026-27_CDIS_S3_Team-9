package com.cloudresilience.modules.orders;

import static org.assertj.core.api.Assertions.assertThat;

import com.cloudresilience.modules.orders.application.PromotionService;
import java.math.BigDecimal;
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
class PromotionFixedDiscountCapIntegrationTest {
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
    void fixedDiscountIsCappedAtEligibleSubtotal() {
        UUID category = UUID.randomUUID();
        UUID product = UUID.randomUUID();
        UUID promotion = UUID.randomUUID();
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase();
        String code = "FIXEDCAP-" + suffix;
        jdbc.update("INSERT INTO categories(id,name,slug) VALUES(?,?,?)", category, "Promotion cap", "promotion-cap-" + suffix.toLowerCase());
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,category_id,status) VALUES(?,?,?,?,12.35,?,'ACTIVE')",
                product, "CAP-" + suffix, "Cap test product", "cap-product-" + suffix.toLowerCase(), category);
        jdbc.update("""
                INSERT INTO promotions(id,code,discount_type,discount_value,currency,minimum_subtotal,starts_at,ends_at,max_redemptions,max_per_customer)
                VALUES(?,?,'FIXED',99.99,'INR',0,CURRENT_TIMESTAMP - INTERVAL '1 minute',CURRENT_TIMESTAMP + INTERVAL '1 day',10,1)
                """, promotion, code);

        var quote = promotions.quote(code, List.of(new PromotionService.CartLine(product, new BigDecimal("12.35"))),
                null, "cap-test@example.test", "INR");

        assertThat(quote.applied()).isTrue();
        assertThat(quote.eligibleSubtotal()).isEqualByComparingTo("12.35");
        assertThat(quote.discountAmount()).isEqualByComparingTo("12.35");
        assertThat(quote.totalAfterDiscount()).isEqualByComparingTo("0.00");
    }
}
