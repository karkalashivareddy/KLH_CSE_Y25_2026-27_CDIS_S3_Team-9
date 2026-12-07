package com.cloudresilience.modules.identity.api;

import com.cloudresilience.modules.identity.application.RegistrationService;
import com.cloudresilience.modules.identity.application.CustomerAccountService;
import com.cloudresilience.modules.cart.api.GuestCartController;
import com.cloudresilience.modules.cart.application.CartService;
import com.cloudresilience.modules.identity.domain.RoleName;
import com.cloudresilience.modules.identity.application.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class AuthController {
    private final RegistrationService registration;
    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository contextRepository;
    private final SessionAuthenticationStrategy sessionAuthenticationStrategy;
    private final CsrfTokenRepository csrfTokenRepository;
    private final CustomerAccountService accounts;
    private final CartService carts;

    public AuthController(RegistrationService registration, AuthenticationManager authenticationManager,
            SecurityContextRepository contextRepository, SessionAuthenticationStrategy sessionAuthenticationStrategy,
            CsrfTokenRepository csrfTokenRepository, CustomerAccountService accounts, CartService carts) {
        this.registration = registration;
        this.authenticationManager = authenticationManager;
        this.contextRepository = contextRepository;
        this.sessionAuthenticationStrategy = sessionAuthenticationStrategy;
        this.csrfTokenRepository = csrfTokenRepository;
        this.accounts = accounts;
        this.carts = carts;
    }

    @PreAuthorize("permitAll()")
    @GetMapping("/auth/csrf")
    public Map<String, String> csrf(@RequestAttribute("_csrf") CsrfToken token) {
        return Map.of("headerName", token.getHeaderName(), "token", token.getToken());
    }

    @PreAuthorize("permitAll()")
    @PostMapping("/auth/register")
    public ResponseEntity<UserResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(registration.register(request));
    }

    @PreAuthorize("permitAll()")
    @PostMapping("/auth/login")
    public UserResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest servletRequest,
            HttpServletResponse servletResponse) {
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(
                    request.email().strip().toLowerCase(java.util.Locale.ROOT), request.password()));
        } catch (AuthenticationException failure) {
            throw new InvalidCredentialsException();
        }

        UserPrincipal principal = ((UserPrincipal) authentication.getPrincipal()).withoutCredentials();
        var guestCartKey = GuestCartController.key(servletRequest);
        if (guestCartKey != null && principal.roles().contains(RoleName.CUSTOMER)) {
            carts.mergeGuest(principal.id(), guestCartKey);
            GuestCartController.clearSessionKey(servletRequest);
        }
        sessionAuthenticationStrategy.onAuthentication(authentication, servletRequest, servletResponse);
        Authentication sessionAuthentication = UsernamePasswordAuthenticationToken.authenticated(
                principal, null, authentication.getAuthorities());
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(sessionAuthentication);
        SecurityContextHolder.setContext(context);
        contextRepository.saveContext(context, servletRequest, servletResponse);
        csrfTokenRepository.saveToken(null, servletRequest, servletResponse);
        return RegistrationService.toResponse((UserPrincipal) authentication.getPrincipal());
    }

    @PreAuthorize("isAuthenticated()")
    @GetMapping("/auth/me")
    public UserResponse currentUser(@AuthenticationPrincipal UserPrincipal principal) {
        return accounts.profile(principal);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/access-check")
    public Map<String, String> adminAccessCheck() {
        return Map.of("authorization", "ADMIN access granted");
    }
}
