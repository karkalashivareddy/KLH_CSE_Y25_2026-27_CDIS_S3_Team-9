-- V24 seeds memberships only for products present when that migration runs.
-- Catalog rows may be imported later, so reconcile the approved curated
-- category-to-collection mapping without replacing existing editorial order.
WITH collection_categories(slug, category_slugs) AS (VALUES
    ('workspace-edit', ARRAY['workspace-desk','desk-accessories']::text[]),
    ('technology-edit', ARRAY['technology-computing','mobile-accessories']::text[]),
    ('audio-experience', ARRAY['audio']::text[]),
    ('travel-essentials', ARRAY['travel','travel-essentials']::text[]),
    ('everyday-carry', ARRAY['everyday-carry']::text[]),
    ('home-and-living', ARRAY['home-organization','drinkware']::text[]),
    ('creative-studio', ARRAY['creative-tools','stationery']::text[]),
    ('wellbeing-edit', ARRAY['fitness-lifestyle']::text[])
), eligible AS (
    SELECT pc.id AS collection_id, p.id AS product_id, p.name, p.sku
    FROM collection_categories cc
    JOIN product_collections pc ON pc.slug = cc.slug AND pc.active
    JOIN categories c ON c.slug = ANY(cc.category_slugs) AND c.active
    JOIN products p ON p.category_id = c.id AND p.status = 'ACTIVE'
    WHERE NOT EXISTS (
        SELECT 1 FROM product_collection_items existing
        WHERE existing.collection_id = pc.id AND existing.product_id = p.id
    )
), next_positions AS (
    SELECT pc.id AS collection_id, COALESCE(MAX(pci.position) + 1, 0) AS first_position
    FROM product_collections pc
    LEFT JOIN product_collection_items pci ON pci.collection_id = pc.id
    GROUP BY pc.id
), ranked AS (
    SELECT e.collection_id, e.product_id,
           np.first_position + ROW_NUMBER() OVER (
               PARTITION BY e.collection_id ORDER BY e.name, e.sku, e.product_id
           ) - 1 AS position
    FROM eligible e
    JOIN next_positions np ON np.collection_id = e.collection_id
)
INSERT INTO product_collection_items(collection_id, product_id, position)
SELECT collection_id, product_id, position::integer FROM ranked
ON CONFLICT (collection_id, product_id) DO NOTHING;
