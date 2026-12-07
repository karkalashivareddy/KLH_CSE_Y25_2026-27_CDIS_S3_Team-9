ALTER TABLE customer_orders
    ADD COLUMN promotion_id UUID,
    ADD COLUMN coupon_code_snapshot VARCHAR(32);

ALTER TABLE order_items
    ADD COLUMN discount_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    ADD CONSTRAINT ck_order_items_discount_amount CHECK (discount_amount >= 0 AND discount_amount <= line_total);

CREATE TABLE promotions (
    id UUID PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    discount_type VARCHAR(16) NOT NULL,
    discount_value NUMERIC(14,2) NOT NULL,
    currency CHAR(3),
    minimum_subtotal NUMERIC(14,2) NOT NULL DEFAULT 0,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    max_redemptions INTEGER NOT NULL,
    max_per_customer INTEGER NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_promotions_code CHECK (code ~ '^[A-Z0-9_-]{3,32}$'),
    CONSTRAINT ck_promotions_discount CHECK (
        (discount_type = 'PERCENTAGE' AND discount_value > 0 AND discount_value <= 100 AND currency IS NULL)
        OR (discount_type = 'FIXED' AND discount_value > 0 AND currency IS NOT NULL)
    ),
    CONSTRAINT ck_promotions_minimum CHECK (minimum_subtotal >= 0),
    CONSTRAINT ck_promotions_period CHECK (starts_at < ends_at),
    CONSTRAINT ck_promotions_limits CHECK (max_redemptions > 0 AND max_per_customer > 0)
);

CREATE TABLE promotion_eligible_products (
    promotion_id UUID NOT NULL REFERENCES promotions(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    PRIMARY KEY (promotion_id, product_id)
);

CREATE TABLE promotion_eligible_categories (
    promotion_id UUID NOT NULL REFERENCES promotions(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    PRIMARY KEY (promotion_id, category_id)
);

CREATE TABLE promotion_redemptions (
    id UUID PRIMARY KEY,
    promotion_id UUID NOT NULL REFERENCES promotions(id) ON DELETE RESTRICT,
    order_id UUID NOT NULL UNIQUE REFERENCES customer_orders(id) ON DELETE RESTRICT,
    customer_id UUID REFERENCES users(id) ON DELETE RESTRICT,
    guest_email VARCHAR(254),
    coupon_code_snapshot VARCHAR(32) NOT NULL,
    discount_amount NUMERIC(14,2) NOT NULL,
    status VARCHAR(16) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_promotion_redemption_actor CHECK (
        (customer_id IS NOT NULL AND guest_email IS NULL)
        OR (customer_id IS NULL AND guest_email = lower(btrim(guest_email)))
    ),
    CONSTRAINT ck_promotion_redemption_discount CHECK (discount_amount > 0),
    CONSTRAINT ck_promotion_redemption_status CHECK (status IN ('RESERVED','REDEEMED','RELEASED'))
);
CREATE INDEX ix_promotion_redemptions_limit ON promotion_redemptions(promotion_id, status, customer_id, guest_email);

ALTER TABLE customer_orders ADD CONSTRAINT fk_customer_orders_promotion
    FOREIGN KEY (promotion_id) REFERENCES promotions(id) ON DELETE RESTRICT;
ALTER TABLE customer_orders ADD CONSTRAINT ck_order_coupon_snapshot CHECK (
    (promotion_id IS NULL AND coupon_code_snapshot IS NULL AND discount_amount = 0)
    OR (promotion_id IS NOT NULL AND coupon_code_snapshot IS NOT NULL AND discount_amount > 0)
);

-- Clearly identified sample offer for the course demo, not a real retailer offer.
INSERT INTO promotions(id, code, discount_type, discount_value, currency, minimum_subtotal,
    starts_at, ends_at, max_redemptions, max_per_customer, active)
VALUES ('018f77e0-7c00-7000-8000-000000000018', 'AURORA10', 'PERCENTAGE', 10, NULL, 0,
    TIMESTAMPTZ '2020-01-01 00:00:00+00', TIMESTAMPTZ '2099-12-31 23:59:59+00', 100000, 1, TRUE);
