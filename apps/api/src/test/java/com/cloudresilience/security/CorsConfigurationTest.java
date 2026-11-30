package com.cloudresilience.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

class CorsConfigurationTest {
    @Test
    void defaultsToNoCrossOriginAllowList() {
        var source = (UrlBasedCorsConfigurationSource)
                new SecurityConfiguration().corsConfigurationSource("");
        var configuration = source.getCorsConfigurations().get("/api/v1/**");

        assertThat(configuration).isNotNull();
        assertThat(configuration.getAllowedOrigins()).isEmpty();
        assertThat(configuration.getAllowCredentials()).isTrue();
        assertThat(configuration.getAllowedMethods()).containsExactly("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS");
        assertThat(configuration.getAllowedHeaders()).contains("X-XSRF-TOKEN", "Idempotency-Key");
    }

    @Test
    void trimsAndSplitsConfiguredOrigins() {
        var source = (UrlBasedCorsConfigurationSource)
                new SecurityConfiguration().corsConfigurationSource(" https://one.example.test , https://two.example.test ");
        var configuration = source.getCorsConfigurations().get("/api/v1/**");

        assertThat(configuration).isNotNull();
        assertThat(configuration.getAllowedOrigins())
                .containsExactly("https://one.example.test", "https://two.example.test");
        assertThat(configuration.getMaxAge()).isEqualTo(3600L);
    }
}
