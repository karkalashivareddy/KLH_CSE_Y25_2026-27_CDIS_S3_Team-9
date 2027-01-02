package com.cloudresilience.modules.orders;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.identity.domain.RoleName;
import com.cloudresilience.modules.orders.application.PromotionService;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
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
class AdminPromotionIntegrationTest {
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

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PromotionService promotions;

    @Test
    void administratorCanCreateListAndDeactivatePromotion() throws Exception {
        String code = "OPS_" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        String id = mvc.perform(post("/api/v1/admin/promotions").with(authentication(token(RoleName.ADMIN))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(request(code, "PERCENTAGE", "12.50", "null")))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.code").value(code))
                .andExpect(jsonPath("$.discountValue").value(12.50)).andExpect(jsonPath("$.active").value(true))
                .andReturn().getResponse().getContentAsString();
        String promotionId = com.jayway.jsonpath.JsonPath.read(id, "$.id");

        mvc.perform(get("/api/v1/admin/promotions").with(authentication(token(RoleName.ADMIN))))
                .andExpect(status().isOk()).andExpect(jsonPath("$[?(@.code == '" + code + "')]" ).exists());

        mvc.perform(patch("/api/v1/admin/promotions/{id}/active", promotionId)
                        .with(authentication(token(RoleName.ADMIN))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"active\":false}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.active").value(false));
        mvc.perform(get("/api/v1/admin/audit-activity?action=PROMOTION_CREATED&resourceType=PROMOTION")
                        .with(authentication(token(RoleName.ADMIN))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject(
                "SELECT summary FROM admin_audit_activity WHERE resource_id=? AND action='PROMOTION_CREATED'",
                String.class, promotionId)).isEqualTo("Created promotion " + code + " with PERCENTAGE discount.");
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject("SELECT count(*) FROM admin_audit_activity WHERE resource_id=?",
                Integer.class, promotionId)).isEqualTo(2);
    }

    @Test
    void rejectsNonAdminAndInvalidPromotionRules() throws Exception {
        mvc.perform(get("/api/v1/admin/promotions").with(authentication(token(RoleName.CUSTOMER))))
                .andExpect(status().isForbidden());

        mvc.perform(post("/api/v1/admin/promotions").with(authentication(token(RoleName.ADMIN))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(request("BAD_PERCENT", "PERCENTAGE", "101", "null")))
                .andExpect(status().isBadRequest());

        mvc.perform(post("/api/v1/admin/promotions").with(authentication(token(RoleName.ADMIN))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(request("FIXED_NO_CURRENCY", "FIXED", "5", "null")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void categoryEligibilityIncludesDescendantProductsAndPersists() throws Exception {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        UUID root = UUID.randomUUID();
        UUID child = UUID.randomUUID();
        UUID product = UUID.randomUUID();
        UUID directCategory = UUID.randomUUID();
        UUID directProduct = UUID.randomUUID();
        UUID unrelatedProduct = UUID.randomUUID();
        jdbc.update("INSERT INTO categories(id,name,slug,active) VALUES(?,?,?,true)", root, "Promo root", "promo-root-" + suffix);
        jdbc.update("INSERT INTO categories(id,name,slug,active,parent_category_id) VALUES(?,?,?,true,?)", child, "Promo child", "promo-child-" + suffix, root);
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,category_id,status) VALUES(?,?,?,?,10.00,?,'ACTIVE')",
                product, "PROMO-" + suffix.toUpperCase(), "Promo product", "promo-product-" + suffix, child);
        jdbc.update("INSERT INTO categories(id,name,slug,active) VALUES(?,?,?,true)", directCategory, "Direct target", "direct-target-" + suffix);
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,category_id,status) VALUES(?,?,?,?,10.00,?,'ACTIVE')",
                directProduct, "DIRECT-" + suffix.toUpperCase(), "Direct product", "direct-product-" + suffix, directCategory);
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,category_id,status) VALUES(?,?,?,?,30.00,?,'ACTIVE')",
                unrelatedProduct, "OTHER-" + suffix.toUpperCase(), "Unrelated product", "unrelated-product-" + suffix, directCategory);
        String code = "TREE_" + suffix.substring(0, 6).toUpperCase();
        String payload = request(code, "PERCENTAGE", "10", "null").replace("}", ",\"eligibleCategoryIds\":[\"" + root
                + "\"],\"eligibleProductIds\":[\"" + directProduct + "\"]}");

        mvc.perform(post("/api/v1/admin/promotions").with(authentication(token(RoleName.ADMIN))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.eligibleCategoryIds[0]").value(root.toString()))
                .andExpect(jsonPath("$.eligibleProductIds[0]").value(directProduct.toString()));
        mvc.perform(get("/api/v1/admin/promotions").with(authentication(token(RoleName.ADMIN))))
                .andExpect(status().isOk()).andExpect(jsonPath("$[?(@.code == '" + code + "')].eligibleCategoryIds[0]").value(root.toString()));

        PromotionService.Quote quote = promotions.quote(code, List.of(new PromotionService.CartLine(product, new BigDecimal("10.00")),
                new PromotionService.CartLine(directProduct, new BigDecimal("20.00")),
                new PromotionService.CartLine(unrelatedProduct, new BigDecimal("30.00"))),
                null, "guest@example.test", "USD");
        org.junit.jupiter.api.Assertions.assertTrue(quote.applied());
        org.junit.jupiter.api.Assertions.assertEquals(new BigDecimal("30.00"), quote.eligibleSubtotal());
        org.junit.jupiter.api.Assertions.assertEquals(new BigDecimal("3.00"), quote.discountAmount());
        org.junit.jupiter.api.Assertions.assertEquals(new BigDecimal("60.00"), quote.subtotal());
        org.junit.jupiter.api.Assertions.assertEquals(new BigDecimal("57.00"), quote.totalAfterDiscount());
    }

    @Test
    void categoryEligibilityExcludesInactiveDescendantsAndProducts() throws Exception {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        UUID root = UUID.randomUUID();
        UUID activeChild = UUID.randomUUID();
        UUID inactiveChild = UUID.randomUUID();
        UUID eligibleProduct = UUID.randomUUID();
        UUID hiddenCategoryProduct = UUID.randomUUID();
        UUID inactiveProduct = UUID.randomUUID();
        jdbc.update("INSERT INTO categories(id,name,slug,active) VALUES(?,?,?,true)", root, "Promo root", "active-root-" + suffix);
        jdbc.update("INSERT INTO categories(id,name,slug,active,parent_category_id) VALUES(?,?,?,true,?)",
                activeChild, "Active child", "active-child-" + suffix, root);
        jdbc.update("INSERT INTO categories(id,name,slug,active,parent_category_id) VALUES(?,?,?,false,?)",
                inactiveChild, "Inactive child", "inactive-child-" + suffix, root);
        insertPromotionProduct(eligibleProduct, "ACTIVE-" + suffix.toUpperCase(), "eligible-" + suffix, activeChild, "ACTIVE");
        insertPromotionProduct(hiddenCategoryProduct, "HIDDEN-" + suffix.toUpperCase(), "hidden-" + suffix, inactiveChild, "ACTIVE");
        insertPromotionProduct(inactiveProduct, "DRAFT-" + suffix.toUpperCase(), "draft-" + suffix, activeChild, "DRAFT");
        String code = "ACTIVE_TREE_" + suffix.substring(0, 6).toUpperCase();
        String payload = request(code, "PERCENTAGE", "10", "null").replace("}", ",\"eligibleCategoryIds\":[\"" + root + "\"]}");

        mvc.perform(post("/api/v1/admin/promotions").with(authentication(token(RoleName.ADMIN))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isCreated());

        PromotionService.Quote quote = promotions.quote(code, List.of(
                new PromotionService.CartLine(eligibleProduct, new BigDecimal("10.00")),
                new PromotionService.CartLine(hiddenCategoryProduct, new BigDecimal("20.00")),
                new PromotionService.CartLine(inactiveProduct, new BigDecimal("30.00"))),
                null, "guest@example.test", "USD");
        org.junit.jupiter.api.Assertions.assertTrue(quote.applied());
        org.junit.jupiter.api.Assertions.assertEquals(new BigDecimal("10.00"), quote.eligibleSubtotal());
        org.junit.jupiter.api.Assertions.assertEquals(new BigDecimal("1.00"), quote.discountAmount());
    }

    private void insertPromotionProduct(UUID id, String sku, String slug, UUID categoryId, String status) {
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,category_id,status) VALUES(?,?,?,?,10.00,?,?)",
                id, sku, sku, slug, categoryId, status);
    }

    private static String request(String code, String type, String value, String currency) {
        OffsetDateTime now = OffsetDateTime.now();
        return "{\"code\":\"" + code + "\",\"discountType\":\"" + type + "\",\"discountValue\":" + value
                + ",\"currency\":" + currency + ",\"minimumSubtotal\":0,\"startsAt\":\"" + now.minusMinutes(1)
                + "\",\"endsAt\":\"" + now.plusDays(2) + "\",\"maxRedemptions\":100,\"maxPerCustomer\":1}";
    }

    private UsernamePasswordAuthenticationToken token(RoleName role) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name,enabled,account_locked) VALUES(?,?,?,'Admin','Test',true,false)",
                id, "admin-test-" + id + "@example.test", "unused-test-hash");
        jdbc.update("INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE name=?", id, role.name());
        UserPrincipal principal = new UserPrincipal(id, "admin-test@example.test", null,
                "Test", "Operator", true, false, List.of(role));
        return UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
    }
}
