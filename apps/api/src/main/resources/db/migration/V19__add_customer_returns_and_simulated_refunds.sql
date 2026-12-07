-- Returns are append-only customer requests with explicit operator transitions.
-- Refunds remain simulated; no external payment processor is contacted.

ALTER TABLE inventory_movements DROP CONSTRAINT ck_movement_type;
ALTER TABLE inventory_movements ADD CONSTRAINT ck_movement_type CHECK (
    movement_type IN ('INITIAL_STOCK', 'STOCK_IN', 'STOCK_OUT', 'CORRECTION', 'RESERVATION', 'RESERVATION_RELEASE',
                      'ORDER_RESERVATION', 'ORDER_RESERVATION_RELEASE', 'ORDER_COMMIT', 'RETURN_RESTOCK')
);

ALTER TABLE payments ADD COLUMN refunded_amount NUMERIC(14,2) NOT NULL DEFAULT 0;
ALTER TABLE payments ADD CONSTRAINT ck_payments_refunded_amount CHECK (refunded_amount >= 0 AND refunded_amount <= amount);

CREATE TABLE customer_return_requests (
    id UUID PRIMARY KEY,
    order_id UUID NOT NULL REFERENCES customer_orders(id) ON DELETE RESTRICT,
    customer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    idempotency_key VARCHAR(128) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'REQUESTED',
    reason VARCHAR(1000) NOT NULL,
    resolution_reason VARCHAR(500),
    resolved_by UUID REFERENCES users(id) ON DELETE RESTRICT,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_returns_customer_idempotency UNIQUE(customer_id,idempotency_key),
    CONSTRAINT ck_return_request_status CHECK (status IN ('REQUESTED','APPROVED','REJECTED','RECEIVED','REFUNDED')),
    CONSTRAINT ck_return_request_reason CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
    CONSTRAINT ck_return_resolution_reason CHECK (resolution_reason IS NULL OR length(btrim(resolution_reason)) BETWEEN 1 AND 500),
    CONSTRAINT ck_return_idempotency_key CHECK (idempotency_key ~ '^[A-Za-z0-9._:-]{1,128}$'),
    CONSTRAINT ck_return_request_hash CHECK (request_hash ~ '^[0-9a-f]{64}$')
);
CREATE INDEX ix_customer_returns_customer_time ON customer_return_requests(customer_id,requested_at DESC,id DESC);
CREATE INDEX ix_customer_returns_admin_time ON customer_return_requests(status,requested_at,id);

CREATE TABLE customer_return_history (
    id UUID PRIMARY KEY,
    return_request_id UUID NOT NULL REFERENCES customer_return_requests(id) ON DELETE RESTRICT,
    from_status VARCHAR(16),
    to_status VARCHAR(16) NOT NULL,
    actor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    reason VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_return_history_from_status CHECK (from_status IS NULL OR from_status IN ('REQUESTED','APPROVED','REJECTED','RECEIVED','REFUNDED')),
    CONSTRAINT ck_return_history_to_status CHECK (to_status IN ('REQUESTED','APPROVED','REJECTED','RECEIVED','REFUNDED'))
);
CREATE INDEX ix_customer_return_history_time ON customer_return_history(return_request_id,created_at,id);

CREATE FUNCTION reject_return_history_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'return request history is immutable';
END;
$$;
CREATE TRIGGER trg_customer_return_history_immutable
    BEFORE UPDATE OR DELETE ON customer_return_history
    FOR EACH ROW EXECUTE FUNCTION reject_return_history_mutation();

CREATE TABLE customer_return_items (
    id UUID PRIMARY KEY,
    return_request_id UUID NOT NULL REFERENCES customer_return_requests(id) ON DELETE RESTRICT,
    order_item_id UUID NOT NULL REFERENCES order_items(id) ON DELETE RESTRICT,
    quantity INTEGER NOT NULL,
    refund_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    CONSTRAINT uq_return_item_request UNIQUE(return_request_id,order_item_id),
    CONSTRAINT ck_return_item_quantity CHECK (quantity BETWEEN 1 AND 9999),
    CONSTRAINT ck_return_item_refund CHECK (refund_amount >= 0)
);
CREATE INDEX ix_customer_return_items_order_item ON customer_return_items(order_item_id);

CREATE TABLE simulated_refunds (
    id UUID PRIMARY KEY,
    return_request_id UUID NOT NULL UNIQUE REFERENCES customer_return_requests(id) ON DELETE RESTRICT,
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
    amount NUMERIC(14,2) NOT NULL,
    currency CHAR(3) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'SIMULATED',
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_simulated_refund_amount CHECK (amount >= 0),
    CONSTRAINT ck_simulated_refund_status CHECK (status = 'SIMULATED')
);
CREATE INDEX ix_simulated_refunds_payment ON simulated_refunds(payment_id,created_at);
