-- Durable retry queue for optional MongoDB shadow projections.
-- PostgreSQL remains authoritative; this table only tracks best-effort Mongo shadow work.
CREATE TABLE mongo_shadow_tasks (
    id UUID PRIMARY KEY,
    task_type VARCHAR(32) NOT NULL,
    entity_id UUID NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    attempt_count INTEGER NOT NULL DEFAULT 0,
    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    lease_owner VARCHAR(128),
    lease_expires_at TIMESTAMPTZ,
    last_error_category VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ,
    CONSTRAINT ck_mongo_shadow_task_type CHECK (task_type IN ('OUTBOX_EVENT','ORDER_ACTIVITY','NOTIFICATION','PROCESSED_EVENT')),
    CONSTRAINT ck_mongo_shadow_status CHECK (status IN ('PENDING','PROCESSING','COMPLETED','FAILED')),
    CONSTRAINT ck_mongo_shadow_attempts CHECK (attempt_count >= 0),
    CONSTRAINT ck_mongo_shadow_lease CHECK (
        (status = 'PROCESSING' AND lease_owner IS NOT NULL AND lease_expires_at IS NOT NULL)
        OR (status <> 'PROCESSING' AND lease_owner IS NULL AND lease_expires_at IS NULL)),
    CONSTRAINT ck_mongo_shadow_completed CHECK (
        (status = 'COMPLETED' AND completed_at IS NOT NULL)
        OR (status <> 'COMPLETED')),
    CONSTRAINT ck_mongo_shadow_error CHECK (last_error_category IS NULL OR last_error_category ~ '^[A-Z0-9_]{1,64}$')
);
CREATE UNIQUE INDEX ux_mongo_shadow_task_dedupe ON mongo_shadow_tasks(task_type, entity_id) WHERE status IN ('PENDING','PROCESSING');
CREATE INDEX ix_mongo_shadow_due ON mongo_shadow_tasks(next_attempt_at, created_at, id) WHERE status IN ('PENDING','PROCESSING');
