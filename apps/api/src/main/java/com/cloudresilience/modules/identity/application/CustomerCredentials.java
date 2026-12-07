package com.cloudresilience.modules.identity.application;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CustomerCredentials {
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwords;
    private final SecureRandom random = new SecureRandom();

    public CustomerCredentials(JdbcTemplate jdbc, PasswordEncoder passwords) {
        this.jdbc = jdbc;
        this.passwords = passwords;
    }

    @Transactional(readOnly = true)
    public boolean sessionIsCurrent(UserPrincipal principal) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM users WHERE id=? AND enabled AND NOT account_locked
                      AND credential_version IS NOT DISTINCT FROM ?)
                """, Boolean.class, principal.id(), principal.credentialVersion()));
    }

    @Transactional
    public void changePassword(UserPrincipal principal, String current, String replacement) {
        validatePassword(replacement);
        var hash = jdbc.query("""
                SELECT password_hash FROM users WHERE id=? AND enabled AND NOT account_locked
                  AND credential_version IS NOT DISTINCT FROM ? FOR UPDATE
                """, (rs, row) -> rs.getString(1), principal.id(), principal.credentialVersion()).stream().findFirst();
        if (current.getBytes(StandardCharsets.UTF_8).length > 72 || hash.isEmpty() || !passwords.matches(current, hash.get())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password could not be verified");
        }
        replace(principal.id(), replacement);
    }

    @Transactional
    public Optional<RecoveryDelivery> issueRecovery(String email) {
        String address = email.strip().toLowerCase(Locale.ROOT);
        var customer = jdbc.query("""
                SELECT u.id FROM users u WHERE u.email=? AND u.enabled AND NOT u.account_locked
                AND EXISTS (
                    SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id
                    WHERE ur.user_id=u.id AND r.name='CUSTOMER')
                FOR UPDATE
                """, (rs, row) -> rs.getObject(1, UUID.class), address).stream().findFirst();
        if (customer.isEmpty()) return Optional.empty();

        // Keep the account-level cooldown after a token is consumed. The recovery-token row is
        // deleted on successful reset, so it cannot also serve as a durable rate-limit record.
        int admitted = jdbc.update("""
                INSERT INTO customer_password_recovery_limits(customer_id, last_requested_at)
                VALUES (?, CURRENT_TIMESTAMP)
                ON CONFLICT (customer_id) DO UPDATE
                    SET last_requested_at=excluded.last_requested_at
                    WHERE customer_password_recovery_limits.last_requested_at
                        <= CURRENT_TIMESTAMP - interval '2 minutes'
                """, customer.get());
        if (admitted != 1) return Optional.empty();

        byte[] entropy = new byte[32];
        random.nextBytes(entropy);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(entropy);
        int issued = jdbc.update("""
                INSERT INTO customer_password_recovery(customer_id, token_hash, expires_at)
                VALUES (?, ?, CURRENT_TIMESTAMP + interval '30 minutes')
                ON CONFLICT (customer_id) DO UPDATE SET token_hash=excluded.token_hash,
                    created_at=excluded.created_at, expires_at=excluded.expires_at
                WHERE customer_password_recovery.created_at <= CURRENT_TIMESTAMP - interval '2 minutes'
                """, customer.get(), digest(token));
        return issued == 1 ? Optional.of(new RecoveryDelivery(address, token)) : Optional.empty();
    }

    @Transactional
    public void recover(String token, String replacement) {
        validatePassword(replacement);
        byte[] hash = digest(token);
        UUID customerId = jdbc.query("""
                SELECT u.id FROM customer_password_recovery r JOIN users u ON u.id=r.customer_id
                WHERE r.token_hash=? AND r.expires_at>CURRENT_TIMESTAMP AND u.enabled AND NOT u.account_locked
                FOR UPDATE OF u
                """, (rs, row) -> rs.getObject(1, UUID.class), hash).stream().findFirst()
                .orElseThrow(CustomerCredentials::unusableLink);

        // Recheck after acquiring the user lock. A concurrent request may have consumed the token.
        int consumed = jdbc.update("""
                DELETE FROM customer_password_recovery WHERE customer_id=? AND token_hash=? AND expires_at>CURRENT_TIMESTAMP
                """, customerId, hash);
        if (consumed != 1) throw unusableLink();
        replace(customerId, replacement);
    }

    private void replace(UUID customerId, String replacement) {
        jdbc.update("UPDATE users SET password_hash=?, credential_version=?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
                passwords.encode(replacement), UUID.randomUUID(), customerId);
        jdbc.update("DELETE FROM customer_password_recovery WHERE customer_id=?", customerId);
    }

    private static void validatePassword(String password) {
        if (password.length() < 12 || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use at least 12 characters and no more than 72 UTF-8 bytes");
        }
    }

    private static byte[] digest(String token) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.US_ASCII));
        } catch (NoSuchAlgorithmException failure) {
            throw new IllegalStateException("SHA-256 is unavailable", failure);
        }
    }

    private static ResponseStatusException unusableLink() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Recovery link is invalid or expired");
    }

    public record RecoveryDelivery(String email, String token) {
        @Override public String toString() { return "RecoveryDelivery[redacted]"; }
    }
}
