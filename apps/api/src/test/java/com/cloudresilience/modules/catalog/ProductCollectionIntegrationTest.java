package com.cloudresilience.modules.catalog;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.hamcrest.Matchers.hasItem;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.identity.domain.RoleName;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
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
class ProductCollectionIntegrationTest {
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
    private UUID category;
    private UUID product;
    private UUID archivedProduct;
    private String activeSku;

    @BeforeEach
    void fixtures() {
        String fixtureId = UUID.randomUUID().toString().substring(0, 8).toUpperCase(java.util.Locale.ROOT);
        category = UUID.randomUUID();
        jdbc.update("INSERT INTO categories(id,name,slug,active) VALUES(?,?,?,true)", category, "Collection test", "collection-test-" + category.toString().substring(0, 8));
        activeSku = "COLL-ACTIVE-" + fixtureId;
        product = product(activeSku, "Active collection item", "ACTIVE");
        archivedProduct = product("COLL-ARCHIVED-" + fixtureId, "Archived fixture item", "ARCHIVED");
    }

    @Test
    void adminCanCreateOrderedCollectionAndPublicBrowseExposesOnlyActivePublishedProducts() throws Exception {
        var response = mvc.perform(post("/api/v1/admin/collections").with(admin()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("test-edit", "Test edit", true, List.of(product))))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.slug").value("test-edit"))
                .andExpect(jsonPath("$.productCount").value(1)).andExpect(jsonPath("$.products[0].id").value(product.toString()))
                .andExpect(jsonPath("$.products[0].sku").value(activeSku)).andReturn();
        UUID collectionId = UUID.fromString(com.fasterxml.jackson.databind.json.JsonMapper.builder().build()
                .readTree(response.getResponse().getContentAsString()).path("id").asText());

        mvc.perform(get("/api/v1/collections")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].slug").value("test-edit"));
        mvc.perform(get("/api/v1/collections/test-edit")).andExpect(status().isOk())
                .andExpect(jsonPath("$.products.length()").value(1));
        mvc.perform(get("/api/v1/admin/collections").with(customer())).andExpect(status().isForbidden());

        mvc.perform(put("/api/v1/admin/collections/{id}", collectionId).with(admin()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("test-edit", "Test edit", false, List.of(product))))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/collections/test-edit")).andExpect(status().isNotFound());
    }

