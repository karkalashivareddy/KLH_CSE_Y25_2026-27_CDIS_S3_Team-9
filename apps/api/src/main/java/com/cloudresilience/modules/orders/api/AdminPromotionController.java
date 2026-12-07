package com.cloudresilience.modules.orders.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Restricted administration for the existing demo promotion rules. */
@RestController
@RequestMapping("/api/v1/admin/promotions")
@PreAuthorize("hasRole('ADMIN')")
public class AdminPromotionController {
    public record PromotionView(UUID id, String code, String discountType, BigDecimal discountValue,
            String currency, BigDecimal minimumSubtotal, OffsetDateTime startsAt, OffsetDateTime endsAt,
            int maxRedemptions, int maxPerCustomer, boolean active, long redemptions, OffsetDateTime createdAt) {}

    public record CreatePromotionRequest(
            @NotBlank @Size(min = 3, max = 32) @Pattern(regexp = "[A-Za-z0-9_-]+") String code,
            @NotNull DiscountType discountType,
            @NotNull @DecimalMin(value = "0.01") @Digits(integer = 12, fraction = 2) BigDecimal discountValue,
            @Pattern(regexp = "[A-Za-z]{3}") String currency,
            @NotNull @DecimalMin(value = "0.00") @Digits(integer = 12, fraction = 2) BigDecimal minimumSubtotal,
            @NotNull OffsetDateTime startsAt,
            @NotNull OffsetDateTime endsAt,
            @Min(1) @Max(10000000) int maxRedemptions,
            @Min(1) @Max(10000000) int maxPerCustomer) {}

    public record ActiveRequest(@NotNull Boolean active) {}
    public enum DiscountType { PERCENTAGE, FIXED }

    private final JdbcTemplate jdbc;

    public AdminPromotionController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @GetMapping
    public List<PromotionView> list() {
        return jdbc.query("""
                SELECT p.id,p.code,p.discount_type,p.discount_value,p.currency,p.minimum_subtotal,
                       p.starts_at,p.ends_at,p.max_redemptions,p.max_per_customer,p.active,p.created_at,
                       count(r.id) FILTER (WHERE r.status IN ('RESERVED','REDEEMED')) AS redemptions
                FROM promotions p LEFT JOIN promotion_redemptions r ON r.promotion_id=p.id
                GROUP BY p.id ORDER BY p.created_at DESC,p.code
                """, (rs, row) -> new PromotionView(rs.getObject("id", UUID.class), rs.getString("code"),
                rs.getString("discount_type"), rs.getBigDecimal("discount_value"), trimCurrency(rs.getString("currency")),
                rs.getBigDecimal("minimum_subtotal"), rs.getObject("starts_at", OffsetDateTime.class),
                rs.getObject("ends_at", OffsetDateTime.class), rs.getInt("max_redemptions"),
                rs.getInt("max_per_customer"), rs.getBoolean("active"), rs.getLong("redemptions"),
                rs.getObject("created_at", OffsetDateTime.class)));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public PromotionView create(@Valid @RequestBody CreatePromotionRequest request) {
        String code = request.code().strip().toUpperCase(Locale.ROOT);
        String currency = request.currency() == null || request.currency().isBlank()
                ? null : request.currency().strip().toUpperCase(Locale.ROOT);
        if (request.startsAt().compareTo(request.endsAt()) >= 0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Promotion end must be later than its start.");
        if (request.discountType() == DiscountType.PERCENTAGE) {
            if (request.discountValue().compareTo(new BigDecimal("100")) > 0 || currency != null)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Percentage discounts must be at most 100 and cannot specify a currency.");
        } else if (currency == null || !currency.matches("[A-Z]{3}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fixed discounts require a three-letter currency.");
        }

        UUID id = UUID.randomUUID();
        try {
            jdbc.update("""
                    INSERT INTO promotions(id,code,discount_type,discount_value,currency,minimum_subtotal,
                        starts_at,ends_at,max_redemptions,max_per_customer,active)
                    VALUES(?,?,?,?,?,?,?,?,?,?,TRUE)
                    """, id, code, request.discountType().name(), request.discountValue(), currency,
                    request.minimumSubtotal(), request.startsAt(), request.endsAt(),
                    request.maxRedemptions(), request.maxPerCustomer());
        } catch (org.springframework.dao.DuplicateKeyException duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A promotion with this code already exists.");
        }
        return byId(id);
    }

    @PatchMapping("/{id}/active")
    @Transactional
    public PromotionView setActive(@PathVariable UUID id, @Valid @RequestBody ActiveRequest request) {
        int updated = jdbc.update("UPDATE promotions SET active=? WHERE id=?", request.active(), id);
        if (updated == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Promotion not found.");
        return byId(id);
    }

    private PromotionView byId(UUID id) {
        return jdbc.query("""
                SELECT p.id,p.code,p.discount_type,p.discount_value,p.currency,p.minimum_subtotal,
                       p.starts_at,p.ends_at,p.max_redemptions,p.max_per_customer,p.active,p.created_at,
                       count(r.id) FILTER (WHERE r.status IN ('RESERVED','REDEEMED')) AS redemptions
                FROM promotions p LEFT JOIN promotion_redemptions r ON r.promotion_id=p.id
                WHERE p.id=? GROUP BY p.id
                """, (rs, row) -> new PromotionView(rs.getObject("id", UUID.class), rs.getString("code"),
                rs.getString("discount_type"), rs.getBigDecimal("discount_value"), trimCurrency(rs.getString("currency")),
                rs.getBigDecimal("minimum_subtotal"), rs.getObject("starts_at", OffsetDateTime.class),
                rs.getObject("ends_at", OffsetDateTime.class), rs.getInt("max_redemptions"),
                rs.getInt("max_per_customer"), rs.getBoolean("active"), rs.getLong("redemptions"),
                rs.getObject("created_at", OffsetDateTime.class)), id).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Promotion not found."));
    }

    private static String trimCurrency(String currency) { return currency == null ? null : currency.trim(); }
}
