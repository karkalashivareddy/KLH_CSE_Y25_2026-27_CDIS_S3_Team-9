-- One-time local demo repricing: USD demo catalog values are scaled by a documented 85 INR per demo USD.
-- Historical orders/payments retain their original currency and immutable amounts.
ALTER TABLE products DROP CONSTRAINT ck_products_currency;
UPDATE products
SET price = round(price * 85, 2), currency = 'INR', updated_at = CURRENT_TIMESTAMP
WHERE currency = 'USD';
ALTER TABLE products ALTER COLUMN currency SET DEFAULT 'INR';
ALTER TABLE products ADD CONSTRAINT ck_products_currency CHECK (currency = 'INR');

ALTER TABLE customer_orders DROP CONSTRAINT ck_customer_orders_currency;
ALTER TABLE customer_orders ALTER COLUMN currency SET DEFAULT 'INR';
ALTER TABLE customer_orders ADD CONSTRAINT ck_customer_orders_currency CHECK (currency IN ('USD', 'INR'));

ALTER TABLE payments DROP CONSTRAINT ck_payments_currency;
ALTER TABLE payments ADD CONSTRAINT ck_payments_currency CHECK (currency IN ('USD', 'INR'));
