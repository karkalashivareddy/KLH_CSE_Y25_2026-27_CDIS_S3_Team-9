package com.cloudresilience.modules.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.identity.domain.RoleName;
import java.math.BigDecimal;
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
class ProductReviewIntegrationTest {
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
    private UUID customer;
    private UUID otherCustomer;
    private UUID admin;
    private UUID product;
    private UUID deliveredItem;
    private UUID otherDeliveredItem;
    private UUID pendingItem;

    @BeforeEach
    void fixture() {
        customer = user("review-customer", RoleName.CUSTOMER);
        otherCustomer = user("review-other", RoleName.CUSTOMER);
        admin = user("review-admin", RoleName.ADMIN);
        UUID category = UUID.randomUUID();
        product = UUID.randomUUID();
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        jdbc.update("INSERT INTO categories(id,name,slug,active) VALUES(?,?,?,true)", category, "Review test", "review-test-" + suffix);
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,currency,category_id,status) VALUES(?,?,?, ?,10.00,'INR',?,'ACTIVE')",
                product, "REV-" + suffix.toUpperCase(), "Reviewable product", "reviewable-product-" + suffix, category);
        deliveredItem = orderItem(customer, product, "DELIVERED", "SUCCEEDED", "one");
        otherDeliveredItem = orderItem(otherCustomer, product, "DELIVERED", "SUCCEEDED", "two");
        pendingItem = orderItem(customer, product, "PROCESSING", "SUCCEEDED", "pending");
    }

    @Test
    void onlyVerifiedDeliveredPurchasesCanCreateReviewsAndModerationControlsPublicAggregate() throws Exception {
        mvc.perform(get("/api/v1/products/{id}/reviews", product))
                .andExpect(status().isOk()).andExpect(jsonPath("$.reviewCount").value(0))
                .andExpect(jsonPath("$.averageRating").value(0.0)).andExpect(jsonPath("$.items").isEmpty());

        mvc.perform(post("/api/v1/products/{id}/reviews", product)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reviewBody(deliveredItem, 5, "Lovely finish", "The item arrived as described.")))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.verifiedPurchase").doesNotExist());
        UUID firstReview = jdbc.queryForObject("SELECT id FROM product_reviews WHERE order_item_id=?", UUID.class, deliveredItem);

        mvc.perform(get("/api/v1/products/{id}/reviews", product))
                .andExpect(status().isOk()).andExpect(jsonPath("$.reviewCount").value(0))
                .andExpect(jsonPath("$.items").isEmpty());
        mvc.perform(get("/api/v1/admin/reviews?status=PENDING")
                        .with(authentication(token(admin, RoleName.ADMIN))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].productName").value("Reviewable product"))
                .andExpect(jsonPath("$.items[0].sku").value(jdbc.queryForObject("SELECT sku FROM products WHERE id=?", String.class, product)))
                .andExpect(jsonPath("$.items[0].customerId").value(customer.toString()));

        mvc.perform(patch("/api/v1/admin/reviews/{id}/moderation", firstReview)
                        .with(authentication(token(admin, RoleName.ADMIN))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"PUBLISHED\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PUBLISHED"));

        mvc.perform(post("/api/v1/products/{id}/reviews", product)
                        .with(authentication(token(otherCustomer, RoleName.CUSTOMER))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reviewBody(otherDeliveredItem, 3, "Useful", "A second verified order line.")))
                .andExpect(status().isCreated());
        UUID secondReview = jdbc.queryForObject("SELECT id FROM product_reviews WHERE order_item_id=?", UUID.class, otherDeliveredItem);
        mvc.perform(patch("/api/v1/admin/reviews/{id}/moderation", secondReview)
                        .with(authentication(token(admin, RoleName.ADMIN))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"PUBLISHED\"}"))
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/products/{id}/reviews?page=0&size=1", product))
                .andExpect(status().isOk()).andExpect(jsonPath("$.reviewCount").value(2))
                .andExpect(jsonPath("$.averageRating").value(4.0)).andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.totalPages").value(2)).andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].verifiedPurchase").value(true))
                .andExpect(jsonPath("$.items[0].displayName").value("Review C."));
        mvc.perform(get("/api/v1/products/{id}/reviews?page=1&size=1", product))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1));
    }

    @Test
    void preventsIneligibleDuplicateAndCrossCustomerReviewsAndRequeuesOwnerEdits() throws Exception {
        mvc.perform(post("/api/v1/products/{id}/reviews", product)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reviewBody(pendingItem, 5, "Too early", "Order is not delivered.")))
                .andExpect(status().isConflict());
        mvc.perform(post("/api/v1/products/{id}/reviews", product)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reviewBody(otherDeliveredItem, 5, "Not mine", "This line belongs to another customer.")))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/products/{id}/reviews", product).contentType(MediaType.APPLICATION_JSON)
                        .content(reviewBody(deliveredItem, 5, "Guest", "Sign in required.")))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/products/{id}/reviews", product)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(reviewBody(deliveredItem, 0, "Invalid", "Bad rating.")))
                .andExpect(status().isBadRequest());

        String valid = reviewBody(deliveredItem, 4, "Clear notes", "A concise customer review.");
        mvc.perform(post("/api/v1/products/{id}/reviews", product)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(valid))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("PENDING"));
        UUID id = jdbc.queryForObject("SELECT id FROM product_reviews WHERE order_item_id=?", UUID.class, deliveredItem);
        mvc.perform(post("/api/v1/products/{id}/reviews", product)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(valid))
                .andExpect(status().isConflict());
        mvc.perform(patch("/api/v1/account/reviews/{id}", id)
                        .with(authentication(token(otherCustomer, RoleName.CUSTOMER))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"rating\":2,\"title\":\"No access\",\"body\":\"Not owner\"}"))
                .andExpect(status().isNotFound());
        mvc.perform(patch("/api/v1/account/reviews/{id}", id)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"rating\":2,\"title\":\"Revised\",\"body\":\"Updated wording\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.rating").value(2));
        mvc.perform(get("/api/v1/admin/reviews").with(authentication(token(customer, RoleName.CUSTOMER))))
                .andExpect(status().isForbidden());
    }

    @Test
    void persistsOwnerListAndRejectsModerationValuesOutsideSupportedStates() throws Exception {
        mvc.perform(post("/api/v1/products/{id}/reviews", product)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reviewBody(deliveredItem, 4, "A review", "Owner view is private.")))
                .andExpect(status().isCreated());
        mvc.perform(get("/api/v1/account/reviews?page=0&size=5")
                        .with(authentication(token(customer, RoleName.CUSTOMER))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].orderItemId").value(deliveredItem.toString()))
                .andExpect(jsonPath("$.items[0].productName").value("Reviewable product"));
        UUID id = jdbc.queryForObject("SELECT id FROM product_reviews WHERE order_item_id=?", UUID.class, deliveredItem);
        mvc.perform(patch("/api/v1/admin/reviews/{id}/moderation", id)
                        .with(authentication(token(admin, RoleName.ADMIN))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"PENDING\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/products/{id}/reviews?page=-1&size=10", product)).andExpect(status().isBadRequest());
    }

    private UUID user(String prefix, RoleName role) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name) VALUES(?,?,?,'Review','Customer')",
                id, prefix + "-" + id + "@example.test", "unused-test-hash");
        jdbc.update("INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE name=?", id, role.name());
        return id;
    }

    private UUID orderItem(UUID owner, UUID productId, String orderStatus, String paymentStatus, String suffix) {
        UUID order = UUID.randomUUID();
        String key = "review-" + UUID.randomUUID();
        jdbc.update("""
                INSERT INTO customer_orders(id,order_number,customer_id,status,payment_status,subtotal,discount_amount,
                    tax_amount,shipping_amount,total_amount,currency,idempotency_key,request_hash)
                VALUES(?,?,?, ?,?,10,0,0,0,10,'INR',?,'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')
                """, order, "CR-REVIEW-" + UUID.randomUUID().toString().substring(0, 8), owner,
                orderStatus, paymentStatus, key);
        UUID item = UUID.randomUUID();
        String sku = jdbc.queryForObject("SELECT sku FROM products WHERE id=?", String.class, productId);
        String name = jdbc.queryForObject("SELECT name FROM products WHERE id=?", String.class, productId);
        jdbc.update("""
                INSERT INTO order_items(id,order_id,product_id,sku_snapshot,product_name_snapshot,unit_price,quantity,line_total)
                VALUES(?,?,?,?,?,10,1,10)
                """, item, order, productId, sku, name + " " + suffix);
        jdbc.update("""
                INSERT INTO payments(id,order_id,request_id,provider,status,amount,currency)
                VALUES(?,?,?,'SIMULATED',?,10,'INR')
                """, UUID.randomUUID(), order, UUID.randomUUID(), paymentStatus);
        return item;
    }

    private String reviewBody(UUID item, int rating, String title, String body) {
        return "{\"orderItemId\":\"" + item + "\",\"rating\":" + rating + ",\"title\":\"" + title
                + "\",\"body\":\"" + body + "\"}";
    }

    private UsernamePasswordAuthenticationToken token(UUID id, RoleName role) {
        UserPrincipal principal = new UserPrincipal(id, "review-test@example.test", null,
                "Review", "Customer", true, false, List.of(role));
        return UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
    }
}
