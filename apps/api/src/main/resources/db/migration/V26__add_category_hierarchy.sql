ALTER TABLE categories
    ADD COLUMN parent_category_id UUID REFERENCES categories(id) ON DELETE RESTRICT,
    ADD CONSTRAINT ck_categories_not_own_parent
        CHECK (parent_category_id IS NULL OR parent_category_id <> id);

CREATE INDEX ix_categories_parent_name ON categories(parent_category_id, name, id);
