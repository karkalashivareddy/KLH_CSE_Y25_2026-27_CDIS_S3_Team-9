CREATE TABLE product_variant_groups (
    group_product_id UUID PRIMARY KEY REFERENCES products(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE product_variants (
    group_product_id UUID NOT NULL REFERENCES product_variant_groups(group_product_id) ON DELETE CASCADE,
    product_id UUID NOT NULL UNIQUE REFERENCES products(id) ON DELETE RESTRICT,
    options JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_product_variant_options_object CHECK (
        jsonb_typeof(options) = 'object' AND options <> '{}'::jsonb
    ),
    CONSTRAINT ck_product_variant_options_values CHECK (
        NOT jsonb_path_exists(options, '$.* ? (@.type() != "string")')
    )
);

CREATE INDEX ix_product_variants_group ON product_variants(group_product_id, product_id);
