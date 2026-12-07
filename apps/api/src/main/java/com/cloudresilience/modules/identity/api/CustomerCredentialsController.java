package com.cloudresilience.modules.identity.api;

import com.cloudresilience.modules.identity.application.CustomerCredentials;
import com.cloudresilience.modules.identity.application.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.time.Duration;
import java.util.Map;
import java.util.Set;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.task.AsyncTaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
public class CustomerCredentialsController {
    private final CustomerCredentials credentials;
    private final ObjectProvider<JavaMailSender> mailProvider;
    private final StringRedisTemplate redis;
    private final AsyncTaskExecutor executor;
    private final String sender;
    private final URI resetPage;

    public CustomerCredentialsController(CustomerCredentials credentials, ObjectProvider<JavaMailSender> mailProvider,
            StringRedisTemplate redis, @Qualifier("applicationTaskExecutor") AsyncTaskExecutor executor,
            @Value("${app.recovery.sender:}") String sender,
            @Value("${app.recovery.reset-page:}") String resetPage) {
        this.credentials = credentials;
        this.mailProvider = mailProvider;
        this.redis = redis;
        this.executor = executor;
        this.sender = sender;
        this.resetPage = resetPage.isBlank() ? null : validateResetPage(resetPage);
    }

    @PostMapping("/account/password")
    @PreAuthorize("hasRole('CUSTOMER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void change(@AuthenticationPrincipal UserPrincipal principal, @Valid @RequestBody ChangePassword input,
            HttpServletRequest request) {
        credentials.changePassword(principal, input.currentPassword(), input.password());
        var session = request.getSession(false);
        if (session != null) session.invalidate();
    }

    @PostMapping("/auth/password/recovery")
    @PreAuthorize("permitAll()")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public Map<String, Boolean> requestRecovery(@Valid @RequestBody RecoveryRequest input, HttpServletRequest request) {
        JavaMailSender mail = mailProvider.getIfAvailable();
        if (mail == null || sender.isBlank() || resetPage == null) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Password recovery email is unavailable");
        }
        String throttle = "cloudresilience:recovery:client:" + request.getRemoteAddr();
        if (Boolean.TRUE.equals(redis.opsForValue().setIfAbsent(throttle, "1", Duration.ofSeconds(5)))) {
            try {
                executor.execute(() -> deliver(mail, input.email()));
            } catch (TaskRejectedException busy) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Password recovery email is temporarily unavailable");
            }
        }
        return Map.of("accepted", true);
    }

    private void deliver(JavaMailSender mail, String email) {
        try {
            credentials.issueRecovery(email).ifPresent(delivery -> {
                var message = new SimpleMailMessage();
                message.setFrom(sender);
                message.setTo(delivery.email());
                message.setSubject("Reset your CloudResilience password");
                message.setText("Use this link within 30 minutes to reset your password:\n\n"
                        + resetPage + "#token=" + delivery.token() + "\n\nIf you did not request a reset, ignore this message.");
                mail.send(message);
            });
        } catch (MailException | org.springframework.dao.DataAccessException unavailable) {
            LoggerFactory.getLogger(getClass()).warn("Password recovery email delivery failed");
        }
    }

    @PostMapping("/auth/password/reset")
    @PreAuthorize("permitAll()")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void recover(@Valid @RequestBody RecoveryReset input) {
        credentials.recover(input.token(), input.password());
    }

    private static URI validateResetPage(String value) {
        URI uri = URI.create(value);
        String host = uri.getHost();
        boolean loopback = host != null && Set.of("localhost", "127.0.0.1", "[::1]").contains(host);
        if (host == null || uri.getUserInfo() != null || uri.getQuery() != null || uri.getFragment() != null
                || !("https".equals(uri.getScheme()) || (loopback && "http".equals(uri.getScheme())))) {
            throw new IllegalArgumentException("Reset page must be HTTPS or an HTTP loopback URL, without credentials, query or fragment");
        }
        return uri;
    }

    public record RecoveryRequest(@NotBlank @Email @Size(max = 254) String email) {}
    public record RecoveryReset(@NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{43}") String token,
            @NotBlank @Size(min = 12, max = 72) String password) {}
    public record ChangePassword(@NotBlank @Size(max = 72) String currentPassword,
            @NotBlank @Size(min = 12, max = 72) String password) {}
}
