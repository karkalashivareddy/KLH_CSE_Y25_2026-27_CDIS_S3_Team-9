CREATE TABLE customer_wishlist_items (
    customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_customer_wishlist_items PRIMARY KEY (customer_id, product_id)
);

CREATE INDEX ix_customer_wishlist_created ON customer_wishlist_items(customer_id, created_at DESC, product_id);
