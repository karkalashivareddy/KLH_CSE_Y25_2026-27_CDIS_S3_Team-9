package com.cloudresilience.modules.catalog.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;

@RestController
@RequestMapping("/api/v1")
public class CatalogController {
    private final JdbcTemplate jdbc;
    public CatalogController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record CategoryInput(@NotBlank @Size(max=120) String name, @NotBlank @Size(max=140) @Pattern(regexp="[a-z0-9]+(-[a-z0-9]+)*") String slug, @Size(max=1000) String description, Boolean active, UUID parentCategoryId) {}
    public record ProductInput(@NotBlank @Size(max=64) String sku, @NotBlank @Size(max=180) String name, @NotBlank @Size(max=200) @Pattern(regexp="[a-z0-9]+(-[a-z0-9]+)*") String slug, @Size(max=500) String shortDescription, @Size(max=10000) String description, @NotNull @DecimalMin("0.01") @Digits(integer=10,fraction=2) BigDecimal price, @NotNull UUID categoryId, @Size(max=2048) String imageUrl) {}
    public record StatusInput(@NotBlank String status) {}
    public record PageResult<T>(List<T> content, int page, int size, long totalElements, int totalPages) {}

    public record CategoryNode(UUID id, String name, String slug, String description, boolean active,
                               UUID parentCategoryId, List<CategoryNode> children) {}

