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
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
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

    private static String request(String code, String type, String value, String currency) {
        OffsetDateTime now = OffsetDateTime.now();
        return "{\"code\":\"" + code + "\",\"discountType\":\"" + type + "\",\"discountValue\":" + value
                + ",\"currency\":" + currency + ",\"minimumSubtotal\":0,\"startsAt\":\"" + now.minusMinutes(1)
                + "\",\"endsAt\":\"" + now.plusDays(2) + "\",\"maxRedemptions\":100,\"maxPerCustomer\":1}";
    }

    private UsernamePasswordAuthenticationToken token(RoleName role) {
        UserPrincipal principal = new UserPrincipal(UUID.randomUUID(), "admin-test@example.test", null,
                "Test", "Operator", true, false, List.of(role));
        return UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
    }
}
