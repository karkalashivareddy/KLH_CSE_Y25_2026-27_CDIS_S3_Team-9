CREATE TABLE product_reviews (
    id UUID PRIMARY KEY,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    order_item_id UUID NOT NULL UNIQUE REFERENCES order_items(id) ON DELETE RESTRICT,
    customer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    rating SMALLINT NOT NULL,
    title VARCHAR(120) NOT NULL,
    body VARCHAR(2000) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    moderated_by UUID REFERENCES users(id) ON DELETE RESTRICT,
    moderation_note VARCHAR(500),
    moderated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_product_reviews_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT ck_product_reviews_status CHECK (status IN ('PENDING', 'PUBLISHED', 'REJECTED')),
    CONSTRAINT ck_product_reviews_title CHECK (btrim(title) <> ''),
    CONSTRAINT ck_product_reviews_body CHECK (btrim(body) <> ''),
    CONSTRAINT ck_product_reviews_moderation CHECK (
        (status = 'PENDING' AND moderated_by IS NULL AND moderated_at IS NULL AND moderation_note IS NULL)
        OR (status IN ('PUBLISHED', 'REJECTED') AND moderated_by IS NOT NULL AND moderated_at IS NOT NULL)
    )
);

CREATE INDEX ix_product_reviews_public_page
    ON product_reviews(product_id, created_at DESC, id DESC) WHERE status = 'PUBLISHED';
CREATE INDEX ix_product_reviews_moderation_queue
    ON product_reviews(status, created_at, id);
CREATE INDEX ix_product_reviews_customer
    ON product_reviews(customer_id, created_at DESC, id DESC);
