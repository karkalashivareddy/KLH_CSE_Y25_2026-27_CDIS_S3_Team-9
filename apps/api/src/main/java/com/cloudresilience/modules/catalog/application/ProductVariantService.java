package com.cloudresilience.modules.catalog.application;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Explicit mappings only; catalog siblings are never inferred to be variants. */
@Service
public class ProductVariantService {
    public record Variant(UUID id, String sku, String name, BigDecimal price, String currency,
            String imageUrl, long availableQuantity, Map<String, String> options) {}
    public record VariantGroup(UUID groupProductId, boolean configured, List<Variant> variants) {}
    public record Member(UUID productId, Map<String, String> options) {}

    private static final TypeReference<Map<String, String>> OPTIONS_TYPE = new TypeReference<>() {};
    private static final ObjectMapper JSON = new ObjectMapper();
    private final JdbcTemplate jdbc;

    public ProductVariantService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional(readOnly = true)
    public VariantGroup getGroup(UUID productId) {
        requireActiveProduct(productId);
        List<UUID> groupIds = jdbc.query("SELECT group_product_id FROM product_variants WHERE product_id=?",
                (rs, row) -> rs.getObject(1, UUID.class), productId);
        if (groupIds.isEmpty())
            return new VariantGroup(productId, false, List.of(readVariant(productId, Map.of())));

        UUID groupId = groupIds.getFirst();
        requireActiveProduct(groupId);
        List<Variant> variants = jdbc.query("""
                SELECT p.id,p.sku,p.name,p.price,p.currency,p.image_url,
                       COALESCE(i.quantity_on_hand-i.quantity_reserved,0) AS available_quantity,
                       v.options::text AS options_json
                FROM product_variants v
                JOIN products p ON p.id=v.product_id
                JOIN categories c ON c.id=p.category_id
                LEFT JOIN inventory i ON i.product_id=p.id
                WHERE v.group_product_id=? AND p.status='ACTIVE' AND c.active
                ORDER BY p.id
                """, (rs, row) -> mapVariant(rs.getObject("id", UUID.class), rs.getString("sku"),
                        rs.getString("name"), rs.getBigDecimal("price"), rs.getString("currency"),
                        rs.getString("image_url"), rs.getLong("available_quantity"),
                        readOptions(rs.getString("options_json"))), groupId);
        if (variants.stream().noneMatch(variant -> variant.id().equals(productId)))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product variant is unavailable.");
        return new VariantGroup(groupId, true, variants);
    }

    @Transactional
    public VariantGroup configure(UUID groupProductId, List<Member> requested) {
        if (requested == null || requested.size() < 2 || requested.size() > 24)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A variant group must contain 2 to 24 products.");

        Set<UUID> ids = new HashSet<>();
        Set<String> optionCombinations = new HashSet<>();
        boolean hasGroupProduct = false;
        for (Member member : requested) {
            if (member == null || member.productId() == null || !ids.add(member.productId()))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Variant products must have distinct product IDs.");
            if (member.productId().equals(groupProductId)) hasGroupProduct = true;
            validateOptions(member.options());
            String combination = member.options().entrySet().stream()
                    .sorted(Map.Entry.comparingByKey())
                    .map(entry -> entry.getKey().toLowerCase() + "=" + entry.getValue().strip().toLowerCase())
                    .reduce((left, right) -> left + "\u001f" + right).orElse("");
            if (!optionCombinations.add(combination))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Each variant must have a unique option combination.");
        }
        if (!hasGroupProduct)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The group product must be included as one variant.");

        List<Map<String, Object>> lockedProducts = new java.util.ArrayList<>();
        for (UUID id : ids.stream().sorted().toList()) {
            lockedProducts.addAll(jdbc.queryForList("""
                    SELECT p.id,p.category_id,p.status,c.active AS category_active
                    FROM products p JOIN categories c ON c.id=p.category_id
                    WHERE p.id=? FOR UPDATE OF p
                    """, id));
        }
        if (lockedProducts.size() != ids.size())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Every variant must reference an existing product.");
        UUID categoryId = (UUID) lockedProducts.getFirst().get("category_id");
        for (Map<String, Object> product : lockedProducts) {
            if (!"ACTIVE".equals(product.get("status")) || !Boolean.TRUE.equals(product.get("category_active")))
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Only active products in active categories can be variants.");
            if (!categoryId.equals(product.get("category_id")))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "All variants must belong to the same category.");
        }

