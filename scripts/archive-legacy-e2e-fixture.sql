-- Archive the known legacy test SKU without changing stock, orders or identifiers.
BEGIN;
UPDATE products SET status = 'ARCHIVED', updated_at = CURRENT_TIMESTAMP
WHERE id = '60000000-0000-4000-8000-000000000003' AND sku = 'E2E-FIXTURE-001'
  AND status <> 'ARCHIVED';
UPDATE categories SET active = false, updated_at = CURRENT_TIMESTAMP
WHERE id = '60000000-0000-4000-8000-000000000002' AND slug = 'e2e-fixtures'
  AND active AND NOT EXISTS (
    SELECT 1 FROM products WHERE category_id = categories.id AND status = 'ACTIVE'
  );
COMMIT;
