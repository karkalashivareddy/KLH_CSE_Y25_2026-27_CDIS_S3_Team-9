package com.cloudresilience.modules.catalog;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.identity.domain.RoleName;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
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
class CategoryHierarchyIntegrationTest {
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
    private final ObjectMapper json = new ObjectMapper();
    private UUID root;

    @BeforeEach
    void createRoot() {
        root = UUID.randomUUID();
        jdbc.update("INSERT INTO categories(id,name,slug) VALUES(?,?,?)", root, "Hierarchy root", "root-" + root);
    }

    @Test
    void administratorCreatesAndMovesChildWithoutChangingProductAssociations() throws Exception {
        UUID child = create("Child", "child-" + UUID.randomUUID(), root);
        UUID product = UUID.randomUUID();
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,category_id,status) VALUES(?,?,?,?,'12.00',?,'ACTIVE')",
                product, "CR-HIER-" + product.toString().substring(0, 8).toUpperCase(), "Child product", "child-product-" + product, child);
        UUID secondRoot = create("Second root", "second-root-" + UUID.randomUUID(), null);
        mvc.perform(put("/api/v1/admin/categories/{id}", child).with(admin()).with(csrf())
                        .contentType("application/json").content(category("Renamed child", "child-moved-" + child, true, secondRoot)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.parent_category_id").value(secondRoot.toString()));

        mvc.perform(get("/api/v1/products").param("categoryId", secondRoot.toString()).param("q", "Child product"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(product.toString()));
        mvc.perform(get("/api/v1/categories")).andExpect(status().isOk());
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject("SELECT category_id FROM products WHERE id=?", UUID.class, product)).isEqualTo(child);
    }

    @Test
    void rejectsMissingSelfAndDescendantParentsAndPreservesExistingHierarchy() throws Exception {
        UUID child = create("Child", "child-" + UUID.randomUUID(), root);
        UUID grandchild = create("Grandchild", "grandchild-" + UUID.randomUUID(), child);

        mvc.perform(get("/api/v1/categories/roots")).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '" + root + "')]").isNotEmpty());
        mvc.perform(get("/api/v1/categories/{id}/children", root)).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '" + child + "')].parent_category_id").value(root.toString()));
        mvc.perform(get("/api/v1/categories/tree")).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '" + root + "')].children[0].id").value(child.toString()));

        mvc.perform(put("/api/v1/admin/categories/{id}", root).with(admin()).with(csrf())
                        .contentType("application/json").content(category("Root", "root-self-" + root, null, root)))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/v1/admin/categories/{id}", root).with(admin()).with(csrf())
                        .contentType("application/json").content(category("Root", "root-cycle-" + root, null, grandchild)))
                .andExpect(status().isConflict());
        UUID missing = UUID.randomUUID();
        mvc.perform(put("/api/v1/admin/categories/{id}", child).with(admin()).with(csrf())
                        .contentType("application/json").content(category("Child", "child-missing-" + child, null, missing)))
                .andExpect(status().isBadRequest());
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject("SELECT parent_category_id FROM categories WHERE id=?", UUID.class, child)).isEqualTo(root);
    }

    @Test
    void preventsDisablingParentWithActiveChildrenAndKeepsPublicVisibilityConsistent() throws Exception {
        UUID child = create("Active child", "active-child-" + UUID.randomUUID(), root);
        mvc.perform(put("/api/v1/admin/categories/{id}", root).with(admin()).with(csrf())
                        .contentType("application/json").content(category("Hierarchy root", "inactive-root-" + root, false, null)))
                .andExpect(status().isConflict());
        mvc.perform(get("/api/v1/categories")).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '%s')].parent_category_id", child.toString()).exists());
    }

    @Test
    void categoryManagementRemainsAdministratorOnly() throws Exception {
        mvc.perform(post("/api/v1/admin/categories").with(customer()).with(csrf()).contentType("application/json")
                        .content(category("Forbidden", "forbidden-" + UUID.randomUUID(), true, root)))
                .andExpect(status().isForbidden());
    }

    private UUID create(String name, String slug, UUID parent) throws Exception {
        var result = mvc.perform(post("/api/v1/admin/categories").with(admin()).with(csrf()).contentType("application/json")
                        .content(category(name, slug, true, parent))).andExpect(status().isCreated());
        if (parent != null) result.andExpect(jsonPath("$.parent_category_id").value(parent.toString()));
        else result.andExpect(jsonPath("$.parent_category_id").doesNotExist());
        String response = result.andReturn().getResponse().getContentAsString();
        return UUID.fromString(json.readTree(response).get("id").asText());
    }

    private String category(String name, String slug, Boolean active, UUID parent) throws Exception {
        var body = new java.util.LinkedHashMap<String, Object>();
        body.put("name", name); body.put("slug", slug); body.put("description", ""); body.put("active", active == null || active);
        body.put("parentCategoryId", parent);
        return json.writeValueAsString(body);
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor admin() { return user("admin", RoleName.ADMIN); }
    private org.springframework.test.web.servlet.request.RequestPostProcessor customer() { return user("customer", RoleName.CUSTOMER); }
    private org.springframework.test.web.servlet.request.RequestPostProcessor user(String name, RoleName role) {
        var principal = new UserPrincipal(UUID.randomUUID(), name + "@example.test", null, "Test", name, true, false, List.of(role));
        var token = UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
        return SecurityMockMvcRequestPostProcessors.authentication(token);
    }
}
