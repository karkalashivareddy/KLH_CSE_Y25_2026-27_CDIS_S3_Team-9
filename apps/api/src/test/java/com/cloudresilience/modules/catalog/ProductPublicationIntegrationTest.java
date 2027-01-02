package com.cloudresilience.modules.catalog;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.identity.domain.RoleName;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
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
class ProductPublicationIntegrationTest {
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
    private UUID category;

    @BeforeEach
    void createCategory() {
        category = UUID.randomUUID();
        jdbc.update("INSERT INTO categories(id,name,slug) VALUES(?,?,?)", category, "Publication category", "publication-" + category);
    }

    @Test
    void draftPublishesArchivesAndReactivatesWithoutDeletingTheProduct() throws Exception {
        UUID product = createProduct("CR-PUBLISH-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        mvc.perform(get("/api/v1/products/{id}", product)).andExpect(status().isNotFound());
        setStatus(product, "ACTIVE").andExpect(jsonPath("$.status").value("ACTIVE"));
        mvc.perform(get("/api/v1/products/{id}", product)).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(product.toString()));
        setStatus(product, "ARCHIVED").andExpect(jsonPath("$.status").value("ARCHIVED"));
        mvc.perform(get("/api/v1/products/{id}", product)).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/admin/products").with(admin()).param("q", "CR-PUBLISH-").param("status", "ARCHIVED"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].status").value("ARCHIVED"));
        setStatus(product, "ACTIVE").andExpect(jsonPath("$.status").value("ACTIVE"));
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject("SELECT count(*) FROM products WHERE id=?", Integer.class, product)).isEqualTo(1);
    }

    @Test
    void skuCannotBeChangedDuringProductEditing() throws Exception {
        String sku = "CR-IMMUTABLE-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        UUID product = createProduct(sku);
        String validBody = json.writeValueAsString(Map.of("sku", sku, "name", "Edited item", "slug", "edited-item-" + product,
                "shortDescription", "Updated description", "description", "Updated detail", "price", new BigDecimal("18.50"),
                "categoryId", category, "imageUrl", "https://media.example.test/edited.webp"));
        mvc.perform(put("/api/v1/admin/products/{id}", product).with(admin()).with(csrf()).contentType("application/json").content(validBody))
                .andExpect(status().isOk()).andExpect(jsonPath("$.sku").value(sku)).andExpect(jsonPath("$.name").value("Edited item"));
        String body = json.writeValueAsString(Map.of("sku", sku + "-CHANGED", "name", "Edited item", "slug", "edited-item-" + product,
                "shortDescription", "", "description", "", "price", new BigDecimal("18.50"), "categoryId", category, "imageUrl", "https://media.example.test/edited.webp"));
        mvc.perform(put("/api/v1/admin/products/{id}", product).with(admin()).with(csrf()).contentType("application/json").content(body))
                .andExpect(status().isConflict());
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject("SELECT sku FROM products WHERE id=?", String.class, product)).isEqualTo(sku);
    }

    @Test
    void publishingRequiresActiveCategoryAndRejectsInvalidTransitions() throws Exception {
        UUID product = createProduct("CR-CATEGORY-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        jdbc.update("UPDATE categories SET active=false WHERE id=?", category);
        setStatus(product, "ACTIVE").andExpect(status().isConflict());
        setStatus(product, "REMOVED").andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/products/{id}", product)).andExpect(status().isNotFound());
    }

    @Test
    void onlyAdministratorsCanCreateOrChangeProductPublicationState() throws Exception {
        String body = json.writeValueAsString(Map.of("sku", "CR-FORBIDDEN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(),
                "name", "Forbidden", "slug", "forbidden-" + UUID.randomUUID(), "shortDescription", "", "description", "",
                "price", new BigDecimal("18.50"), "categoryId", category, "imageUrl", "https://media.example.test/publish.webp"));
        mvc.perform(post("/api/v1/admin/products").with(customer()).with(csrf()).contentType("application/json").content(body))
                .andExpect(status().isForbidden());
    }

    private UUID createProduct(String sku) throws Exception {
        String body = json.writeValueAsString(Map.of("sku", sku, "name", "Publication fixture", "slug", "publication-" + UUID.randomUUID(),
                "shortDescription", "", "description", "", "price", new BigDecimal("18.50"), "categoryId", category, "imageUrl", "https://media.example.test/publish.webp"));
        String response = mvc.perform(post("/api/v1/admin/products").with(admin()).with(csrf()).contentType("application/json").content(body))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("DRAFT"))
                .andReturn().getResponse().getContentAsString();
        return UUID.fromString(json.readTree(response).get("id").asText());
    }

    private org.springframework.test.web.servlet.ResultActions setStatus(UUID id, String status) throws Exception {
        return mvc.perform(patch("/api/v1/admin/products/{id}/status", id).with(admin()).with(csrf()).contentType("application/json")
                .content(json.writeValueAsString(Map.of("status", status))));
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor admin() { return user("admin", RoleName.ADMIN); }
    private org.springframework.test.web.servlet.request.RequestPostProcessor customer() { return user("customer", RoleName.CUSTOMER); }
    private org.springframework.test.web.servlet.request.RequestPostProcessor user(String name, RoleName role) {
        var principal = new UserPrincipal(UUID.randomUUID(), name + "@example.test", null, "Test", name, true, false, List.of(role));
        var token = UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
        return SecurityMockMvcRequestPostProcessors.authentication(token);
    }
}
