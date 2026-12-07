package com.cloudresilience.security;

import com.cloudresilience.modules.identity.application.CustomerCredentials;
import com.cloudresilience.modules.identity.application.UserPrincipal;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.ObjectMapper;

/** Rejects Redis sessions that predate a password change or recovery. */
public class CredentialVersionFilter extends OncePerRequestFilter {
    private final CustomerCredentials credentials;
    private final ObjectMapper mapper;

    public CredentialVersionFilter(CustomerCredentials credentials, ObjectMapper mapper) {
        this.credentials = credentials;
        this.mapper = mapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        return !path.startsWith("/api/v1/") || path.startsWith("/api/v1/auth/password/")
                || path.equals("/api/v1/auth/login") || path.equals("/api/v1/auth/register")
                || path.equals("/api/v1/auth/csrf") || path.equals("/api/v1/auth/logout")
                || ("GET".equals(request.getMethod()) && (path.startsWith("/api/v1/products")
                || path.startsWith("/api/v1/categories") || path.startsWith("/api/v1/collections")
                || path.equals("/api/v1/health")));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        var session = request.getSession(false);
        if (session != null && authentication != null && authentication.getPrincipal() instanceof UserPrincipal principal
                && !credentials.sessionIsCurrent(principal)) {
            session.invalidate();
            SecurityContextHolder.clearContext();
            ApiErrorWriter.write(request, response, mapper, 401, "Unauthorized", "Session has ended");
            return;
        }
        chain.doFilter(request, response);
    }
}
