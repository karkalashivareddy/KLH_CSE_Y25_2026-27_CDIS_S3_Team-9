package com.cloudresilience.modules.support;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.identity.domain.RoleName;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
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
class SupportTicketIntegrationTest {
    @Container static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17.7-alpine3.22");
    @Container static final GenericContainer<?> REDIS = new GenericContainer<>("redis:8.4.0-alpine3.22").withExposedPorts(6379);

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry p) {
        p.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        p.add("spring.datasource.username", POSTGRES::getUsername);
        p.add("spring.datasource.password", POSTGRES::getPassword);
        p.add("spring.session.store-type", () -> "redis");
        p.add("spring.data.redis.host", REDIS::getHost);
        p.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    private UUID customerId;
    private UUID otherCustomerId;
    private UUID adminId;

    @BeforeEach
    void customers() {
        customerId = createUser("customer");
        otherCustomerId = createUser("other");
        adminId = createUser("admin");
    }

    @Test
    void createListDetailEnforcesAuthenticationAndCustomerOwnership() throws Exception {
        String path = "/api/v1/account/support/tickets";
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(post(path).with(authentication(customer(customerId))).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"subject":"Order delivery","category":"Orders","message":"Please help with my delivery."}
                        """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.subject").value("Order delivery"))
                .andExpect(jsonPath("$.category").value("Orders"))
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andExpect(jsonPath("$.updatedAt").isNotEmpty());

        UUID ticketId = jdbc.queryForObject("SELECT id FROM customer_support_tickets WHERE customer_id=?", UUID.class, customerId);
        mvc.perform(get(path + "?page=0&size=10").with(authentication(customer(customerId))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(ticketId.toString()));
        mvc.perform(get(path + "/{id}", ticketId).with(authentication(customer(customerId))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(ticketId.toString()));
        mvc.perform(get(path + "/{id}", ticketId).with(authentication(customer(otherCustomerId))))
                .andExpect(status().isNotFound());
        mvc.perform(get(path + "/{id}", UUID.randomUUID()).with(authentication(customer(customerId))))
                .andExpect(status().isNotFound());
        mvc.perform(post(path).with(authentication(customer(customerId))).contentType(MediaType.APPLICATION_JSON)
                .content("{}")).andExpect(status().isForbidden());
        mvc.perform(post(path).with(authentication(customer(customerId))).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"subject\":\" \",\"category\":\"Orders\",\"message\":\"Please help with my delivery.\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void adminQueueFiltersAndTransitionsButCustomersCannotAccessIt() throws Exception {
        String customerPath = "/api/v1/account/support/tickets";
        mvc.perform(post(customerPath).with(authentication(customer(customerId))).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"subject":"Address update","category":"Account","message":"I need help updating my saved address."}
                        """))
                .andExpect(status().isCreated());
        UUID ticketId = jdbc.queryForObject("SELECT id FROM customer_support_tickets WHERE customer_id=?", UUID.class, customerId);

        mvc.perform(get("/api/v1/admin/support/tickets").with(authentication(customer(customerId))))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/admin/support/tickets").with(authentication(admin(adminId))).param("status", "OPEN"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].message").value("I need help updating my saved address."));
        mvc.perform(patch("/api/v1/admin/support/tickets/{id}/status", ticketId).with(authentication(admin(adminId))).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"IN_PROGRESS\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("IN_PROGRESS"));
        mvc.perform(get("/api/v1/admin/support/tickets").with(authentication(admin(adminId))).param("status", "OPEN"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(patch("/api/v1/admin/support/tickets/{id}/status", ticketId).with(authentication(admin(adminId))).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"RESOLVED\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("RESOLVED"));
        mvc.perform(patch("/api/v1/admin/support/tickets/{id}/status", ticketId).with(authentication(admin(adminId))).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"IN_PROGRESS\"}"))
                .andExpect(status().isConflict());
        mvc.perform(patch("/api/v1/admin/support/tickets/{id}/status", ticketId).with(authentication(customer(customerId))).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"RESOLVED\"}"))
                .andExpect(status().isForbidden());
    }

    private UUID createUser(String prefix) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name) VALUES(?,?,?, ?,?)",
                id, prefix + "-" + id + "@example.test", "test-hash", "Test", prefix);
        return id;
    }

    private UsernamePasswordAuthenticationToken customer(UUID id) { return principal(id, RoleName.CUSTOMER); }
    private UsernamePasswordAuthenticationToken admin(UUID id) { return principal(id, RoleName.ADMIN); }

    private UsernamePasswordAuthenticationToken principal(UUID id, RoleName role) {
        var p = new UserPrincipal(id, role.name().toLowerCase() + "-" + id + "@example.test", null,
                "Test", "User", true, false, List.of(role));
        return UsernamePasswordAuthenticationToken.authenticated(p, null, p.getAuthorities());
    }
}
