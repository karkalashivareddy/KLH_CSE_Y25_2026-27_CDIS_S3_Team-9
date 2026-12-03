package com.cloudresilience.modules.catalog;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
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
class CatalogFilterIntegrationTest {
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

    @Test
    void combinedFiltersUseTheSameRowsForCountingSortingAndPaging() throws Exception {
        UUID category = UUID.randomUUID();
        UUID other = UUID.randomUUID();
        for (UUID id : java.util.List.of(category, other))
            jdbc.update("INSERT INTO categories(id,name,slug) VALUES(?,?,?)", id, "Desk", id.toString());
        product(category, "Lamp small", 10, 2, 1);
        product(category, "Lamp large", 20, 1, 0);
        product(category, "Lamp reserved", 15, 1, 1);
        product(category, "Lamp premium", 21, 2, 0);
        product(category, "Lamp budget", 9, 2, 0);
        product(category, "Tray", 15, 2, 0);
        product(other, "Lamp travel", 15, 2, 0);
        for (int page = 0; page < 2; page++) {
            mvc.perform(get("/api/v1/products").param("q", "lamp").param("categoryId", category.toString())
                    .param("minPrice", "10").param("maxPrice", "20").param("availableOnly", "true")
                    .param("sort", "price").param("direction", "desc").param("size", "1").param("page", String.valueOf(page)))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(2))
                    .andExpect(jsonPath("$.totalPages").value(2))
                    .andExpect(jsonPath("$.content[0].name").value(page == 0 ? "Lamp large" : "Lamp small"));
        }
        mvc.perform(get("/api/v1/products").param("minPrice", "11").param("maxPrice", "10"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/products").param("categoryId", category.toString()).param("minPrice", "100")).andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0)).andExpect(jsonPath("$.content").isEmpty());
    }

    @Test
    void administratorCanReachProductsBeyondTheOldCap() throws Exception {
        UUID category = UUID.randomUUID();
        jdbc.update("INSERT INTO categories(id,name,slug) VALUES(?,?,?)", category, "Bulk", category.toString());
        jdbc.update("""
                INSERT INTO products(id,sku,name,slug,price,category_id,status)
                SELECT gen_random_uuid(),'BULK-' || n,'Audit sample','bulk-' || n,10,?,'DRAFT'
                FROM generate_series(1,201) n
                """, category);
        var principal = new com.cloudresilience.modules.identity.application.UserPrincipal(UUID.randomUUID(),
                "admin@example.test", null, "Test", "Admin", true, false,
                java.util.List.of(com.cloudresilience.modules.identity.domain.RoleName.ADMIN));
        var token = org.springframework.security.authentication.UsernamePasswordAuthenticationToken.authenticated(
                principal, null, principal.getAuthorities());
        mvc.perform(get("/api/v1/admin/products").with(
                org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication(token)).param("q","Audit sample").param("status","DRAFT")
                .param("categoryId",category.toString()).param("sort","name").param("page","10").param("size","20"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(201))
                .andExpect(jsonPath("$.totalPages").value(11)).andExpect(jsonPath("$.content.length()").value(1));
    }

    private void product(UUID category, String name, int price, int stock, int reserved) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,category_id,status) VALUES(?,?,?,?,?,?,'ACTIVE')",
                id, id.toString().toUpperCase(), name, id.toString(), price, category);
        jdbc.update("INSERT INTO inventory(id,product_id,quantity_on_hand,quantity_reserved) VALUES(?,?,?,?)",
                UUID.randomUUID(), id, stock, reserved);
    }
}
