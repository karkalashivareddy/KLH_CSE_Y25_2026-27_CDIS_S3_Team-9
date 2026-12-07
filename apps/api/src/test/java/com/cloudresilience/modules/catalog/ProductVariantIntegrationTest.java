package com.cloudresilience.modules.catalog;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.assertj.core.api.Assertions.assertThat;

import com.cloudresilience.modules.identity.application.UserPrincipal;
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
class ProductVariantIntegrationTest {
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
    ObjectMapper objectMapper = new ObjectMapper();
    private UUID category;

    @BeforeEach
    void category() {
        category = UUID.randomUUID();
        jdbc.update("INSERT INTO categories(id,name,slug) VALUES(?,?,?)", category, "Variant category", category.toString());
    }

    @Test
    void explicitVariantGroupResolvesCanonicalSkuPriceAndInventoryForEveryMember() throws Exception {
        Product root = product(category, "CR-TEST-ROOT", "Test jacket", 1299, 9);
        Product child = product(category, "CR-TEST-CHILD", "Test jacket", 1399, 4);
        String body = objectMapper.writeValueAsString(Map.of("members", List.of(
                Map.of("productId", root.id(), "options", Map.of("color", "Forest")),
                Map.of("productId", child.id(), "options", Map.of("color", "Oat")))));

        var configured = mvc.perform(put("/api/v1/admin/products/{id}/variants", root.id()).contentType("application/json")
                        .content(body).with(admin()).with(csrf()))
                .andExpect(status().isOk())
                .andReturn();
        var group = objectMapper.readTree(configured.getResponse().getContentAsString());
        assertThat(group.path("configured").asBoolean()).isTrue();
        assertThat(group.path("groupProductId").asText()).isEqualTo(root.id().toString());
        assertThat(group.path("variants")).hasSize(2);
        var rootVariant = variant(group, root.id());
        assertThat(rootVariant.path("sku").asText()).isEqualTo(root.sku());
        var selectedVariant = variant(group, child.id());
        assertThat(selectedVariant.path("price").decimalValue()).isEqualByComparingTo("1399.00");
        assertThat(selectedVariant.path("availableQuantity").asLong()).isEqualTo(4);
        assertThat(selectedVariant.path("options").path("color").asText()).isEqualTo("Oat");

        var selected = mvc.perform(get("/api/v1/products/{id}/variants", child.id())).andExpect(status().isOk()).andReturn();
        var selectedGroup = objectMapper.readTree(selected.getResponse().getContentAsString());
        assertThat(selectedGroup.path("groupProductId").asText()).isEqualTo(root.id().toString());
        assertThat(variant(selectedGroup, child.id()).path("sku").asText()).isEqualTo(child.sku());

        assertProductUnchanged(root);
        assertProductUnchanged(child);
    }

