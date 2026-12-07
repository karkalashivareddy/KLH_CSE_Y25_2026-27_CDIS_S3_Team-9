CREATE TABLE customer_password_recovery_limits (
    customer_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    last_requested_at TIMESTAMPTZ NOT NULL
);