    @GetMapping("/categories/roots")
    List<Map<String,Object>> rootCategories() { return jdbc.queryForList("SELECT id,name,slug,description,active,parent_category_id,created_at,updated_at FROM categories WHERE active AND parent_category_id IS NULL ORDER BY lower(name),id"); }
    @GetMapping("/categories/{id}/children")
    List<Map<String,Object>> childCategories(@PathVariable UUID id) {
        if (jdbc.query("SELECT id FROM categories WHERE id=? AND active", (rs, n) -> rs.getObject(1), id).isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found");
        return jdbc.queryForList("SELECT id,name,slug,description,active,parent_category_id,created_at,updated_at FROM categories WHERE active AND parent_category_id=? ORDER BY lower(name),id", id);
    }
    @GetMapping("/categories/tree")
    List<CategoryNode> categoryTree() {
        var rows = jdbc.queryForList("SELECT id,name,slug,description,active,parent_category_id FROM categories WHERE active ORDER BY lower(name),id");
        var children = new java.util.HashMap<UUID, List<Map<String,Object>>>();
        for (var row : rows) {
            Object parent = row.get("parent_category_id");
            if (parent instanceof UUID parentId) children.computeIfAbsent(parentId, ignored -> new java.util.ArrayList<>()).add(row);
        }
        return rows.stream().filter(row -> row.get("parent_category_id") == null).map(row -> categoryNode(row, children)).toList();
    }
    private CategoryNode categoryNode(Map<String,Object> row, Map<UUID,List<Map<String,Object>>> children) {
        UUID id = (UUID) row.get("id");
        return new CategoryNode(id, (String) row.get("name"), (String) row.get("slug"), (String) row.get("description"),
                Boolean.TRUE.equals(row.get("active")), (UUID) row.get("parent_category_id"),
                children.getOrDefault(id, List.of()).stream().map(child -> categoryNode(child, children)).toList());
    }

    @GetMapping("/categories")
    List<Map<String,Object>> categories() { return jdbc.queryForList("WITH RECURSIVE category_tree AS (SELECT c.id,c.name,c.slug,c.description,c.active,c.parent_category_id,c.created_at,c.updated_at,ARRAY[lower(c.name)] AS sort_path FROM categories c WHERE c.parent_category_id IS NULL UNION ALL SELECT c.id,c.name,c.slug,c.description,c.active,c.parent_category_id,c.created_at,c.updated_at,p.sort_path || lower(c.name) FROM categories c JOIN category_tree p ON p.id=c.parent_category_id) SELECT id,name,slug,description,active,parent_category_id,created_at,updated_at FROM category_tree WHERE active ORDER BY sort_path,id"); }
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/categories")
    List<Map<String,Object>> adminCategories() { return jdbc.queryForList("WITH RECURSIVE category_tree AS (SELECT c.id,c.name,c.slug,c.description,c.active,c.parent_category_id,c.created_at,c.updated_at,ARRAY[lower(c.name)] AS sort_path FROM categories c WHERE c.parent_category_id IS NULL UNION ALL SELECT c.id,c.name,c.slug,c.description,c.active,c.parent_category_id,c.created_at,c.updated_at,p.sort_path || lower(c.name) FROM categories c JOIN category_tree p ON p.id=c.parent_category_id) SELECT id,name,slug,description,active,parent_category_id,created_at,updated_at FROM category_tree ORDER BY sort_path,id"); }
    @GetMapping("/categories/{id}")
    Map<String,Object> category(@PathVariable UUID id) { return jdbc.query("SELECT id,name,slug,description,active,parent_category_id,created_at,updated_at FROM categories WHERE id=? AND active", (rs, n) -> row(rs), id).stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND)); }
    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/admin/categories") @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    Map<String,Object> createCategory(@Valid @RequestBody CategoryInput input) {
        lockCategoryHierarchy();
        boolean active = input.active() == null || input.active();
        validateCategoryParent(null, input.parentCategoryId(), active);
        var id=UUID.randomUUID(); jdbc.update("INSERT INTO categories(id,name,slug,description,active,parent_category_id) VALUES(?,?,?,?,?,?)",id,input.name().trim(),input.slug(),input.description(),active,input.parentCategoryId()); return jdbc.queryForMap("SELECT id,name,slug,description,active,parent_category_id,created_at,updated_at FROM categories WHERE id=?",id);
    }
    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/admin/categories/{id}")
    @Transactional
    Map<String,Object> updateCategory(@PathVariable UUID id,@Valid @RequestBody CategoryInput input) {
        lockCategoryHierarchy();
        boolean active = input.active() == null || input.active();
        validateCategoryParent(id, input.parentCategoryId(), active);
        if (jdbc.update("UPDATE categories SET name=?,slug=?,description=?,active=?,parent_category_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",input.name().trim(),input.slug(),input.description(),active,input.parentCategoryId(),id)==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return jdbc.queryForMap("SELECT id,name,slug,description,active,parent_category_id,created_at,updated_at FROM categories WHERE id=?",id);
    }

    private void validateCategoryParent(UUID categoryId, UUID parentId, boolean active) {
        if (categoryId != null && jdbc.queryForObject("SELECT count(*) FROM categories WHERE id=?", Integer.class, categoryId) == 0)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found");
        if (categoryId != null && !active && jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM categories WHERE parent_category_id=? AND active)", Boolean.class, categoryId))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Active child categories must be disabled or moved before this category");
        if (parentId == null) return;
        if (parentId.equals(categoryId)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A category cannot be its own parent");
        Boolean parentActive = jdbc.query("SELECT active FROM categories WHERE id=?", rs -> rs.next() ? rs.getBoolean(1) : null, parentId);
        if (parentActive == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Parent category not found");
        if (active && !parentActive) throw new ResponseStatusException(HttpStatus.CONFLICT, "An active category requires an active parent");
        if (categoryId != null) {
            Boolean cycle = jdbc.queryForObject("""
                    WITH RECURSIVE parent_chain(id,parent_category_id) AS (
                        SELECT id,parent_category_id FROM categories WHERE id=?
                        UNION ALL
                        SELECT c.id,c.parent_category_id FROM categories c JOIN parent_chain p ON c.id=p.parent_category_id
                    ) SELECT EXISTS(SELECT 1 FROM parent_chain WHERE id=?)
                    """, Boolean.class, parentId, categoryId);
            if (Boolean.TRUE.equals(cycle)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Category move would create a hierarchy cycle");
        }
    }

    private void lockCategoryHierarchy() {
        jdbc.execute("SELECT pg_advisory_xact_lock(hashtext('cloudresilience-category-hierarchy')::bigint)");
    }

    @GetMapping("/products")
    PageResult<Map<String,Object>> products(@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size,@RequestParam(defaultValue="name") String sort,@RequestParam(defaultValue="asc") String direction,@RequestParam(required=false) UUID categoryId,@RequestParam(required=false) @Size(max=100) String q,
            @RequestParam(required=false) @DecimalMin("0") @Digits(integer=10,fraction=2) BigDecimal minPrice,
            @RequestParam(required=false) @DecimalMin("0") @Digits(integer=10,fraction=2) BigDecimal maxPrice,
            @RequestParam(defaultValue="false") boolean availableOnly) {
        return list(page,size,sort,direction,categoryId,q,minPrice,maxPrice,availableOnly,false,null);
    }
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/products")
    PageResult<Map<String,Object>> adminProducts(@RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size, @RequestParam(defaultValue="createdAt") String sort,
            @RequestParam(defaultValue="desc") String direction, @RequestParam(required=false) UUID categoryId,
            @RequestParam(required=false) @Size(max=100) String q, @RequestParam(required=false) String status) {
        return list(page,size,sort,direction,categoryId,q,null,null,false,true,status);
    }

    private PageResult<Map<String,Object>> list(int page,int size,String sort,String direction,UUID categoryId,
            String q,BigDecimal minPrice,BigDecimal maxPrice,boolean availableOnly,boolean admin,String status) {
        if(page<0||size<1||size>100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid pagination");
        var columns=Map.of("name","p.name","sku","p.sku","price","p.price","createdAt","p.created_at"); String column=columns.get(sort);
        if(column==null||!(direction.equalsIgnoreCase("asc")||direction.equalsIgnoreCase("desc"))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Unsupported sort");
        StringBuilder filter=new StringBuilder(admin ? "" : " AND c.active AND p.status='ACTIVE'"); var args=new java.util.ArrayList<Object>();
        if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Minimum price exceeds maximum price");
        if (minPrice != null) { filter.append(" AND p.price >= ?"); args.add(minPrice); }
        if (maxPrice != null) { filter.append(" AND p.price <= ?"); args.add(maxPrice); }
        if (availableOnly) filter.append(" AND i.quantity_on_hand > i.quantity_reserved");
        if(categoryId!=null){filter.append(" AND p.category_id IN (WITH RECURSIVE category_scope(id) AS (SELECT id FROM categories WHERE id=? UNION ALL SELECT child.id FROM categories child JOIN category_scope parent ON child.parent_category_id=parent.id) SELECT id FROM category_scope)");args.add(categoryId);}
        if(q!=null&&!q.isBlank()) { String pattern="%"+q.replace("\\","\\\\").replace("%","\\%").replace("_","\\_")+"%"; filter.append(" AND (lower(p.name) LIKE lower(?) ESCAPE '\\' OR lower(p.sku) LIKE lower(?) ESCAPE '\\')");args.add(pattern);args.add(pattern); }
        if (status != null) {
            if (!java.util.Set.of("ACTIVE","ARCHIVED","DRAFT").contains(status))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid status");
            filter.append(" AND p.status=?"); args.add(status);
        }
        String where=" WHERE TRUE"+filter;
        long count=jdbc.queryForObject("SELECT count(*) FROM products p JOIN categories c ON c.id=p.category_id LEFT JOIN inventory i ON i.product_id=p.id"+where,args.toArray(),Long.class);
        String sql="SELECT p.id,p.sku,p.name,p.slug,p.short_description,p.description,p.price,p.currency,p.category_id,c.name category_name,p.image_url,p.status,p.created_at,p.updated_at,COALESCE(i.quantity_on_hand-i.quantity_reserved,0) available_quantity FROM products p JOIN categories c ON c.id=p.category_id LEFT JOIN inventory i ON i.product_id=p.id"+where+" ORDER BY "+column+" "+direction.toUpperCase()+",p.id ASC LIMIT ? OFFSET ?";
        args.add(size); args.add((long)page*size);
        List<Map<String,Object>> content=jdbc.queryForList(sql,args.toArray()); return new PageResult<>(content,page,size,count,(int)((count+size-1)/size));
    }
    @GetMapping("/products/{id}") Map<String,Object> product(@PathVariable UUID id) { return publicProduct(id); }
    @GetMapping("/products/{id}/availability") Map<String,Object> availability(@PathVariable UUID id) {
        var row=jdbc.queryForList("SELECT p.id,COALESCE(i.quantity_on_hand-i.quantity_reserved,0) available_quantity FROM products p JOIN categories c ON c.id=p.category_id LEFT JOIN inventory i ON i.product_id=p.id WHERE p.id=? AND p.status='ACTIVE' AND c.active",id);
        return row.stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/admin/products") @ResponseStatus(HttpStatus.CREATED)
    Map<String,Object> createProduct(@Valid @RequestBody ProductInput in) {
        validateImage(in.imageUrl()); requireActiveCategory(in.categoryId()); UUID id=UUID.randomUUID();
        jdbc.update("INSERT INTO products(id,sku,name,slug,short_description,description,price,category_id,image_url) VALUES(?,?,?,?,?,?,?,?,?)",id,in.sku().trim().toUpperCase(),in.name().trim(),in.slug(),in.shortDescription(),in.description(),in.price(),in.categoryId(),in.imageUrl());
        return adminProduct(id);
    }
    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/admin/products/{id}") Map<String,Object> updateProduct(@PathVariable UUID id,@Valid @RequestBody ProductInput in) {
        validateImage(in.imageUrl()); requireActiveCategory(in.categoryId());
        String currentSku = jdbc.query("SELECT sku FROM products WHERE id=?", rs -> rs.next() ? rs.getString(1) : null, id);
        if (currentSku == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        String requestedSku = in.sku().trim().toUpperCase(java.util.Locale.ROOT);
        if (!currentSku.equals(requestedSku)) throw new ResponseStatusException(HttpStatus.CONFLICT, "A product SKU is immutable after creation");
        jdbc.update("UPDATE products SET name=?,slug=?,short_description=?,description=?,price=?,category_id=?,image_url=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",in.name().trim(),in.slug(),in.shortDescription(),in.description(),in.price(),in.categoryId(),in.imageUrl(),id);
        return adminProduct(id);
    }
    @PreAuthorize("hasRole('ADMIN')")
    @PatchMapping("/admin/products/{id}/status") Map<String,Object> status(@PathVariable UUID id,@Valid @RequestBody StatusInput in) {
        if(!List.of("DRAFT","ACTIVE","ARCHIVED").contains(in.status())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid status");
        String current=jdbc.query("SELECT status FROM products WHERE id=?",rs->rs.next()?rs.getString(1):null,id); if(current==null)throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        boolean allowed=current.equals(in.status()) || current.equals("DRAFT")&&List.of("ACTIVE","ARCHIVED").contains(in.status()) || current.equals("ACTIVE")&&in.status().equals("ARCHIVED") || current.equals("ARCHIVED")&&in.status().equals("ACTIVE");
        if(!allowed)throw new ResponseStatusException(HttpStatus.CONFLICT,"Unsupported product status transition");
        if(in.status().equals("ACTIVE")&&jdbc.queryForObject("SELECT active FROM categories WHERE id=(SELECT category_id FROM products WHERE id=?)",Boolean.class,id)!=Boolean.TRUE)throw new ResponseStatusException(HttpStatus.CONFLICT,"Active category required to publish product");
        jdbc.update("UPDATE products SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",in.status(),id); return adminProduct(id);
    }
    private Map<String,Object> publicProduct(UUID id) {
        var rows=jdbc.queryForList("SELECT p.id,p.sku,p.name,p.slug,p.short_description,p.description,p.price,p.currency,p.category_id,c.name category_name,p.image_url,p.status,p.created_at,p.updated_at,COALESCE(i.quantity_on_hand-i.quantity_reserved,0) available_quantity FROM products p JOIN categories c ON c.id=p.category_id LEFT JOIN inventory i ON i.product_id=p.id WHERE p.id=? AND p.status='ACTIVE' AND c.active",id);
        return rows.stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
    private Map<String,Object> adminProduct(UUID id) { return jdbc.queryForMap("SELECT * FROM products WHERE id=?",id); }
    private void validateImage(String url) { if(url!=null) { try { URI uri=URI.create(url); if(!"https".equalsIgnoreCase(uri.getScheme())||uri.getHost()==null||uri.getUserInfo()!=null) throw new IllegalArgumentException(); } catch(IllegalArgumentException e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Image URL must be an HTTPS URL",e); } } }
    private void requireActiveCategory(UUID id) { if(jdbc.query("SELECT id FROM categories WHERE id=? AND active",(rs,n)->rs.getObject(1),id).isEmpty())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"An active category is required"); }
    private Map<String,Object> row(java.sql.ResultSet rs) throws java.sql.SQLException { var m=new java.util.LinkedHashMap<String,Object>(); for(int i=1;i<=rs.getMetaData().getColumnCount();i++)m.put(rs.getMetaData().getColumnLabel(i),rs.getObject(i));return m; }
}
