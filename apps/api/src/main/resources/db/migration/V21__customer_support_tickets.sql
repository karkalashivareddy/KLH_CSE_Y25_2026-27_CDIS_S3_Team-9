CREATE TABLE customer_support_tickets (
    id UUID PRIMARY KEY,
    customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject VARCHAR(120) NOT NULL,
    category VARCHAR(40) NOT NULL,
    message VARCHAR(5000) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT customer_support_tickets_subject_nonblank CHECK (length(btrim(subject)) > 0),
    CONSTRAINT customer_support_tickets_category_nonblank CHECK (length(btrim(category)) > 0),
    CONSTRAINT customer_support_tickets_message_nonblank CHECK (length(btrim(message)) > 0),
    CONSTRAINT customer_support_tickets_status_check CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED'))
);

CREATE INDEX customer_support_tickets_customer_created_idx
    ON customer_support_tickets (customer_id, created_at DESC, id DESC);
CREATE INDEX customer_support_tickets_status_created_idx
    ON customer_support_tickets (status, created_at DESC, id DESC);