    @Test
    void rejectsUnverifiedGroupsDuplicateChoicesAndCrossCategoryMembers() throws Exception {
        Product root = product(category, "CR-TEST-ROOT-2", "Test folio", 50, 2);
        Product child = product(category, "CR-TEST-CHILD-2", "Test folio", 55, 3);
        Product otherCategoryProduct = product(otherCategory(), "CR-TEST-OTHER", "Other category", 60, 5);

        mvc.perform(put("/api/v1/admin/products/{id}/variants", root.id()).contentType("application/json")
                        .content(request(root, Map.of("color", "Forest"))).with(admin()).with(csrf()))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/v1/admin/products/{id}/variants", root.id()).contentType("application/json")
                        .content(objectMapper.writeValueAsString(Map.of("members", List.of(
                                Map.of("productId", root.id(), "options", Map.of("color", "Forest")),
                                Map.of("productId", child.id(), "options", Map.of("color", "Forest")))))).with(admin()).with(csrf()))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/v1/admin/products/{id}/variants", root.id()).contentType("application/json")
                        .content(objectMapper.writeValueAsString(Map.of("members", List.of(
                                Map.of("productId", root.id(), "options", Map.of("color", "Forest")),
                                Map.of("productId", otherCategoryProduct.id(), "options", Map.of("color", "Oat")))))).with(admin()).with(csrf()))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/v1/admin/products/{id}/variants", root.id()).contentType("application/json")
                        .content(objectMapper.writeValueAsString(Map.of("members", List.of(
                                Map.of("productId", root.id(), "options", Map.of("bad key", "Forest")),
                                Map.of("productId", child.id(), "options", Map.of("color", "Oat")))))).with(admin()).with(csrf()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void requiresAdministratorAndRemovalOnlyDeletesTheAssociation() throws Exception {
        Product root = product(category, "CR-TEST-ROOT-3", "Test lamp", 70, 7);
        Product child = product(category, "CR-TEST-CHILD-3", "Test lamp", 80, 8);
        mvc.perform(put("/api/v1/admin/products/{id}/variants", root.id()).contentType("application/json")
                        .content(objectMapper.writeValueAsString(Map.of("members", List.of(
                                Map.of("productId", root.id(), "options", Map.of("finish", "Brass")),
                                Map.of("productId", child.id(), "options", Map.of("finish", "Black")))))).with(admin()).with(csrf()))
                .andExpect(status().isOk());
        mvc.perform(delete("/api/v1/admin/products/{id}/variants", root.id()).with(admin()).with(csrf()))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/products/{id}/variants", root.id()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.configured").value(false))
                .andExpect(jsonPath("$.variants.length()").value(1));
        assertProductUnchanged(root);
        assertProductUnchanged(child);
    }

    @Test
    void customerCannotConfigureVariantGroups() throws Exception {
        Product root = product(category, "CR-TEST-ROOT-4", "Test cup", 20, 3);
        Product child = product(category, "CR-TEST-CHILD-4", "Test cup", 25, 4);
        mvc.perform(put("/api/v1/admin/products/{id}/variants", root.id()).contentType("application/json")
                        .content(objectMapper.writeValueAsString(Map.of("members", List.of(
                                Map.of("productId", root.id(), "options", Map.of("finish", "Cream")),
                                Map.of("productId", child.id(), "options", Map.of("finish", "Moss")))))).with(customer()).with(csrf()))
                .andExpect(status().isForbidden());
    }

    private com.fasterxml.jackson.databind.JsonNode variant(com.fasterxml.jackson.databind.JsonNode group, UUID id) {
        for (var candidate : group.path("variants"))
            if (candidate.path("id").asText().equals(id.toString())) return candidate;
        throw new AssertionError("Variant product " + id + " was not returned by the API");
    }

    private String request(Product root, Map<String, String> options) throws Exception {
        return objectMapper.writeValueAsString(Map.of("members", List.of(Map.of("productId", root.id(), "options", options))));
    }

    private UUID otherCategory() {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO categories(id,name,slug) VALUES(?,?,?)", id, "Other category", id.toString());
        return id;
    }

    private Product product(UUID categoryId, String sku, String name, int price, int stock) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,currency,category_id,status) VALUES(?,?,?,?,?,'INR',?,'ACTIVE')",
                id, sku, name, UUID.randomUUID().toString(), BigDecimal.valueOf(price), categoryId);
        jdbc.update("INSERT INTO inventory(id,product_id,quantity_on_hand,quantity_reserved,version) VALUES(?,?,?,0,1)",
                UUID.randomUUID(), id, stock);
        return new Product(id, sku, price, stock);
    }

    private void assertProductUnchanged(Product product) {
        var row = jdbc.queryForMap("""
                SELECT p.sku,p.price,p.currency,i.quantity_on_hand,i.quantity_reserved
                FROM products p JOIN inventory i ON i.product_id=p.id WHERE p.id=?
                """, product.id());
        org.assertj.core.api.Assertions.assertThat(row.get("sku")).isEqualTo(product.sku());
        assertThat((BigDecimal) row.get("price")).isEqualByComparingTo(BigDecimal.valueOf(product.price()));
        org.assertj.core.api.Assertions.assertThat(row.get("quantity_on_hand")).isEqualTo((long) product.stock());
        org.assertj.core.api.Assertions.assertThat(row.get("quantity_reserved")).isEqualTo(0L);
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor admin() {
        return authenticated("admin@example.test", "ADMIN");
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor customer() {
        return authenticated("customer@example.test", "CUSTOMER");
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor authenticated(String email, String role) {
        var principal = new UserPrincipal(UUID.randomUUID(), email, null, "Test", "User", true, false,
                List.of(com.cloudresilience.modules.identity.domain.RoleName.valueOf(role)));
        var authentication = UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
        return SecurityMockMvcRequestPostProcessors.authentication(authentication);
    }

    private record Product(UUID id, String sku, int price, int stock) {}
}
