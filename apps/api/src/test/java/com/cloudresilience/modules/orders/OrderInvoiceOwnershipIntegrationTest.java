package com.cloudresilience.modules.orders;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.identity.domain.RoleName;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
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
class OrderInvoiceOwnershipIntegrationTest {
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

    @Test
    void customerCanReadOwnInvoiceSourceButAnotherCustomerCannotReadOrderOrPayment() throws Exception {
        UUID owner = insertUser("invoice-owner");
        UUID other = insertUser("invoice-other");
        UUID category = UUID.randomUUID();
        UUID product = UUID.randomUUID();
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        jdbc.update("INSERT INTO categories(id,name,slug) VALUES(?,?,?)", category, "Invoice test", "invoice-" + suffix);
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,category_id,status) VALUES(?,?,?,?,10.00,?,'ACTIVE')",
                product, "INVOICE-" + suffix.toUpperCase(), "Invoice item", "invoice-item-" + suffix, category);

        UUID order = UUID.randomUUID();
        String orderNumber = "CR-INVOICE-" + suffix.toUpperCase();
        jdbc.update("""
                INSERT INTO customer_orders(id,order_number,customer_id,status,payment_status,subtotal,discount_amount,
                    tax_amount,shipping_amount,total_amount,currency,idempotency_key,request_hash)
                VALUES(?,?,?,'CONFIRMED','SUCCEEDED',10.00,0,0,0,10.00,'USD',?,?)
                """, order, orderNumber, owner, "invoice-" + suffix, "f".repeat(64));
        jdbc.update("""
                INSERT INTO order_items(id,order_id,product_id,sku_snapshot,product_name_snapshot,unit_price,quantity,line_total)
                VALUES(?,?,?,?,?,10.00,1,10.00)
                """, UUID.randomUUID(), order, product, "INVOICE-" + suffix.toUpperCase(), "Invoice item snapshot");
        jdbc.update("INSERT INTO payments(id,order_id,request_id,status,amount,currency) VALUES(?,?,?,'SUCCEEDED',10.00,'USD')",
                UUID.randomUUID(), order, UUID.randomUUID());

        mvc.perform(get("/api/v1/orders/{orderId}", order).with(authentication(token(owner))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.orderNumber").value(orderNumber))
                .andExpect(jsonPath("$.items[0].productName").value("Invoice item snapshot"));
        mvc.perform(get("/api/v1/orders/{orderId}/payment", order).with(authentication(token(owner))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.amount").value(10.00));

        mvc.perform(get("/api/v1/orders/{orderId}", order).with(authentication(token(other))))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/orders/{orderId}/payment", order).with(authentication(token(other))))
                .andExpect(status().isNotFound());
    }

    private UUID insertUser(String prefix) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name) VALUES(?,?,?,'Invoice','Test')",
                id, prefix + "-" + id + "@example.test", "synthetic-test-hash");
        return id;
    }

    private UsernamePasswordAuthenticationToken token(UUID id) {
        var principal = new UserPrincipal(id, "invoice-test@example.test", null, "Invoice", "Test", true, false,
                List.of(RoleName.CUSTOMER));
        return UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
    }
}
