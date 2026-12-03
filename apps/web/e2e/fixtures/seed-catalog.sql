BEGIN;
DO $guard$
BEGIN
    IF current_database() <> 'cloudresilience_e2e' THEN
        RAISE EXCEPTION 'E2E fixtures require the dedicated cloudresilience_e2e database';
    END IF;
END
$guard$;
INSERT INTO users(id,email,password_hash,first_name,last_name,enabled,account_locked)
VALUES ('60000000-0000-4000-8000-000000000001','e2e-fixture@example.invalid','disabled-fixture-hash','E2E','Fixture',false,true)
ON CONFLICT (id) DO NOTHING;
INSERT INTO categories(id,name,slug)
VALUES ('60000000-0000-4000-8000-000000000002','E2E Fixtures','e2e-fixtures')
ON CONFLICT (id) DO NOTHING;
INSERT INTO products(id,sku,name,slug,short_description,price,category_id,status)
VALUES ('60000000-0000-4000-8000-000000000003','E2E-FIXTURE-001','E2E Fixture Product','e2e-fixture-product','Synthetic product for local browser verification',9.99,'60000000-0000-4000-8000-000000000002','ACTIVE')
ON CONFLICT (id) DO NOTHING;
WITH inserted_inventory AS (
    INSERT INTO inventory(id,product_id,quantity_on_hand,quantity_reserved,version)
    VALUES ('60000000-0000-4000-8000-000000000004','60000000-0000-4000-8000-000000000003',100,0,1)
    ON CONFLICT (product_id) DO NOTHING
    RETURNING product_id, quantity_on_hand, quantity_reserved
)
INSERT INTO inventory_movements(
    id,product_id,movement_type,quantity_delta,reserved_delta,
    previous_quantity,new_quantity,previous_reserved,new_reserved,reason,performed_by
)
SELECT gen_random_uuid(), product_id, 'INITIAL_STOCK', quantity_on_hand, 0,
       0, quantity_on_hand, 0, quantity_reserved,
       'Initial synthetic stock for E2E fixture',
       '60000000-0000-4000-8000-000000000001'
FROM inserted_inventory;
WITH current_stock AS (
    SELECT product_id, quantity_on_hand, quantity_reserved
    FROM inventory
    WHERE product_id = '60000000-0000-4000-8000-000000000003'
    FOR UPDATE
), topped_up AS (
    UPDATE inventory i
    SET quantity_on_hand = GREATEST(i.quantity_on_hand, i.quantity_reserved + 5),
        version = i.version + 1,
        updated_at = CURRENT_TIMESTAMP
    FROM current_stock c
    WHERE i.product_id = c.product_id
      AND i.quantity_on_hand - i.quantity_reserved < 5
    RETURNING i.product_id, c.quantity_on_hand AS previous_quantity,
              i.quantity_on_hand AS new_quantity, c.quantity_reserved
)
INSERT INTO inventory_movements(
    id,product_id,movement_type,quantity_delta,reserved_delta,
    previous_quantity,new_quantity,previous_reserved,new_reserved,reason,performed_by
)
SELECT gen_random_uuid(), product_id, 'STOCK_IN', new_quantity - previous_quantity, 0,
       previous_quantity, new_quantity, quantity_reserved, quantity_reserved,
       'Restore minimum stock for local E2E fixture',
       '60000000-0000-4000-8000-000000000001'
FROM topped_up;
COMMIT;
SELECT json_build_object('sku', p.sku, 'quantityOnHand', i.quantity_on_hand,
                         'quantityReserved', i.quantity_reserved,
                         'available', i.quantity_on_hand - i.quantity_reserved)
FROM products p JOIN inventory i ON i.product_id = p.id
WHERE p.id = '60000000-0000-4000-8000-000000000003';
