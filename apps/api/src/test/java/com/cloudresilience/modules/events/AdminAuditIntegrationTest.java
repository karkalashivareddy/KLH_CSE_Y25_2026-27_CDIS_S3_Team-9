package com.cloudresilience.modules.events;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudresilience.modules.events.application.AdminAuditService;
import com.cloudresilience.modules.identity.application.UserPrincipal;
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
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(properties = {"app.messaging.enabled=false", "app.outbox.publisher.enabled=false"})
@AutoConfigureMockMvc
@Testcontainers(disabledWithoutDocker = true)
@EnabledIfSystemProperty(named = "runIntegrationTests", matches = "true")
class AdminAuditIntegrationTest {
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
    @Autowired AdminAuditService audit;
    private UUID actorId;

    @BeforeEach
    void createSyntheticAdministrator() {
        actorId = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name) VALUES(?,?,?,?,?)",
                actorId, "audit-admin-" + actorId + "@example.test", "synthetic-test-hash", "Audit", "Administrator");
        jdbc.update("INSERT INTO user_roles(user_id,role_id) VALUES(?,?)",
                actorId, UUID.fromString("edfd28a5-e9d3-44c3-a914-ebcab8262eaf"));
    }

    @Test
    void recordsPrivilegedChangesWithActorAndSupportsBoundedSearchAndPagination() throws Exception {
        audit.record(actorId, "PRODUCT_UPDATED", "PRODUCT", "product-123", "Updated product price and title");
        audit.record(actorId, "PROMOTION_CREATED", "PROMOTION", "promo-01", "Created offer with bounded eligibility");

        mvc.perform(get("/api/v1/admin/audit-activity?page=0&limit=1").with(admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.content.length()").value(1));
        mvc.perform(get("/api/v1/admin/audit-activity?page=1&limit=1").with(admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1));
        mvc.perform(get("/api/v1/admin/audit-activity?action=product_updated&resourceType=product").with(admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].actorUserId").value(actorId.toString()))
                .andExpect(jsonPath("$.content[0].action").value("PRODUCT_UPDATED"))
                .andExpect(jsonPath("$.content[0].resourceType").value("PRODUCT"))
                .andExpect(jsonPath("$.content[0].resourceId").value("product-123"))
                .andExpect(jsonPath("$.content[0].summary").value("Updated product price and title"))
                .andExpect(jsonPath("$.content[0].occurredAt").isNotEmpty())
                .andExpect(jsonPath("$.content[0].passwordHash").doesNotExist())
                .andExpect(jsonPath("$.content[0].resetToken").doesNotExist());
        mvc.perform(get("/api/v1/admin/audit-activity?resourceType=promotion").with(admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].resourceId").value("promo-01"));

        var persisted = jdbc.queryForMap("SELECT actor_user_id,action,resource_type,resource_id,summary FROM admin_audit_activity WHERE resource_id='product-123'");
        assertThat(persisted.get("actor_user_id")).isEqualTo(actorId);
        assertThat(persisted.get("action")).isEqualTo("PRODUCT_UPDATED");
        assertThat(persisted.get("summary").toString()).doesNotContain("synthetic-test-hash", "password", "token");
    }

    @Test
    void auditFeedIsAdministratorOnlyAndRejectsInvalidFiltersAndBounds() throws Exception {
        mvc.perform(get("/api/v1/admin/audit-activity")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/admin/audit-activity").with(customer())).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/admin/audit-activity?action=bad-value").with(admin())).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/admin/audit-activity?limit=101").with(admin())).andExpect(status().isBadRequest());
    }

    @Test
    void rejectsAuditEntriesWithoutActorOrWithUnboundedSummary() {
        assertThat(org.assertj.core.api.Assertions.catchThrowable(() -> audit.record(null, "PRODUCT_UPDATED", "PRODUCT", "p-1", "Updated product")))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(org.assertj.core.api.Assertions.catchThrowable(() -> audit.record(actorId, "PRODUCT_UPDATED", "PRODUCT", "p-1", "x".repeat(181))))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(org.assertj.core.api.Assertions.catchThrowable(() -> audit.record(actorId, "PRODUCT_UPDATED", "PRODUCT", null, "Updated product")))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM admin_audit_activity WHERE resource_id='p-1'", Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM admin_audit_activity WHERE resource_id=''", Integer.class)).isZero();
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
