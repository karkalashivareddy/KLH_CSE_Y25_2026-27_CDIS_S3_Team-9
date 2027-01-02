package com.cloudresilience.modules.orders;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import com.cloudresilience.modules.orders.application.FulfillmentService;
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
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest(properties = {"app.messaging.enabled=false", "app.outbox.publisher.enabled=false"})
@Testcontainers(disabledWithoutDocker = true)
@EnabledIfSystemProperty(named = "runIntegrationTests", matches = "true")
class FulfillmentIdempotencyIntegrationTest {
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
    @Autowired FulfillmentService fulfillment;

    @Test
    void repeatedAllocationStartReturnsSameShipmentWithoutDuplicateEventsOrStockEffects() {
        UUID customer = insertUser("fulfillment-customer");
        UUID admin = insertUser("fulfillment-admin");
        UUID category = UUID.randomUUID();
        UUID product = UUID.randomUUID();
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        jdbc.update("INSERT INTO categories(id,name,slug) VALUES(?,?,?)", category, "Fulfillment test", "fulfillment-" + suffix);
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,category_id,status) VALUES(?,?,?,?,10.00,?,'ACTIVE')",
                product, "FULFILL-" + suffix.toUpperCase(), "Fulfillment product", "fulfillment-product-" + suffix, category);
        jdbc.update("INSERT INTO inventory(id,product_id,quantity_on_hand,quantity_reserved) VALUES(?,?,5,2)", UUID.randomUUID(), product);

        UUID order = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO customer_orders(id,order_number,customer_id,status,payment_status,subtotal,discount_amount,
                    tax_amount,shipping_amount,total_amount,currency,idempotency_key,request_hash)
                VALUES(?,?,?,'PROCESSING','SUCCEEDED',20.00,0,0,0,20.00,'USD',?,?)
                """, order, "CR-FULFILL-" + suffix.toUpperCase(), customer, "fulfillment-" + suffix,
                "c".repeat(64));

        var first = fulfillment.start(admin, order);
        var replay = fulfillment.start(admin, order);

        assertThat(replay.id()).isEqualTo(first.id());
        assertThat(replay.trackingNumber()).isEqualTo(first.trackingNumber());
        assertThat(replay.state()).isEqualTo("ALLOCATED");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM order_fulfillments WHERE order_id=?", Integer.class, order)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM order_fulfillment_events WHERE fulfillment_id=? AND state='ALLOCATED'",
                Integer.class, first.id())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM admin_audit_activity WHERE resource_type='ORDER' AND resource_id=? AND action='FULFILLMENT_STARTED'",
                Integer.class, order.toString())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT status FROM customer_orders WHERE id=?", String.class, order)).isEqualTo("PROCESSING");
        assertThat(jdbc.queryForObject("SELECT quantity_on_hand FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(5L);
        assertThat(jdbc.queryForObject("SELECT quantity_reserved FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(2L);
    }

    @Test
    void fulfillmentTrackingIsVisibleOnlyToTheOwningCustomer() {
        UUID owner = insertUser("tracking-owner");
        UUID otherCustomer = insertUser("tracking-other");
        UUID admin = insertUser("tracking-admin");
        UUID order = UUID.randomUUID();
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        jdbc.update("""
                INSERT INTO customer_orders(id,order_number,customer_id,status,payment_status,subtotal,discount_amount,
                    tax_amount,shipping_amount,total_amount,currency,idempotency_key,request_hash)
                VALUES(?,?,?,'PROCESSING','SUCCEEDED',20.00,0,0,0,20.00,'USD',?,?)
                """, order, "CR-TRACKING-" + suffix.toUpperCase(), owner, "tracking-" + suffix,
                "e".repeat(64));
        var shipment = fulfillment.start(admin, order);

        assertThat(fulfillment.forCustomer(owner, order).id()).isEqualTo(shipment.id());
        var denied = catchThrowableOfType(() -> fulfillment.forCustomer(otherCustomer, order), ResponseStatusException.class);
        assertThat(denied.getStatusCode().value()).isEqualTo(404);
    }

    private UUID insertUser(String prefix) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name) VALUES(?,?,?,'Fulfillment','Test')",
                id, prefix + "-" + id + "@example.test", "synthetic-test-hash");
        return id;
    }
}
