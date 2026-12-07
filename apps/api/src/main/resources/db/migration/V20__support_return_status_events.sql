-- Return state changes are published through the existing transactional outbox
-- so in-app notifications are derived from committed commerce state.
ALTER TABLE outbox_events DROP CONSTRAINT ck_outbox_event_type;
ALTER TABLE outbox_events ADD CONSTRAINT ck_outbox_event_type CHECK (event_type IN (
    'OrderPlaced','OrderPaymentSucceeded','OrderPaymentFailed','OrderCancelled',
    'OrderProcessingStarted','OrderShipped','OrderDelivered','OrderReturnUpdated'));
