package com.cloudresilience.modules.identity;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.MediaType;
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
class WishlistIntegrationTest {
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

    private UUID firstCustomer;
    private UUID secondCustomer;
    private UUID product;

    @BeforeEach
    void fixture() {
        firstCustomer = createCustomer();
        secondCustomer = createCustomer();
        UUID category = UUID.randomUUID();
        product = UUID.randomUUID();
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        jdbc.update("INSERT INTO categories(id,name,slug,active) VALUES(?,?,?,true)", category, "Wishlist", "wishlist-" + suffix);
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,category_id,status) VALUES(?,?,?,?,10,?,'ACTIVE')",
                product, "WISH-" + suffix.toUpperCase(), "Wishlist product", "wishlist-product-" + suffix, category);
    }

    @Test
    void wishlistPersistsAndIsScopedToTheAuthenticatedCustomer() throws Exception {
        mvc.perform(get("/api/v1/wishlist")).andExpect(status().isUnauthorized());
        var administrator = new UserPrincipal(firstCustomer, "admin@example.test", null,
                "Test", "Admin", true, false, List.of(RoleName.ADMIN));
        mvc.perform(get("/api/v1/wishlist").with(authentication(UsernamePasswordAuthenticationToken.authenticated(
                administrator, null, administrator.getAuthorities())))).andExpect(status().isForbidden());

        mvc.perform(put("/api/v1/wishlist/{productId}", product).with(authentication(customer(firstCustomer))).with(csrf()))
                .andExpect(status().isNoContent());
        mvc.perform(put("/api/v1/wishlist/{productId}", product).with(authentication(customer(firstCustomer))).with(csrf()))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/wishlist").with(authentication(customer(firstCustomer))))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].productId").value(product.toString()));
        mvc.perform(get("/api/v1/wishlist").with(authentication(customer(secondCustomer))))
                .andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());

        mvc.perform(delete("/api/v1/wishlist/{productId}", product).with(authentication(customer(secondCustomer))).with(csrf()))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/wishlist").with(authentication(customer(firstCustomer))))
                .andExpect(status().isOk()).andExpect(jsonPath("$").isArray()).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(delete("/api/v1/wishlist/{productId}", product).with(authentication(customer(firstCustomer))).with(csrf()))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/wishlist").with(authentication(customer(firstCustomer))))
                .andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
    }

    @Test
    void inactiveOrUnknownProductsCannotBeSaved() throws Exception {
        UUID missing = UUID.randomUUID();
        mvc.perform(put("/api/v1/wishlist/{productId}", missing).with(authentication(customer(firstCustomer))).with(csrf()))
                .andExpect(status().isNotFound());
    }

    @Test
    void profileAndAddressBookPersistWithValidationAndOwnership() throws Exception {
        var owner = authentication(customer(firstCustomer));
        var stranger = authentication(customer(secondCustomer));
        var path = "/api/v1/account/addresses";
        var address = """
                {"label":"Home","shipping":{"recipient":"Test Customer","line1":"Synthetic Road",
                "city":"Hyderabad","postalCode":"500001","countryCode":"in"}}
                """;

        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(post(path).with(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post(path).with(owner).contentType(MediaType.APPLICATION_JSON).content(address))
                .andExpect(status().isForbidden());
        mvc.perform(patch("/api/v1/account/profile").with(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"firstName\":\"  \",\"lastName\":\"Customer\"}")).andExpect(status().isBadRequest());
        mvc.perform(patch("/api/v1/account/profile").with(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"firstName\":\" Updated \",\"lastName\":\"Customer\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.firstName").value("Updated"));
        mvc.perform(get("/api/v1/auth/me").with(owner))
                .andExpect(status().isOk()).andExpect(jsonPath("$.firstName").value("Updated"));

        mvc.perform(post(path).with(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(address))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].isDefault").value(true))
                .andExpect(jsonPath("$[0].shipping.countryCode").value("IN"));
        UUID home = jdbc.queryForObject("SELECT id FROM customer_addresses WHERE customer_id=?", UUID.class, firstCustomer);
        mvc.perform(post(path).with(owner).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(address.replace("Home", "Work"))).andExpect(status().isOk());
        UUID work = jdbc.queryForObject("SELECT id FROM customer_addresses WHERE customer_id=? AND label='Work'", UUID.class, firstCustomer);
        mvc.perform(get(path).with(stranger)).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        mvc.perform(put(path + "/{id}", home).with(stranger).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(address))
                .andExpect(status().isNotFound());
        mvc.perform(delete(path + "/{id}", home).with(stranger).with(csrf())).andExpect(status().isNotFound());
        mvc.perform(post(path + "/{id}/default", work).with(owner).with(csrf()))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].label").value("Work"));
        mvc.perform(delete(path + "/{id}", work).with(owner).with(csrf()))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].label").value("Home"))
                .andExpect(jsonPath("$[0].isDefault").value(true));
    }

    private UUID createCustomer() {
        UUID id = UUID.randomUUID();
        String email = "wishlist-" + id + "@example.test";
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name) VALUES(?,?,?, ?,?)",
                id, email, "test-hash", "Test", "Customer");
        return id;
    }

    private UsernamePasswordAuthenticationToken customer(UUID id) {
        var principal = new UserPrincipal(id, "wishlist-" + id + "@example.test", null,
                "Test", "Customer", true, false, List.of(RoleName.CUSTOMER));
        return UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
    }
}
