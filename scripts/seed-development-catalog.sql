-- Optional local development catalog. Reruns preserve catalog edits and remaining stock.
BEGIN;
INSERT INTO users(id,email,password_hash,first_name,last_name,enabled,account_locked)
VALUES ('bb750000-0000-4000-8000-000000000001','catalog-seed@example.invalid','disabled','Development','Catalog',false,true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO categories(id,name,slug) VALUES
('bb750000-0000-4000-8000-000000000010','Desk accessories','desk-accessories'),
('bb750000-0000-4000-8000-000000000020','Travel essentials','travel-essentials')
ON CONFLICT (id) DO NOTHING;

WITH catalog(sku,name,slug,description,price,category,quantity) AS (VALUES
('CR-DESK-MAT','Felt desk mat','felt-desk-mat','A charcoal felt work surface with a cork underside.',32.00,10,24),
('CR-DESK-TRAY','Oak desk tray','oak-desk-tray','A shallow oak tray for stationery and small accessories.',24.50,10,18),
('CR-TRAVEL-POUCH','Canvas cable pouch','canvas-cable-pouch','A zipped canvas organizer for chargers and cables.',19.00,20,36),
('CR-TRAVEL-TOTE','Everyday cotton tote','everyday-cotton-tote','A natural cotton carryall with an interior pocket.',28.00,20,16)),
inserted AS (
    INSERT INTO products(id,sku,name,slug,short_description,price,category_id,status)
    SELECT gen_random_uuid(),sku,name,slug,description,price,
        ('bb750000-0000-4000-8000-' || lpad(category::text,12,'0'))::uuid,'ACTIVE'
    FROM catalog ON CONFLICT (sku) DO NOTHING RETURNING id,sku
), stock AS (
    INSERT INTO inventory(id,product_id,quantity_on_hand,version)
    SELECT gen_random_uuid(),inserted.id,catalog.quantity,1 FROM inserted JOIN catalog USING(sku)
    RETURNING product_id,quantity_on_hand
)
INSERT INTO inventory_movements(id,product_id,movement_type,quantity_delta,reserved_delta,
    previous_quantity,new_quantity,previous_reserved,new_reserved,reason,performed_by)
SELECT gen_random_uuid(),product_id,'INITIAL_STOCK',quantity_on_hand,0,0,quantity_on_hand,0,0,
    'Initial local development catalog','bb750000-0000-4000-8000-000000000001' FROM stock;
COMMIT;