        List<UUID> parentGroups = jdbc.query("SELECT group_product_id FROM product_variants WHERE product_id=?",
                (rs, row) -> rs.getObject(1, UUID.class), groupProductId);
        if (!parentGroups.isEmpty() && !parentGroups.getFirst().equals(groupProductId))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A variant cannot also be a member of another group.");
        for (UUID id : ids) {
            if (!id.equals(groupProductId) && jdbc.queryForObject(
                    "SELECT EXISTS(SELECT 1 FROM product_variant_groups WHERE group_product_id=?)", Boolean.class, id))
                throw new ResponseStatusException(HttpStatus.CONFLICT, "A variant group cannot be nested inside another group.");
            List<UUID> existingGroups = jdbc.query("SELECT group_product_id FROM product_variants WHERE product_id=?",
                    (rs, row) -> rs.getObject(1, UUID.class), id);
            if (!existingGroups.isEmpty() && !existingGroups.getFirst().equals(groupProductId))
                throw new ResponseStatusException(HttpStatus.CONFLICT, "A product is already assigned to another variant group.");
        }

        try {
            jdbc.update("INSERT INTO product_variant_groups(group_product_id) VALUES(?) ON CONFLICT DO NOTHING", groupProductId);
            jdbc.update("DELETE FROM product_variants WHERE group_product_id=?", groupProductId);
            for (Member member : requested) {
                jdbc.update("INSERT INTO product_variants(group_product_id,product_id,options) VALUES(?,?,?::jsonb)",
                        groupProductId, member.productId(), JSON.writeValueAsString(member.options()));
            }
        } catch (DataIntegrityViolationException failure) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A product was concurrently assigned to another variant group.", failure);
        } catch (com.fasterxml.jackson.core.JsonProcessingException failure) {
            throw new IllegalStateException("Validated variant options could not be serialized.", failure);
        }
        return getGroup(groupProductId);
    }

    @Transactional
    public void removeGroup(UUID groupProductId) {
        int removed = jdbc.update("DELETE FROM product_variant_groups WHERE group_product_id=?", groupProductId);
        if (removed == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Variant group not found.");
    }

    private Variant readVariant(UUID id, Map<String, String> options) {
        return jdbc.query("""
                SELECT p.id,p.sku,p.name,p.price,p.currency,p.image_url,
                       COALESCE(i.quantity_on_hand-i.quantity_reserved,0) AS available_quantity
                FROM products p JOIN categories c ON c.id=p.category_id
                LEFT JOIN inventory i ON i.product_id=p.id
                WHERE p.id=? AND p.status='ACTIVE' AND c.active
                """, (rs, row) -> mapVariant(rs.getObject("id", UUID.class), rs.getString("sku"),
                        rs.getString("name"), rs.getBigDecimal("price"), rs.getString("currency"),
                        rs.getString("image_url"), rs.getLong("available_quantity"), options), id)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found."));
    }

    private void requireActiveProduct(UUID id) {
        if (jdbc.query("SELECT p.id FROM products p JOIN categories c ON c.id=p.category_id "
                + "WHERE p.id=? AND p.status='ACTIVE' AND c.active", (rs, row) -> rs.getObject(1, UUID.class), id).isEmpty())
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found.");
    }

    private void validateOptions(Map<String, String> options) {
        if (options == null || options.isEmpty() || options.size() > 8)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Each variant needs 1 to 8 explicit options.");
        options.forEach((key, value) -> {
            if (key == null || !key.matches("[a-z][a-z0-9_-]{0,39}") || value == null || value.isBlank() || value.length() > 80)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Variant option keys and values are invalid.");
        });
    }

    private Map<String, String> readOptions(String json) {
        try { return JSON.readValue(json, OPTIONS_TYPE); }
        catch (com.fasterxml.jackson.core.JsonProcessingException failure) {
            throw new IllegalStateException("Stored variant option JSON is invalid.", failure);
        }
    }

    private static Variant mapVariant(UUID id, String sku, String name, BigDecimal price, String currency,
            String imageUrl, long availableQuantity, Map<String, String> options) {
        return new Variant(id, sku, name, price, currency, imageUrl, availableQuantity, options);
    }
}
