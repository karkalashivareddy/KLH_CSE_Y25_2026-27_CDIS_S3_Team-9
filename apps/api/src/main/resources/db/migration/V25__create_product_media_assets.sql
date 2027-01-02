CREATE TABLE product_media_assets (
    id UUID PRIMARY KEY,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    src VARCHAR(2048) NOT NULL,
    alt VARCHAR(500) NOT NULL,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    view_type VARCHAR(24) NOT NULL,
    source VARCHAR(500) NOT NULL,
    license VARCHAR(300) NOT NULL,
    classification VARCHAR(32) NOT NULL,
    position INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_product_media_src UNIQUE (product_id, src),
    CONSTRAINT uq_product_media_position UNIQUE (product_id, position),
    CONSTRAINT ck_product_media_src_https CHECK (src ~ '^https://[^[:space:]]+$'),
    CONSTRAINT ck_product_media_alt CHECK (length(trim(alt)) BETWEEN 1 AND 500),
    CONSTRAINT ck_product_media_dimensions CHECK (width BETWEEN 1 AND 20000 AND height BETWEEN 1 AND 20000),
    CONSTRAINT ck_product_media_view CHECK (view_type IN ('front','side','detail','lifestyle')),
    CONSTRAINT ck_product_media_source CHECK (length(trim(source)) BETWEEN 1 AND 500),
    CONSTRAINT ck_product_media_license CHECK (length(trim(license)) BETWEEN 1 AND 300),
    CONSTRAINT ck_product_media_classification CHECK (classification IN ('original-generated','licensed-representative','verified-manufacturer')),
    CONSTRAINT ck_product_media_position CHECK (position >= 0)
);

CREATE INDEX ix_product_media_order ON product_media_assets(product_id, position, id);
