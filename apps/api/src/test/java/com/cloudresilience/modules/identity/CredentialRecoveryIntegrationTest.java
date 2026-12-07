package com.cloudresilience.modules.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudresilience.modules.identity.application.CustomerCredentials;
import jakarta.servlet.http.Cookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.UUID;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(properties = {"app.messaging.enabled=false", "app.outbox.publisher.enabled=false",
        "app.recovery.sender=shop@example.test", "app.recovery.reset-page=http://localhost:5173/reset-password"})
@AutoConfigureMockMvc
@Testcontainers(disabledWithoutDocker = true)
@EnabledIfSystemProperty(named = "runIntegrationTests", matches = "true")
class CredentialRecoveryIntegrationTest {
    private static final String CURRENT = "test-current-password-123";
    private static final String REPLACEMENT = "test-replacement-password-456";
    private static final HttpClient MAILBOX = HttpClient.newHttpClient();

    @Container static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17.7-alpine3.22");
    @Container static final GenericContainer<?> REDIS = new GenericContainer<>("redis:8.4.0-alpine3.22").withExposedPorts(6379);
    @Container static final GenericContainer<?> MAILPIT = new GenericContainer<>("axllent/mailpit:v1.27.4")
            .withExposedPorts(1025, 8025);

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry p) {
        p.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        p.add("spring.datasource.username", POSTGRES::getUsername);
        p.add("spring.datasource.password", POSTGRES::getPassword);
        p.add("spring.data.redis.host", REDIS::getHost);
        p.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
        p.add("spring.mail.host", MAILPIT::getHost);
        p.add("spring.mail.port", () -> MAILPIT.getMappedPort(1025));
    }

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;
    @Autowired CustomerCredentials credentials;
    @Autowired ObjectMapper json;

    @Test
    void smtpResetIsSingleUseAndRevokesPriorSessions() throws Exception {
        String email = fixture();
        Cookie old = login(email, CURRENT);
        postWithCsrf("/api/v1/auth/password/recovery", null, "{\"email\":\"" + email + "\"}")
                .andExpect(status().isAccepted());
        var messageId = new java.util.concurrent.atomic.AtomicReference<String>();
        await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> {
            var messages = json.readTree(mailGet("/api/v1/messages")).path("messages");
            assertThat(messages.size()).isEqualTo(1);
            messageId.set(messages.get(0).path("ID").asText());
        });
        String captured = json.readTree(mailGet("/api/v1/message/" + messageId.get())).path("Text").asText();
        var link = Pattern.compile("#token=([A-Za-z0-9_-]{43})").matcher(captured);
        assertThat(link.find()).isTrue();
        String token = link.group(1);
        String reset = """
                {"token":"%s","password":"%s"}
                """.formatted(token, REPLACEMENT);
        postWithCsrf("/api/v1/auth/password/reset", null, reset).andExpect(status().isNoContent());
        postWithCsrf("/api/v1/auth/password/reset", null, reset).andExpect(status().isBadRequest());
        assertThat(credentials.issueRecovery(email)).isEmpty();
        mvc.perform(get("/api/v1/auth/me").cookie(old)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/auth/me").cookie(login(email, REPLACEMENT))).andExpect(status().isOk());
        postWithCsrf("/api/v1/auth/login", null, loginPayload(email, CURRENT)).andExpect(status().isUnauthorized());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM customer_password_recovery", Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM customer_password_recovery_limits", Integer.class)).isEqualTo(1);
    }

    @Test
    void changeRequiresExistingCredentialsAndInvalidatesBothDevices() throws Exception {
        String email = fixture();
        Cookie first = login(email, CURRENT);
        Cookie second = login(email, CURRENT);
        postWithCsrf("/api/v1/account/password", first, changePayload("wrong-current-password"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/auth/me").cookie(second)).andExpect(status().isOk());
        postWithCsrf("/api/v1/account/password", first, changePayload(CURRENT)).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/auth/me").cookie(first)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/auth/me").cookie(second)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/auth/me").cookie(login(email, REPLACEMENT))).andExpect(status().isOk());
    }

    private String fixture() {
        UUID user = UUID.randomUUID();
        String email = "recovery-" + user + "@example.test";
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name) VALUES(?,?,?,?,?)",
                user, email, passwords.encode(CURRENT), "Synthetic", "Customer");
        jdbc.update("INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE name='CUSTOMER'", user);
        return email;
    }

    private Cookie login(String email, String password) throws Exception {
        var response = postWithCsrf("/api/v1/auth/login", null, loginPayload(email, password))
                .andExpect(status().isOk()).andReturn().getResponse();
        return java.util.Arrays.stream(response.getCookies())
                .filter(cookie -> cookie.getName().equals("SESSION") || cookie.getName().equals("JSESSIONID"))
                .findFirst().orElseThrow(() -> new AssertionError("Login did not set a session cookie"));
    }

    private ResultActions postWithCsrf(String path, Cookie session, String body) throws Exception {
        var csrfRequest = get("/api/v1/auth/csrf");
        if (session != null) csrfRequest.cookie(session);
        var csrf = mvc.perform(csrfRequest).andExpect(status().isOk()).andReturn().getResponse();
        var data = json.readTree(csrf.getContentAsString());
        var mutation = post(path).cookie(csrf.getCookie("XSRF-TOKEN"))
                .header(data.path("headerName").asText(), data.path("token").asText())
                .contentType(MediaType.APPLICATION_JSON).content(body);
        if (session != null) mutation.cookie(session);
        return mvc.perform(mutation);
    }

    private static String loginPayload(String email, String password) {
        return "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}";
    }

    private static String changePayload(String current) {
        return "{\"currentPassword\":\"" + current + "\",\"password\":\"" + REPLACEMENT + "\"}";
    }

    private static String mailGet(String path) throws Exception {
        var uri = URI.create("http://" + MAILPIT.getHost() + ":" + MAILPIT.getMappedPort(8025) + path);
        return MAILBOX.send(HttpRequest.newBuilder(uri).GET().build(), HttpResponse.BodyHandlers.ofString()).body();
    }
}