    @Test
    void rejectsArchivedProductsAndLeavesNoPartialCollection() throws Exception {
        mvc.perform(post("/api/v1/admin/collections").with(admin()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("invalid-edit", "Invalid edit", true, List.of(archivedProduct))))
                .andExpect(status().isBadRequest());
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject("SELECT count(*) FROM product_collections WHERE slug='invalid-edit'", Integer.class)).isZero();
    }

    @Test
    void collectionIndexAndDetailArePublicWhileAdminMutationRequiresAuthentication() throws Exception {
        mvc.perform(get("/api/v1/collections")).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].slug").value(hasItem("workspace-edit")));
        mvc.perform(get("/api/v1/collections/workspace-edit")).andExpect(status().isOk())
                .andExpect(jsonPath("$.slug").value("workspace-edit"));
        mvc.perform(post("/api/v1/admin/collections").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(body("public-write-attempt", "Public write attempt", true, List.of())))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsUnauthenticatedWritesAndReturnsHonestEmptyCollection() throws Exception {
        mvc.perform(post("/api/v1/admin/collections").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(body("unauthorized-edit", "Unauthorized", true, List.of())))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/admin/collections").with(admin()).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(body("empty-edit", "Empty edit", true, List.of())))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.productCount").value(0))
                .andExpect(jsonPath("$.products").isEmpty());
    }

    @Test
    void collectionMembershipBackfillUsesOnlyPublishedProductsInMappedActiveCategories() throws Exception {
        Map<String, String> mappedCategories = Map.ofEntries(
                Map.entry("workspace-desk", "Workspace & Desk"),
                Map.entry("technology-computing", "Technology & Computing"),
                Map.entry("mobile-accessories", "Mobile Accessories"),
                Map.entry("audio", "Audio"),
                Map.entry("travel", "Travel"),
                Map.entry("everyday-carry", "Everyday Carry"),
                Map.entry("home-organization", "Home Organization"),
                Map.entry("drinkware", "Drinkware"),
                Map.entry("creative-tools", "Creative Tools"),
                Map.entry("stationery", "Stationery"),
                Map.entry("fitness-lifestyle", "Fitness & Lifestyle"),
                Map.entry("lighting", "Lighting"));
        UUID lightingProduct = null;
        for (var entry : mappedCategories.entrySet()) {
            UUID categoryId = UUID.randomUUID();
            jdbc.update("INSERT INTO categories(id,name,slug,active) VALUES(?,?,?,true)", categoryId, entry.getValue(), entry.getKey());
            UUID productId = UUID.randomUUID();
            String sku = "COLL-BACKFILL-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(java.util.Locale.ROOT);
            jdbc.update("INSERT INTO products(id,sku,name,slug,price,currency,category_id,status) VALUES(?,?,?,?,?,'INR',?,'ACTIVE')",
                    productId, sku, entry.getValue() + " fixture", sku.toLowerCase(java.util.Locale.ROOT), BigDecimal.TEN, categoryId);
            if (entry.getKey().equals("lighting")) lightingProduct = productId;
        }
        UUID draftId = UUID.randomUUID();
        String draftSku = "COLL-DRAFT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(java.util.Locale.ROOT);
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,currency,category_id,status) VALUES(?,?,?,?,?,'INR',?,'DRAFT')",
                draftId, draftSku, "Unpublished workspace fixture", draftSku.toLowerCase(java.util.Locale.ROOT), BigDecimal.TEN,
                jdbc.queryForObject("SELECT id FROM categories WHERE slug='workspace-desk'", UUID.class));

        new ResourceDatabasePopulator(new ClassPathResource("db/migration/V31__backfill_published_product_collections.sql"))
                .execute(jdbc.getDataSource());

        Map<String, Integer> expected = Map.of("workspace-edit", 1, "technology-edit", 2, "audio-experience", 1,
                "travel-essentials", 1, "everyday-carry", 1, "home-and-living", 2, "creative-studio", 2,
                "wellbeing-edit", 1);
        for (var entry : expected.entrySet()) {
            mvc.perform(get("/api/v1/collections/{slug}", entry.getKey()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.productCount").value(entry.getValue()))
                    .andExpect(jsonPath("$.products.length()").value(entry.getValue()));
        }
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject(
                "SELECT count(*) FROM product_collection_items WHERE product_id=?", Integer.class, draftId)).isZero();
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject(
                "SELECT count(*) FROM product_collection_items WHERE product_id=?", Integer.class, lightingProduct)).isZero();
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject(
                "SELECT count(*) FROM product_collection_items pci JOIN product_collections pc ON pc.id=pci.collection_id WHERE pc.slug='workspace-edit' AND pci.position=0", Integer.class)).isEqualTo(1);
    }

    private UUID product(String sku, String name, String state) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,currency,category_id,status) VALUES(?,?,?,?,?,'INR',?,?)",
                id, sku, name, UUID.randomUUID().toString(), BigDecimal.TEN, category, state);
        return id;
    }

    private String body(String slug, String title, boolean active, List<UUID> products) {
        try { return new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(Map.of("slug", slug,
                "title", title, "description", "A test collection for integration verification.", "active", active,
                "displayOrder", 5, "productIds", products)); }
        catch (Exception e) { throw new IllegalStateException(e); }
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor admin() { return authenticated("ADMIN"); }
    private org.springframework.test.web.servlet.request.RequestPostProcessor customer() { return authenticated("CUSTOMER"); }
    private org.springframework.test.web.servlet.request.RequestPostProcessor authenticated(String role) {
        var principal = new UserPrincipal(UUID.randomUUID(), role.toLowerCase() + "@example.test", null,
                "Test", "User", true, false, List.of(RoleName.valueOf(role)));
        var authentication = UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
        return SecurityMockMvcRequestPostProcessors.authentication(authentication);
    }
}
