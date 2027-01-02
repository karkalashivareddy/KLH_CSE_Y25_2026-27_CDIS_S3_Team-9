CREATE TABLE order_fulfillments (
    id UUID PRIMARY KEY,
    order_id UUID NOT NULL UNIQUE REFERENCES customer_orders(id) ON DELETE RESTRICT,
    carrier_code VARCHAR(32) NOT NULL,
    tracking_number VARCHAR(40) NOT NULL UNIQUE,
    current_state VARCHAR(16) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_order_fulfillment_state CHECK (current_state IN ('ALLOCATED','PICKED','PACKED','IN_TRANSIT','DELIVERED','EXCEPTION'))
);

CREATE TABLE order_fulfillment_events (
    id UUID PRIMARY KEY,
    fulfillment_id UUID NOT NULL REFERENCES order_fulfillments(id) ON DELETE RESTRICT,
    event_key UUID NOT NULL,
    state VARCHAR(16) NOT NULL,
    description VARCHAR(240) NOT NULL,
    location VARCHAR(120),
    actor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    occurred_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_fulfillment_event_key UNIQUE (fulfillment_id, event_key),
    CONSTRAINT ck_fulfillment_event_state CHECK (state IN ('ALLOCATED','PICKED','PACKED','IN_TRANSIT','DELIVERED','EXCEPTION'))
);
CREATE INDEX ix_fulfillment_events_timeline ON order_fulfillment_events(fulfillment_id, occurred_at, id);
