package com.cloudresilience.modules.identity;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import java.math.BigDecimal;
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
import org.springframework.transaction.annotation.Transactional;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(properties = {"app.messaging.enabled=false", "app.outbox.publisher.enabled=false"})
@AutoConfigureMockMvc
@Testcontainers(disabledWithoutDocker = true)
@EnabledIfSystemProperty(named = "runIntegrationTests", matches = "true")
@Transactional
class AdminCustomerIntegrationTest {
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
    private UUID activeCustomer;
    private UUID disabledCustomer;
    private UUID lockedCustomer;

    @BeforeEach
    void seedIsolatedCustomersAndOrders() {
        activeCustomer = customer("ada@example.test", "Ada", "Lovelace", true, false);
        disabledCustomer = customer("bea@example.test", "Bea", "Byron", false, false);
        lockedCustomer = customer("cy@example.test", "Cy", "Clarke", true, true);
        UUID administrator = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name) VALUES(?,?,?,?,?)",
                administrator, "admin-fixture@example.test", "not-a-real-secret-hash", "Test", "Administrator");
        jdbc.update("INSERT INTO user_roles(user_id,role_id) VALUES(?,?)", administrator, UUID.fromString("edfd28a5-e9d3-44c3-a914-ebcab8262eaf"));
        order(activeCustomer, "CR-ADMIN-CUSTOMER-01", "2026-12-20T12:00:00Z");
        order(activeCustomer, "CR-ADMIN-CUSTOMER-02", "2026-12-21T12:00:00Z");
        order(disabledCustomer, "CR-ADMIN-CUSTOMER-03", "2026-12-22T12:00:00Z");
    }

    @Test
    void administratorGetsBoundedStablePagesWithAccurateOrderAggregatesAndNoCredentials() throws Exception {
        mvc.perform(get("/api/v1/admin/customers?page=0&size=1&sort=email&direction=asc").with(admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.totalPages").value(3))
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].email").value("ada@example.test"))
                .andExpect(jsonPath("$.content[0].orderCount").value(2))
                .andExpect(jsonPath("$.content[0].lastOrderAt").isNotEmpty())
                .andExpect(jsonPath("$.content[0].passwordHash").doesNotExist())
                .andExpect(jsonPath("$.content[0].sessionId").doesNotExist())
                .andExpect(jsonPath("$.content[0].credentialVersion").doesNotExist());
        mvc.perform(get("/api/v1/admin/customers?page=1&size=1&sort=email&direction=asc").with(admin()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].email").value("bea@example.test"));
    }

    @Test
    void searchMatchesCustomerIdentityAndStatusFiltersUsePersistedAccountFields() throws Exception {
        mvc.perform(get("/api/v1/admin/customers?q=ADA&status=ENABLED").with(admin()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].email").value("ada@example.test"));
        mvc.perform(get("/api/v1/admin/customers?status=ENABLED").with(admin()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(activeCustomer.toString()));
        mvc.perform(get("/api/v1/admin/customers?status=DISABLED").with(admin()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(disabledCustomer.toString()));
        mvc.perform(get("/api/v1/admin/customers?status=LOCKED").with(admin()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(lockedCustomer.toString()));
    }

    @Test
    void latestOrderSortingUsesRequestedDirectionAndPlacesCustomersWithoutOrdersLast() throws Exception {
        mvc.perform(get("/api/v1/admin/customers?sort=lastOrderAt&direction=desc").with(admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].email").value("bea@example.test"))
                .andExpect(jsonPath("$.content[1].email").value("ada@example.test"))
                .andExpect(jsonPath("$.content[2].email").value("cy@example.test"));
    }

    @Test
    void customerDetailReturnsOnlyRelevantOrderSummariesAndMissingCustomersAreNotFound() throws Exception {
        mvc.perform(get("/api/v1/admin/customers/{id}", activeCustomer).with(admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.customer.orderCount").value(2))
                .andExpect(jsonPath("$.recentOrders.length()").value(2))
                .andExpect(jsonPath("$.recentOrders[0].orderNumber").value("CR-ADMIN-CUSTOMER-02"))
                .andExpect(jsonPath("$.recentOrders[0].shippingAddress").doesNotExist())
                .andExpect(jsonPath("$.customer.passwordHash").doesNotExist());
        mvc.perform(get("/api/v1/admin/customers/{id}", UUID.randomUUID()).with(admin()))
                .andExpect(status().isNotFound());
    }

    @Test
    void customerAndAnonymousCannotUseAdministrativeCustomerEndpoints() throws Exception {
        mvc.perform(get("/api/v1/admin/customers").with(customer()))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/admin/customers/{id}", activeCustomer).with(customer()))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/admin/customers")).andExpect(status().isUnauthorized());
    }

    @Test
    void invalidPaginationStatusAndSortAreRejected() throws Exception {
        mvc.perform(get("/api/v1/admin/customers?size=101").with(admin())).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/admin/customers?status=UNKNOWN").with(admin())).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/admin/customers?sort=passwordHash").with(admin())).andExpect(status().isBadRequest());
    }

    private UUID customer(String email, String first, String last, boolean enabled, boolean locked) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name,enabled,account_locked) VALUES(?,?,?,?,?,?,?)",
                id, email, "synthetic-test-hash", first, last, enabled, locked);
        jdbc.update("INSERT INTO user_roles(user_id,role_id) VALUES(?,?)", id, UUID.fromString("06112b0e-9177-4f62-a58c-4ec70edb6031"));
        return id;
    }

    private void order(UUID customerId, String number, String createdAt) {
        jdbc.update("""
                INSERT INTO customer_orders(id,order_number,customer_id,status,payment_status,subtotal,total_amount,currency,idempotency_key,request_hash,created_at)
                VALUES(?,?,?,'CONFIRMED','SUCCEEDED',25.00,25.00,'USD',?,repeat('a',64),?::timestamptz)
                """, UUID.randomUUID(), number, customerId, "key-" + number, createdAt);
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor admin() { return user("admin", "ADMIN"); }
    private org.springframework.test.web.servlet.request.RequestPostProcessor customer() { return user("customer", "CUSTOMER"); }

    private org.springframework.test.web.servlet.request.RequestPostProcessor user(String email, String role) {
        var principal = new UserPrincipal(UUID.randomUUID(), email + "@example.test", null, "Test", "User", true, false,
                List.of(com.cloudresilience.modules.identity.domain.RoleName.valueOf(role)));
        var authentication = UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
        return SecurityMockMvcRequestPostProcessors.authentication(authentication);
    }
}
