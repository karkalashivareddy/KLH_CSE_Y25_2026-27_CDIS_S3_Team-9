CREATE TABLE order_shipping (
    order_id uuid PRIMARY KEY REFERENCES customer_orders(id),
    recipient varchar(120) NOT NULL CHECK (btrim(recipient) <> ''),
    line1 varchar(200) NOT NULL CHECK (btrim(line1) <> ''),
    line2 varchar(200) NOT NULL DEFAULT '',
    city varchar(100) NOT NULL CHECK (btrim(city) <> ''),
    region varchar(100) NOT NULL DEFAULT '',
    postal_code varchar(20) NOT NULL CHECK (btrim(postal_code) <> ''),
    country_code varchar(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$')
);

CREATE FUNCTION reject_order_shipping_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Order shipping snapshots are immutable' USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER immutable_order_shipping BEFORE UPDATE OR DELETE ON order_shipping
    FOR EACH ROW EXECUTE FUNCTION reject_order_shipping_change();
