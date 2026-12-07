package com.cloudresilience.modules.catalog.application;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ProductCollectionService {
    public record CollectionSummary(UUID id, String slug, String title, String description, int displayOrder,
            long productCount, String coverSku, String coverName) {}
    public record CollectionProduct(UUID id, String sku, String name, String slug, String short_description,
            BigDecimal price, String currency, UUID category_id, String category_name, String image_url,
            long available_quantity) {}
    public record CollectionDetail(UUID id, String slug, String title, String description, int displayOrder,
            long productCount, List<CollectionProduct> products) {}
    public record CollectionInput(String slug, String title, String description, boolean active,
            int displayOrder, List<UUID> productIds) {}

    private final JdbcTemplate jdbc;

    public ProductCollectionService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public List<CollectionSummary> publicCollections() {
        return jdbc.query("""
                SELECT pc.id,pc.slug,pc.title,pc.description,pc.display_order,
                       count(c.id) product_count, cover.sku cover_sku, cover.name cover_name
                FROM product_collections pc
                LEFT JOIN product_collection_items pci ON pci.collection_id=pc.id
                LEFT JOIN products p ON p.id=pci.product_id AND p.status='ACTIVE'
                LEFT JOIN categories c ON c.id=p.category_id AND c.active
                LEFT JOIN LATERAL (SELECT p2.sku,p2.name FROM product_collection_items pci2
                    JOIN products p2 ON p2.id=pci2.product_id AND p2.status='ACTIVE'
                    JOIN categories c2 ON c2.id=p2.category_id AND c2.active
                    WHERE pci2.collection_id=pc.id ORDER BY pci2.position,p2.name,p2.id LIMIT 1) cover ON TRUE
                WHERE pc.active
                GROUP BY pc.id,cover.sku,cover.name ORDER BY pc.display_order,pc.title,pc.id
                """, (rs, row) -> summary(rs));
    }

    public CollectionDetail publicCollection(String slug) { return detail(slug, true); }

    public List<CollectionSummary> adminCollections() {
        return jdbc.query("""
                SELECT pc.id,pc.slug,pc.title,pc.description,pc.display_order,count(c.id) product_count,
                       cover.sku cover_sku,cover.name cover_name
                FROM product_collections pc
                LEFT JOIN product_collection_items pci ON pci.collection_id=pc.id
                LEFT JOIN products p ON p.id=pci.product_id AND p.status='ACTIVE'
                LEFT JOIN categories c ON c.id=p.category_id AND c.active
                LEFT JOIN LATERAL (SELECT p2.sku,p2.name FROM product_collection_items pci2
                    JOIN products p2 ON p2.id=pci2.product_id AND p2.status='ACTIVE'
                    JOIN categories c2 ON c2.id=p2.category_id AND c2.active
                    WHERE pci2.collection_id=pc.id ORDER BY pci2.position,p2.name,p2.id LIMIT 1) cover ON TRUE
                GROUP BY pc.id,cover.sku,cover.name ORDER BY pc.display_order,pc.title,pc.id
                """, (rs, row) -> summary(rs));
    }

    private CollectionSummary summary(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new CollectionSummary(rs.getObject("id", UUID.class), rs.getString("slug"), rs.getString("title"),
                rs.getString("description"), rs.getInt("display_order"), rs.getLong("product_count"),
                rs.getString("cover_sku"), rs.getString("cover_name"));
    }

    public CollectionDetail adminCollection(UUID id) {
        String slug = jdbc.query("SELECT slug FROM product_collections WHERE id=?", (rs, row) -> rs.getString(1), id)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return detail(slug, false);
    }

    @Transactional
    public CollectionDetail create(CollectionInput input) {
        validate(input);
        ensureUniqueSlug(input.slug(), null);
        validatePublishedProducts(input.productIds());
        UUID id = UUID.randomUUID();
        try {
            jdbc.update("INSERT INTO product_collections(id,slug,title,description,active,display_order) VALUES(?,?,?,?,?,?)",
                    id, input.slug(), input.title().trim(), input.description().trim(), input.active(), input.displayOrder());
        } catch (DuplicateKeyException conflict) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A collection with that slug already exists", conflict);
        }
        replaceProducts(id, input.productIds());
        return adminCollection(id);
    }

    @Transactional
    public CollectionDetail update(UUID id, CollectionInput input) {
        validate(input);
        if (!exists(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        ensureUniqueSlug(input.slug(), id);
        validatePublishedProducts(input.productIds());
        try {
            jdbc.update("UPDATE product_collections SET slug=?,title=?,description=?,active=?,display_order=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",
                    input.slug(), input.title().trim(), input.description().trim(), input.active(), input.displayOrder(), id);
        } catch (DuplicateKeyException conflict) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A collection with that slug already exists", conflict);
        }
        replaceProducts(id, input.productIds());
        return adminCollection(id);
    }

    private CollectionDetail detail(String slug, boolean onlyPublic) {
        String visibility = onlyPublic ? " AND pc.active" : "";
        List<Map<String, Object>> headers = jdbc.queryForList("SELECT pc.id,pc.slug,pc.title,pc.description,pc.display_order FROM product_collections pc WHERE pc.slug=?" + visibility, slug);
        if (headers.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        Map<String, Object> header = headers.get(0);
        UUID id = (UUID) header.get("id");
        List<CollectionProduct> products = jdbc.query("""
                SELECT p.id,p.sku,p.name,p.slug,p.short_description,p.price,p.currency,p.category_id,
                       c.name category_name,p.image_url,COALESCE(i.quantity_on_hand-i.quantity_reserved,0) available_quantity
                FROM product_collection_items pci
                JOIN products p ON p.id=pci.product_id AND p.status='ACTIVE'
                JOIN categories c ON c.id=p.category_id AND c.active
                LEFT JOIN inventory i ON i.product_id=p.id
                WHERE pci.collection_id=?
                ORDER BY pci.position,p.name,p.id
                """, (rs, row) -> new CollectionProduct(rs.getObject("id", UUID.class), rs.getString("sku"),
                rs.getString("name"), rs.getString("slug"), rs.getString("short_description"), rs.getBigDecimal("price"),
                rs.getString("currency"), rs.getObject("category_id", UUID.class), rs.getString("category_name"),
                rs.getString("image_url"), rs.getLong("available_quantity")), id);
        return new CollectionDetail(id, (String) header.get("slug"), (String) header.get("title"),
                (String) header.get("description"), ((Number) header.get("display_order")).intValue(), products.size(), products);
    }

    private void validate(CollectionInput input) {
        if (input.displayOrder() < 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Display order cannot be negative");
        List<UUID> ids = input.productIds() == null ? List.of() : input.productIds();
        if (ids.size() > 100 || new HashSet<>(ids).size() != ids.size())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A collection must have at most 100 unique products");
    }

    private void validatePublishedProducts(List<UUID> ids) {
        if (ids == null || ids.isEmpty()) return;
        Set<UUID> requested = new HashSet<>(ids);
        String placeholders = String.join(",", java.util.Collections.nCopies(ids.size(), "?"));
        List<UUID> published = jdbc.queryForList("SELECT p.id FROM products p JOIN categories c ON c.id=p.category_id WHERE p.id IN (" + placeholders + ") AND p.status='ACTIVE' AND c.active", UUID.class, ids.toArray());
        if (published.size() != requested.size())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Collections can include only active products from active categories");
    }

    private void replaceProducts(UUID collectionId, List<UUID> productIds) {
        jdbc.update("DELETE FROM product_collection_items WHERE collection_id=?", collectionId);
        if (productIds == null) return;
        for (int position = 0; position < productIds.size(); position++)
            jdbc.update("INSERT INTO product_collection_items(collection_id,product_id,position) VALUES(?,?,?)",
                    collectionId, productIds.get(position), position);
    }

    private void ensureUniqueSlug(String slug, UUID excludingId) {
        Integer count = excludingId == null
                ? jdbc.queryForObject("SELECT count(*) FROM product_collections WHERE slug=?", Integer.class, slug)
                : jdbc.queryForObject("SELECT count(*) FROM product_collections WHERE slug=? AND id<>?", Integer.class, slug, excludingId);
        if (count != null && count > 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "A collection with that slug already exists");
    }

    private boolean exists(UUID id) { return Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM product_collections WHERE id=?)", Boolean.class, id)); }
}
