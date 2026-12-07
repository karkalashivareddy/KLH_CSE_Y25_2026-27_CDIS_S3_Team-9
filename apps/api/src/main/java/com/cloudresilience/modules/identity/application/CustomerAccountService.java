package com.cloudresilience.modules.identity.application;

import com.cloudresilience.modules.identity.api.UserResponse;
import com.cloudresilience.modules.orders.api.ShippingAddress;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CustomerAccountService {
    private final JdbcTemplate jdbc;

    public CustomerAccountService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional(readOnly = true)
    public UserResponse profile(UserPrincipal principal) {
        return jdbc.query("""
                SELECT email, first_name, last_name FROM users WHERE id=?
                """, (rs, row) -> new UserResponse(principal.id(), rs.getString("email"),
                rs.getString("first_name"), rs.getString("last_name"), Set.copyOf(principal.roles())), principal.id())
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }

    @Transactional
    public UserResponse rename(UserPrincipal principal, String firstName, String lastName) {
        jdbc.update("UPDATE users SET first_name=?, last_name=?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
                firstName.strip(), lastName.strip(), principal.id());
        return profile(principal);
    }

    @Transactional(readOnly = true)
    public List<SavedAddress> addresses(UUID customerId) {
        return jdbc.query("""
                SELECT id,label,recipient,line1,line2,city,region,postal_code,country_code,is_default
                FROM customer_addresses WHERE customer_id=? ORDER BY is_default DESC,created_at,id
                """, (rs, row) -> new SavedAddress(rs.getObject("id", UUID.class), rs.getString("label"),
                new ShippingAddress(rs.getString("recipient"), rs.getString("line1"), rs.getString("line2"),
                        rs.getString("city"), rs.getString("region"), rs.getString("postal_code"),
                        rs.getString("country_code")), rs.getBoolean("is_default")), customerId);
    }

    @Transactional
    public List<SavedAddress> saveAddress(UUID customerId, UUID id, String label, ShippingAddress shipping, boolean makeDefault) {
        lockOwner(customerId);
        if (id == null) {
            if (addresses(customerId).size() >= 20) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "You can save up to 20 addresses");
            }
            id = UUID.randomUUID();
            jdbc.update("""
                    INSERT INTO customer_addresses(id,customer_id,label,recipient,line1,line2,city,region,postal_code,country_code)
                    VALUES(?,?,?,?,?,?,?,?,?,?)
                    """, id, customerId, label.strip(), shipping.recipient(), shipping.line1(), shipping.line2(),
                    shipping.city(), shipping.region(), shipping.postalCode(), shipping.countryCode());
        } else {
            requireAddress(jdbc.update("""
                    UPDATE customer_addresses SET label=?,recipient=?,line1=?,line2=?,city=?,region=?,postal_code=?,country_code=?
                    WHERE customer_id=? AND id=?
                    """, label.strip(), shipping.recipient(), shipping.line1(), shipping.line2(), shipping.city(),
                    shipping.region(), shipping.postalCode(), shipping.countryCode(), customerId, id));
        }
        if (makeDefault) {
            jdbc.update("UPDATE customer_addresses SET is_default=false WHERE customer_id=? AND is_default", customerId);
            jdbc.update("UPDATE customer_addresses SET is_default=true WHERE customer_id=? AND id=?", customerId, id);
        } else {
            ensureDefault(customerId);
        }
        return addresses(customerId);
    }

    @Transactional
    public List<SavedAddress> removeAddress(UUID customerId, UUID id) {
        lockOwner(customerId);
        requireAddress(jdbc.update("DELETE FROM customer_addresses WHERE customer_id=? AND id=?", customerId, id));
        ensureDefault(customerId);
        return addresses(customerId);
    }

    @Transactional
    public List<SavedAddress> makeDefault(UUID customerId, UUID id) {
        lockOwner(customerId);
        jdbc.update("UPDATE customer_addresses SET is_default=false WHERE customer_id=? AND is_default", customerId);
        requireAddress(jdbc.update("UPDATE customer_addresses SET is_default=true WHERE customer_id=? AND id=?", customerId, id));
        return addresses(customerId);
    }

    private void lockOwner(UUID customerId) {
        if (jdbc.queryForList("SELECT id FROM users WHERE id=? FOR UPDATE", UUID.class, customerId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
    }

    private void ensureDefault(UUID customerId) {
        jdbc.update("""
                UPDATE customer_addresses SET is_default=true
                WHERE id=(SELECT id FROM customer_addresses WHERE customer_id=? ORDER BY created_at,id LIMIT 1)
                AND NOT EXISTS (SELECT 1 FROM customer_addresses WHERE customer_id=? AND is_default)
                """, customerId, customerId);
    }

    private static void requireAddress(int count) {
        if (count != 1) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Saved address not found");
    }

    public record SavedAddress(UUID id, String label, ShippingAddress shipping, boolean isDefault) {}
}
