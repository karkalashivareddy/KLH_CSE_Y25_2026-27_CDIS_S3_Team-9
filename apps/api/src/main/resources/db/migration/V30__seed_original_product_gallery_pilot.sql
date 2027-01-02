ALTER TABLE product_media_assets DROP CONSTRAINT ck_product_media_src_https;
ALTER TABLE product_media_assets ADD CONSTRAINT ck_product_media_src_allowed CHECK (
    src ~ '^https://[^[:space:]]+$'
    OR src ~ '^/images/products/gallery/[A-Z0-9-]+-(front|side|detail|lifestyle)\.webp$'
);

WITH pilot(sku, src, alt, view_type) AS (
    VALUES
      ('CR-07-03-01', '/images/products/gallery/CR-07-03-01-side.webp', 'Archive Rollerball pen, side profile showing the bronze barrel and dark green grip', 'side'),
      ('CR-07-02-01', '/images/products/gallery/CR-07-02-01-side.webp', 'Archive Weekly planner, closed green cloth hardcover viewed from above', 'side'),
      ('CR-11-04-05', '/images/products/gallery/CR-11-04-05-side.webp', 'Balance Bottle carrier with the bottle, beige sleeve and green strap', 'side'),
      ('CR-11-05-05', '/images/products/gallery/CR-11-05-05-side.webp', 'Balance Recovery ball set showing three differently textured balls', 'side'),
      ('CR-11-03-05', '/images/products/gallery/CR-11-03-05-detail.webp', 'Balance Yoga strap close view of the green strap and metal D-ring', 'detail'),
      ('CR-05-02-01', '/images/products/gallery/CR-05-02-01-side.webp', 'Calm Catchall tray viewed from an oblique angle, showing its pale sage speckled finish', 'side'),
      ('CR-05-03-01', '/images/products/gallery/CR-05-03-01-side.webp', 'Calm Drawer divider set showing light wood dividers, olive panels and brass knobs', 'side'),
      ('CR-05-04-01', '/images/products/gallery/CR-05-04-01-side.webp', 'Calm Shelf organizer showing its two-tier light oak construction', 'side'),
      ('CR-04-01-03', '/images/products/gallery/CR-04-01-03-side.webp', 'Carry Day backpack viewed from behind, showing its shoulder straps and colorway', 'side'),
      ('CR-04-04-03', '/images/products/gallery/CR-04-04-03-side.webp', 'Carry Luggage organizer showing its closed exterior, mesh panel and pocket', 'side')
), eligible AS (
    SELECT p.id AS product_id, pilot.src, pilot.alt, pilot.view_type
    FROM pilot JOIN products p ON p.sku = pilot.sku
    JOIN categories c ON c.id = p.category_id AND c.active
    WHERE p.status = 'ACTIVE'
      AND NOT EXISTS (SELECT 1 FROM product_media_assets existing WHERE existing.product_id = p.id AND existing.src = pilot.src)
)
INSERT INTO product_media_assets(id, product_id, src, alt, width, height, view_type, source, license, classification, position)
SELECT gen_random_uuid(), eligible.product_id, eligible.src, eligible.alt, 1254, 1254, eligible.view_type,
       'Original generated fictional-product concept view, created from the existing CloudResilience generated visualization',
       'Original generated asset; no third-party media license asserted', 'original-generated',
       COALESCE((SELECT MAX(existing.position) + 1 FROM product_media_assets existing WHERE existing.product_id = eligible.product_id), 0)
FROM eligible;
