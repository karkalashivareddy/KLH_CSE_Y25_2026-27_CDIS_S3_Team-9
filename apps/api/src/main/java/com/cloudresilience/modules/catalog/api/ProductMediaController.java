package com.cloudresilience.modules.catalog.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
public class ProductMediaController {
    public record MediaInput(
            @NotBlank @Size(max = 2048) String src,
            @NotBlank @Size(max = 500) String alt,
            @Min(1) @Max(20000) int width,
            @Min(1) @Max(20000) int height,
            @NotBlank @Pattern(regexp = "front|side|detail|lifestyle") String view,
            @NotBlank @Size(max = 500) String source,
            @NotBlank @Size(max = 300) String license,
            @NotBlank @Pattern(regexp = "original-generated|licensed-representative|verified-manufacturer") String classification) {}

    public record ReplaceMediaRequest(@NotNull @Size(max = 30) List<@Valid MediaInput> assets) {}

    private final JdbcTemplate jdbc;

    public ProductMediaController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @GetMapping("/products/{productId}/media")
    public List<Map<String, Object>> publicMedia(@PathVariable UUID productId) {
        requireProduct(productId, false);
        return list(productId);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/products/{productId}/media")
    public List<Map<String, Object>> adminMedia(@PathVariable UUID productId) {
        requireProduct(productId, true);
        return list(productId);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/admin/products/{productId}/media")
    @ResponseStatus(HttpStatus.OK)
    @Transactional
    public List<Map<String, Object>> replaceMedia(@PathVariable UUID productId,
            @Valid @RequestBody ReplaceMediaRequest request) {
        requireProduct(productId, true);
        var normalized = request.assets().stream().map(asset -> {
            validateMediaLocation(asset.src(), productId);
            return new MediaInput(asset.src().trim(), asset.alt().trim(), asset.width(), asset.height(), asset.view(),
                    asset.source().trim(), asset.license().trim(), asset.classification());
        }).toList();
        long uniqueSources = normalized.stream().map(MediaInput::src).distinct().count();
        if (uniqueSources != normalized.size())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A product gallery cannot contain a duplicate image URL");

        jdbc.update("DELETE FROM product_media_assets WHERE product_id=?", productId);
        for (int position = 0; position < normalized.size(); position++) {
            MediaInput asset = normalized.get(position);
            jdbc.update("""
                    INSERT INTO product_media_assets(id,product_id,src,alt,width,height,view_type,source,license,classification,position)
                    VALUES(?,?,?,?,?,?,?,?,?,?,?)
                    """, UUID.randomUUID(), productId, asset.src(), asset.alt(), asset.width(), asset.height(),
                    asset.view(), asset.source(), asset.license(), asset.classification(), position);
        }
        return list(productId);
    }

    private List<Map<String, Object>> list(UUID productId) {
        return jdbc.queryForList("""
                SELECT id,product_id,src,alt,width,height,view_type AS view,source,license,classification,position
                FROM product_media_assets WHERE product_id=? ORDER BY position,id
                """, productId);
    }

    private void requireProduct(UUID productId, boolean includeUnpublished) {
        String visibility = includeUnpublished ? "" : " AND p.status='ACTIVE' AND c.active";
        if (jdbc.query("SELECT p.id FROM products p JOIN categories c ON c.id=p.category_id WHERE p.id=?" + visibility,
                (rs, row) -> rs.getObject(1), productId).isEmpty())
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    private void validateMediaLocation(String value, UUID productId) {
        String candidate = value.trim();
        var localPath = java.util.regex.Pattern.compile("^/images/products/gallery/([A-Z0-9-]+)-(front|side|detail|lifestyle)\\.webp$").matcher(candidate);
        if (localPath.matches()) {
            String sku = jdbc.queryForObject("SELECT sku FROM products WHERE id=?", String.class, productId);
            if (localPath.group(1).equals(sku)) return;
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A local gallery path must match the selected product SKU");
        }
        try {
            URI uri = URI.create(candidate);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null
                    || uri.getFragment() != null)
                throw new IllegalArgumentException();
        } catch (IllegalArgumentException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Media must use HTTPS without credentials or fragments, or a same-origin approved gallery WebP path", error);
        }
    }
}
