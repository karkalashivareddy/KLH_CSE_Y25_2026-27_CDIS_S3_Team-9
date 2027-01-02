package com.cloudresilience.modules.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.core.io.FileSystemResource;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(properties = {"app.messaging.enabled=false", "app.outbox.publisher.enabled=false"})
@Testcontainers(disabledWithoutDocker = true)
@EnabledIfSystemProperty(named = "runIntegrationTests", matches = "true")
class ProductCollectionSeedIdempotencyIntegrationTest {
    @Container static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17.7-alpine3.22");
    @Container static final GenericContainer<?> REDIS = new GenericContainer<>("redis:8.4.0-alpine3.22").withExposedPorts(6379);

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        properties.add("spring.datasource.username", POSTGRES::getUsername);
        properties.add("spring.datasource.password", POSTGRES::getPassword);
        properties.add("spring.session.store-type", () -> "redis");
        properties.add("spring.data.redis.host", REDIS::getHost);
        properties.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
    }

    @Autowired JdbcTemplate jdbc;

    @Test
    void rootSeedIsRepeatableAndPreservesEditorialEditsAndIntentionalInactiveRemovals() {
        runRootSeed();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM products WHERE status='ACTIVE'", Integer.class)).isEqualTo(300);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM product_collection_items", Integer.class)).isEqualTo(275);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM product_collections pc
                WHERE pc.active AND NOT EXISTS (
                    SELECT 1 FROM product_collection_items pci JOIN products p ON p.id=pci.product_id
                    WHERE pci.collection_id=pc.id AND p.status='ACTIVE' AND p.image_url IS NOT NULL AND btrim(p.image_url)<>''
                )
                """, Integer.class)).isZero();
        List<String> firstOrdering = orderingSnapshot();

        runRootSeed();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM products WHERE status='ACTIVE'", Integer.class)).isEqualTo(300);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM product_collection_items", Integer.class)).isEqualTo(275);
        assertThat(orderingSnapshot()).containsExactlyElementsOf(firstOrdering);

        UUID draftProduct = productIn("workspace-edit");
        UUID inactiveCategoryProduct = productIn("technology-edit");
        UUID curatedProduct = productIn("audio-experience");
        UUID inactiveCategory = jdbc.queryForObject("SELECT category_id FROM products WHERE id=?", UUID.class, inactiveCategoryProduct);
        int curatedPosition = jdbc.queryForObject("SELECT position FROM product_collection_items WHERE collection_id=(SELECT id FROM product_collections WHERE slug='audio-experience') AND product_id=?",
                Integer.class, curatedProduct);
        jdbc.update("UPDATE product_collection_items SET position=? WHERE collection_id=(SELECT id FROM product_collections WHERE slug='audio-experience') AND product_id=?",
                curatedPosition + 10_000, curatedProduct);
        jdbc.update("UPDATE products SET status='DRAFT' WHERE id=?", draftProduct);
        jdbc.update("UPDATE categories SET active=false WHERE id=?", inactiveCategory);
        jdbc.update("DELETE FROM product_collection_items WHERE collection_id=(SELECT id FROM product_collections WHERE slug='workspace-edit') AND product_id=?", draftProduct);
        jdbc.update("DELETE FROM product_collection_items WHERE collection_id=(SELECT id FROM product_collections WHERE slug='technology-edit') AND product_id=?", inactiveCategoryProduct);

        runRootSeed();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM product_collection_items", Integer.class)).isEqualTo(273);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM product_collection_items WHERE collection_id=(SELECT id FROM product_collections WHERE slug='workspace-edit') AND product_id=?",
                Integer.class, draftProduct)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM product_collection_items WHERE collection_id=(SELECT id FROM product_collections WHERE slug='technology-edit') AND product_id=?",
                Integer.class, inactiveCategoryProduct)).isZero();
        assertThat(jdbc.queryForObject("SELECT position FROM product_collection_items WHERE collection_id=(SELECT id FROM product_collections WHERE slug='audio-experience') AND product_id=?",
                Integer.class, curatedProduct)).isEqualTo(curatedPosition + 10_000);
    }

    private void runRootSeed() {
        Path root = Path.of(System.getProperty("user.dir")).toAbsolutePath();
        while (root != null && !Files.isRegularFile(root.resolve("scripts/seed-full-demo-catalog.sql"))) root = root.getParent();
        if (root == null) throw new IllegalStateException("Cannot locate root scripts/seed-full-demo-catalog.sql from test working directory.");
        new ResourceDatabasePopulator(new FileSystemResource(root.resolve("scripts/seed-full-demo-catalog.sql"))).execute(jdbc.getDataSource());
    }

    private UUID productIn(String collectionSlug) {
        return jdbc.queryForObject("""
                SELECT pci.product_id FROM product_collection_items pci
                JOIN product_collections pc ON pc.id=pci.collection_id
                WHERE pc.slug=? ORDER BY pci.position,pci.product_id LIMIT 1
                """, UUID.class, collectionSlug);
    }

    private List<String> orderingSnapshot() {
        return jdbc.query("""
                SELECT pc.slug || ':' || p.sku || ':' || pci.position
                FROM product_collection_items pci
                JOIN product_collections pc ON pc.id=pci.collection_id
                JOIN products p ON p.id=pci.product_id
                ORDER BY pc.slug,pci.position,p.sku
                """, (rs, row) -> rs.getString(1));
    }
}
