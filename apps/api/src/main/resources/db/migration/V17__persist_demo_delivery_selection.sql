-- Delivery choice is part of the immutable shipping snapshot. Historical
-- orders remain NULL/unspecified; new checkout services require a choice.
ALTER TABLE order_shipping
    ADD COLUMN delivery_method VARCHAR(32),
    ADD COLUMN delivery_estimate VARCHAR(160);

ALTER TABLE order_shipping ADD CONSTRAINT ck_order_shipping_delivery_snapshot CHECK (
    (delivery_method IS NULL AND delivery_estimate IS NULL)
    OR (delivery_method = 'STANDARD_DEMO' AND delivery_estimate = 'Sample estimate: 5-7 business days; not guaranteed')
);
