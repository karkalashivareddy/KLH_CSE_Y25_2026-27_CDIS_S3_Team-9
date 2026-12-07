CREATE TABLE product_collections (
    id UUID PRIMARY KEY,
    slug VARCHAR(120) NOT NULL UNIQUE,
    title VARCHAR(160) NOT NULL,
    description VARCHAR(800) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_product_collections_slug CHECK (slug = lower(slug) AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_product_collections_title CHECK (length(trim(title)) BETWEEN 1 AND 160),
    CONSTRAINT ck_product_collections_description CHECK (length(trim(description)) BETWEEN 1 AND 800),
    CONSTRAINT ck_product_collections_order CHECK (display_order >= 0)
);

CREATE TABLE product_collection_items (
    collection_id UUID NOT NULL REFERENCES product_collections(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    position INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (collection_id, product_id),
    CONSTRAINT uq_product_collection_position UNIQUE (collection_id, position),
    CONSTRAINT ck_product_collection_position CHECK (position >= 0)
);
CREATE INDEX ix_product_collection_items_order ON product_collection_items(collection_id, position, product_id);

-- Curated editorial collections are relational catalog groupings, not popularity claims.
INSERT INTO product_collections(id,slug,title,description,display_order) VALUES
 ('c2400000-0000-4000-8000-000000000001','workspace-edit','The Workspace Edit','Considered tools and everyday objects for a more intentional workspace.',10),
 ('c2400000-0000-4000-8000-000000000002','technology-edit','The Technology Edit','Practical technology and accessories selected for daily use.',20),
 ('c2400000-0000-4000-8000-000000000003','audio-experience','The Audio Experience','Audio essentials and considered accessories for listening at home and on the move.',30),
 ('c2400000-0000-4000-8000-000000000004','travel-essentials','Travel Essentials','Thoughtful pieces for packing, carrying and getting away.',40),
 ('c2400000-0000-4000-8000-000000000005','everyday-carry','Everyday Carry','Useful companions for the things you take with you every day.',50),
 ('c2400000-0000-4000-8000-000000000006','home-and-living','Home and Living','Organization and drinkware for considered everyday spaces.',60),
 ('c2400000-0000-4000-8000-000000000007','creative-studio','The Creative Studio','Tools and stationery for planning, making and capturing ideas.',70),
 ('c2400000-0000-4000-8000-000000000008','wellbeing-edit','The Wellbeing Edit','Thoughtful essentials for movement, recovery and everyday routines.',80)
ON CONFLICT (slug) DO NOTHING;

-- Seed actual, currently published catalog rows only. The archived E2E fixture is deliberately excluded.
WITH collection_categories(slug, category_slugs) AS (VALUES
 ('workspace-edit', ARRAY['workspace-desk','desk-accessories']::text[]),
 ('technology-edit', ARRAY['technology-computing','mobile-accessories']::text[]),
 ('audio-experience', ARRAY['audio']::text[]),
 ('travel-essentials', ARRAY['travel','travel-essentials']::text[]),
 ('everyday-carry', ARRAY['everyday-carry']::text[]),
 ('home-and-living', ARRAY['home-organization','drinkware']::text[]),
 ('creative-studio', ARRAY['creative-tools','stationery']::text[]),
 ('wellbeing-edit', ARRAY['fitness-lifestyle']::text[])
), selected AS (
 SELECT pc.id collection_id, p.id product_id,
        row_number() OVER (PARTITION BY pc.id ORDER BY p.name, p.sku, p.id) - 1 position
 FROM collection_categories cc
 JOIN product_collections pc ON pc.slug=cc.slug AND pc.active
 JOIN categories c ON c.slug = ANY(cc.category_slugs) AND c.active
 JOIN products p ON p.category_id=c.id AND p.status='ACTIVE'
)
INSERT INTO product_collection_items(collection_id,product_id,position)
SELECT collection_id,product_id,position::integer FROM selected
ON CONFLICT (collection_id, product_id) DO NOTHING;
