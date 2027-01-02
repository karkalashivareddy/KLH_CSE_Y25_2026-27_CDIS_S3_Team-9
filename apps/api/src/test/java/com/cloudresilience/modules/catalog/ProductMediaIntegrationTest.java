package com.cloudresilience.modules.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
class ProductMediaIntegrationTest {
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
    private final ObjectMapper objectMapper = new ObjectMapper();
    private UUID productId;

    @BeforeEach
    void createProduct() {
        UUID categoryId = UUID.randomUUID();
        productId = UUID.randomUUID();
        jdbc.update("INSERT INTO categories(id,name,slug) VALUES(?,?,?)", categoryId, "Media category", "media-" + categoryId);
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,currency,category_id,status) VALUES(?,?,?,?,'12.00','INR',?,'ACTIVE')",
                productId, "CR-MEDIA-" + productId.toString().substring(0, 8).toUpperCase(), "Media test product", "media-" + productId, categoryId);
    }

    @Test
    void administratorReplacesGalleryAndPublicProductReadsOnlyPersistedOrderedAssets() throws Exception {
        var body = objectMapper.writeValueAsString(Map.of("assets", List.of(
                asset("https://media.example.test/front.webp", "Front view", "front", "original-generated"),
                asset("https://media.example.test/detail.webp", "Close detail", "detail", "original-generated"))));

        mvc.perform(put("/api/v1/admin/products/{id}/media", productId).contentType("application/json")
                        .content(body).with(admin()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].view").value("front"))
                .andExpect(jsonPath("$[1].view").value("detail"))
                .andExpect(jsonPath("$[1].license").value("fixture-only-no-asset-license"));

        mvc.perform(get("/api/v1/products/{id}/media", productId))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM product_media_assets WHERE product_id=?", Integer.class, productId)).isEqualTo(2);

        String reordered = objectMapper.writeValueAsString(Map.of("assets", List.of(
                asset("https://media.example.test/detail.webp", "Close detail", "detail", "original-generated"),
                asset("https://media.example.test/front.webp", "Front view", "front", "original-generated"))));
        mvc.perform(put("/api/v1/admin/products/{id}/media", productId).contentType("application/json")
                        .content(reordered).with(admin()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].view").value("detail"))
                .andExpect(jsonPath("$[1].view").value("front"));
        assertThat(jdbc.queryForList("SELECT view_type FROM product_media_assets WHERE product_id=? ORDER BY position", String.class, productId))
                .containsExactly("detail", "front");

        mvc.perform(put("/api/v1/admin/products/{id}/media", productId).contentType("application/json")
                        .content(objectMapper.writeValueAsString(Map.of("assets", List.of()))).with(admin()).with(csrf()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/v1/products/{id}/media", productId)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void customerCannotReadAdministrativeMediaOrReplaceGallery() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of("assets", List.of(asset(
                "https://media.example.test/front.webp", "Front view", "front", "original-generated"))));
        mvc.perform(get("/api/v1/admin/products/{id}/media", productId).with(customer()))
                .andExpect(status().isForbidden());
        mvc.perform(put("/api/v1/admin/products/{id}/media", productId).contentType("application/json")
                        .content(body).with(customer()).with(csrf()))
                .andExpect(status().isForbidden());
    }

    @Test
    void duplicateOrNonHttpsAssetsAreRejectedWithoutReplacingExistingGallery() throws Exception {
        String validBody = objectMapper.writeValueAsString(Map.of("assets", List.of(asset(
                "https://media.example.test/existing.webp", "Existing view", "front", "original-generated"))));
        mvc.perform(put("/api/v1/admin/products/{id}/media", productId).contentType("application/json")
                        .content(validBody).with(admin()).with(csrf())).andExpect(status().isOk());

        String duplicate = objectMapper.writeValueAsString(Map.of("assets", List.of(
                asset("https://media.example.test/duplicate.webp", "First", "front", "original-generated"),
                asset("https://media.example.test/duplicate.webp", "Second", "detail", "original-generated"))));
        mvc.perform(put("/api/v1/admin/products/{id}/media", productId).contentType("application/json")
                        .content(duplicate).with(admin()).with(csrf())).andExpect(status().isBadRequest());
        String unsafe = objectMapper.writeValueAsString(Map.of("assets", List.of(asset(
                "http://media.example.test/not-secure.webp", "Unsafe", "side", "original-generated"))));
        mvc.perform(put("/api/v1/admin/products/{id}/media", productId).contentType("application/json")
                        .content(unsafe).with(admin()).with(csrf())).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/admin/products/{id}/media", productId).with(admin()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].src").value("https://media.example.test/existing.webp"));
    }

    @Test
    void approvedSameOriginGalleryWebpIsPersistedButTraversalAndOtherLocalPathsAreRejected() throws Exception {
        String validBody = objectMapper.writeValueAsString(Map.of("assets", List.of(asset(
                "/images/products/gallery/" + jdbc.queryForObject("SELECT sku FROM products WHERE id=?", String.class, productId) + "-side.webp",
                "Synthetic side view", "side", "original-generated"))));
        mvc.perform(put("/api/v1/admin/products/{id}/media", productId).contentType("application/json")
                        .content(validBody).with(admin()).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].src").value("/images/products/gallery/" + jdbc.queryForObject("SELECT sku FROM products WHERE id=?", String.class, productId) + "-side.webp"));

        for (String unsafePath : List.of("/images/products/gallery/../private.webp", "//evil.example/image.webp",
                "/images/products/gallery/CR-MEDIA-SYNTHETIC-side.png", "/images/private.webp",
                "/images/products/gallery/CR-OTHER-PRODUCT-side.webp")) {
            String unsafe = objectMapper.writeValueAsString(Map.of("assets", List.of(asset(
                    unsafePath, "Invalid local path", "side", "original-generated"))));
            mvc.perform(put("/api/v1/admin/products/{id}/media", productId).contentType("application/json")
                            .content(unsafe).with(admin()).with(csrf()))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(get("/api/v1/admin/products/{id}/media", productId).with(admin()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
    }

    private Map<String, Object> asset(String src, String alt, String view, String classification) {
        return Map.of("src", src, "alt", alt, "width", 1200, "height", 1200, "view", view,
                "source", "Synthetic integration fixture", "license", "fixture-only-no-asset-license", "classification", classification);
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
