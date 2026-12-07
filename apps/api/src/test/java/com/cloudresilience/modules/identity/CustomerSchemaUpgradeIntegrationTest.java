package com.cloudresilience.modules.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@Testcontainers(disabledWithoutDocker = true)
@EnabledIfSystemProperty(named = "runIntegrationTests", matches = "true")
class CustomerSchemaUpgradeIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17.7-alpine3.22");

    @Test
    void upgradesPopulatedV10WithoutChangingHistoricalPaymentOrShipping() {
        var database = new DriverManagerDataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
        var previous = Flyway.configure().dataSource(database).target("10").load();
        previous.migrate();
        assertThat(previous.info().current().getVersion().getVersion()).isEqualTo("10");
        var jdbc = new JdbcTemplate(database);
        jdbc.execute("""
            INSERT INTO users(id,email,password_hash,first_name,last_name)
            VALUES ('00000000-0000-0000-0000-000000000001','upgrade@example.test','unused-fixture','Test','Customer');
            INSERT INTO carts(id,user_id)
            VALUES ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001');
            INSERT INTO customer_orders(id,order_number,customer_id,cart_id,status,payment_status,subtotal,total_amount,currency,idempotency_key,request_hash)
            VALUES ('00000000-0000-0000-0000-000000000003','UPGRADE-1','00000000-0000-0000-0000-000000000001',
                '00000000-0000-0000-0000-000000000002','CONFIRMED','SUCCEEDED',37.19,37.19,'USD','migration-fixture',repeat('0',64));
            INSERT INTO payments(id,order_id,request_id,status,amount,currency)
            VALUES ('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000003',
                '00000000-0000-0000-0000-000000000005','SUCCEEDED',37.19,'USD');
            INSERT INTO order_shipping(order_id,recipient,line1,city,postal_code,country_code)
            VALUES ('00000000-0000-0000-0000-000000000003','Test Customer','Original address','Test City','12345','US');
            """);

        var latest = Flyway.configure().dataSource(database).load();
        latest.migrate();
        latest.validate();
        assertThat(latest.info().current().getVersion().getVersion()).isEqualTo("24");
        assertThat(latest.migrate().migrationsExecuted).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM product_collections", Integer.class)).isEqualTo(8);
        assertThat(jdbc.queryForMap("SELECT total_amount, currency FROM customer_orders WHERE order_number='UPGRADE-1'"))
            .containsEntry("total_amount", new BigDecimal("37.19")).containsEntry("currency", "USD");
        assertThat(jdbc.queryForMap("SELECT amount, currency FROM payments"))
            .containsEntry("amount", new BigDecimal("37.19")).containsEntry("currency", "USD");
        assertThat(jdbc.queryForObject("SELECT line1 FROM order_shipping", String.class)).isEqualTo("Original address");
        assertThat(jdbc.queryForMap("SELECT guest_key, user_id::text AS customer FROM carts"))
            .containsEntry("guest_key", null).containsEntry("customer", "00000000-0000-0000-0000-000000000001");
        assertThat(jdbc.queryForObject("SELECT credential_version FROM users WHERE email='upgrade@example.test'", String.class)).isNull();
        assertThatThrownBy(() -> jdbc.update("INSERT INTO carts(id) VALUES (gen_random_uuid())"))
            .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("ck_cart_exactly_one_owner");
        assertThatThrownBy(() -> jdbc.update("UPDATE order_shipping SET line1='Changed'"))
            .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("immutable");
    }
}
