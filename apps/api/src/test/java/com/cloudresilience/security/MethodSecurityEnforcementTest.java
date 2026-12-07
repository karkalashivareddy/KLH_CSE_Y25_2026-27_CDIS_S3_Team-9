package com.cloudresilience.security;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.cloudresilience.modules.cart.api.CartController;
import com.cloudresilience.modules.cart.application.CartService;
import com.cloudresilience.modules.events.api.AdminEventController;
import com.cloudresilience.modules.events.application.DeadLetterService;
import com.cloudresilience.modules.events.application.EngagementQueryService;
import com.cloudresilience.modules.identity.api.AuthController;
import com.cloudresilience.modules.identity.application.RegistrationService;
import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.identity.domain.RoleName;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;

class MethodSecurityEnforcementTest {
    private static AnnotationConfigApplicationContext context;

    private static final UserPrincipal CUSTOMER = new UserPrincipal(UUID.randomUUID(), "customer@example.test",
            null, "Test", "Customer", true, false, List.of(RoleName.CUSTOMER));

    @BeforeAll
    static void startContext() {
        context = new AnnotationConfigApplicationContext(TestConfiguration.class);
    }

    @AfterAll
    static void closeContext() {
        context.close();
    }

    @AfterEach
    void clearAuthentication() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void adminControllerDeniesOtherRolesAndAllowsAdmin() {
        AdminEventController controller = context.getBean(AdminEventController.class);

        authenticate("ROLE_CUSTOMER");
        assertThatThrownBy(() -> controller.outbox()).isInstanceOf(AccessDeniedException.class);

        SecurityContextHolder.clearContext();
        assertThatThrownBy(() -> controller.outbox()).isInstanceOf(AuthenticationCredentialsNotFoundException.class);

        authenticate("ROLE_ADMIN");
        assertThatCode(() -> controller.outbox()).doesNotThrowAnyException();
    }

    @Test
    void customerControllerDeniesOtherRolesAndAllowsCustomer() {
        CartController controller = context.getBean(CartController.class);

        authenticate("ROLE_ADMIN");
        assertThatThrownBy(() -> controller.get(CUSTOMER)).isInstanceOf(AccessDeniedException.class);

        SecurityContextHolder.clearContext();
        assertThatThrownBy(() -> controller.get(CUSTOMER)).isInstanceOf(AuthenticationCredentialsNotFoundException.class);

        authenticate("ROLE_CUSTOMER");
        assertThatCode(() -> controller.get(CUSTOMER)).doesNotThrowAnyException();
    }

    @Test
    void authControllerSeparatesPublicAuthenticatedAndAdminHandlers() {
        AuthController controller = context.getBean(AuthController.class);

        SecurityContextHolder.clearContext();
        assertThatThrownBy(() -> controller.currentUser(CUSTOMER))
                .isInstanceOf(AuthenticationCredentialsNotFoundException.class);
        assertThatThrownBy(controller::adminAccessCheck)
                .isInstanceOf(AuthenticationCredentialsNotFoundException.class);

        authenticate("ROLE_CUSTOMER");
        assertThatCode(() -> controller.currentUser(CUSTOMER)).doesNotThrowAnyException();
        assertThatThrownBy(controller::adminAccessCheck).isInstanceOf(AccessDeniedException.class);

        SecurityContextHolder.clearContext();
        CsrfToken token = mock(CsrfToken.class);
        when(token.getHeaderName()).thenReturn("X-CSRF-TOKEN");
        when(token.getToken()).thenReturn("test-token");
        assertThatCode(() -> controller.csrf(token)).doesNotThrowAnyException();
    }

    private static void authenticate(String... authorities) {
        var granted = Arrays.stream(authorities).map(SimpleGrantedAuthority::new).toList();
        var authentication = UsernamePasswordAuthenticationToken.authenticated("test-user", null, granted);
        SecurityContext securityContext = SecurityContextHolder.createEmptyContext();
        securityContext.setAuthentication(authentication);
        SecurityContextHolder.setContext(securityContext);
    }

    @Configuration
    @EnableMethodSecurity
    static class TestConfiguration {
        @Bean
        AdminEventController adminEventController() {
            return new AdminEventController(mock(DeadLetterService.class), mock(EngagementQueryService.class));
        }

        @Bean
        CartController cartController() {
            return new CartController(mock(CartService.class));
        }

        @Bean
        AuthController authController() {
            return new AuthController(mock(RegistrationService.class), mock(AuthenticationManager.class),
                    mock(SecurityContextRepository.class), mock(SessionAuthenticationStrategy.class),
                    mock(CsrfTokenRepository.class),
                    mock(com.cloudresilience.modules.identity.application.CustomerAccountService.class), mock(CartService.class));
        }
    }
}
