CREATE TABLE admin_audit_activity (
    id UUID PRIMARY KEY,
    actor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    action VARCHAR(48) NOT NULL,
    resource_type VARCHAR(32) NOT NULL,
    resource_id VARCHAR(64) NOT NULL,
    summary VARCHAR(180) NOT NULL,
    correlation_id UUID,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_admin_audit_action CHECK (action ~ '^[A-Z][A-Z0-9_]{1,47}$'),
    CONSTRAINT ck_admin_audit_resource_type CHECK (resource_type ~ '^[A-Z][A-Z0-9_]{1,31}$'),
    CONSTRAINT ck_admin_audit_resource_id CHECK (length(btrim(resource_id)) BETWEEN 1 AND 64),
    CONSTRAINT ck_admin_audit_summary CHECK (length(btrim(summary)) BETWEEN 1 AND 180)
);
CREATE INDEX ix_admin_audit_time ON admin_audit_activity(occurred_at DESC,id DESC);
CREATE INDEX ix_admin_audit_resource ON admin_audit_activity(resource_type,resource_id,occurred_at DESC);
