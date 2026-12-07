-- Guest orders remain first-class customer_orders so payment, inventory,
-- history, activity and outbox invariants continue to apply. Contact identity
-- and one-time access are kept separate from authenticated customer identity.
ALTER TABLE customer_orders ALTER COLUMN customer_id DROP NOT NULL;
ALTER TABLE customer_orders ADD COLUMN guest_email VARCHAR(254);
ALTER TABLE customer_orders ADD CONSTRAINT ck_customer_orders_owner CHECK (
    (customer_id IS NOT NULL AND guest_email IS NULL)
    OR (customer_id IS NULL AND guest_email IS NOT NULL AND guest_email = lower(btrim(guest_email)))
);
CREATE INDEX ix_customer_orders_guest_email_created
    ON customer_orders(guest_email, created_at DESC, id DESC) WHERE customer_id IS NULL;

CREATE TABLE guest_checkout_idempotency (
    id UUID PRIMARY KEY,
    guest_key UUID NOT NULL,
    idempotency_key VARCHAR(128) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    order_id UUID UNIQUE REFERENCES customer_orders(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_guest_checkout_key UNIQUE(guest_key, idempotency_key),
    CONSTRAINT ck_guest_checkout_key CHECK (idempotency_key ~ '^[A-Za-z0-9._:-]{1,128}$'),
    CONSTRAINT ck_guest_checkout_hash CHECK (request_hash ~ '^[0-9a-f]{64}$')
);

CREATE TABLE guest_order_access_tokens (
    token_hash CHAR(64) PRIMARY KEY,
    order_id UUID NOT NULL REFERENCES customer_orders(id) ON DELETE RESTRICT,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_guest_order_token_hash CHECK (token_hash ~ '^[0-9a-f]{64}$')
);
CREATE INDEX ix_guest_order_tokens_order ON guest_order_access_tokens(order_id, created_at DESC);

-- Null actors represent genuine guest actions. Existing authenticated actors
-- are classified USER by the default; no customer identity is fabricated.
ALTER TABLE order_status_history ALTER COLUMN actor_user_id DROP NOT NULL;
ALTER TABLE order_status_history ADD COLUMN actor_kind VARCHAR(16) NOT NULL DEFAULT 'USER';
ALTER TABLE order_status_history ADD CONSTRAINT ck_order_history_actor CHECK (
    (actor_kind = 'GUEST' AND actor_user_id IS NULL) OR
    (actor_kind IN ('USER','SYSTEM') AND actor_user_id IS NOT NULL)
);

ALTER TABLE inventory_reservations ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE inventory_reservations ADD COLUMN actor_kind VARCHAR(16) NOT NULL DEFAULT 'USER';
ALTER TABLE inventory_reservations ADD CONSTRAINT ck_reservation_actor CHECK (
    (actor_kind = 'GUEST' AND created_by IS NULL) OR
    (actor_kind IN ('USER','SYSTEM') AND created_by IS NOT NULL)
);

ALTER TABLE inventory_movements ALTER COLUMN performed_by DROP NOT NULL;
ALTER TABLE inventory_movements ADD COLUMN actor_kind VARCHAR(16) NOT NULL DEFAULT 'USER';
ALTER TABLE inventory_movements ADD CONSTRAINT ck_inventory_movement_actor CHECK (
    (actor_kind = 'GUEST' AND performed_by IS NULL) OR
    (actor_kind IN ('USER','SYSTEM') AND performed_by IS NOT NULL)
);
