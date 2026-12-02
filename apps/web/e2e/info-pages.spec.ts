import { expect, test } from '@playwright/test'

test('platform documents the decision ledger and sync/async flows', async ({ page }) => {
  await page.goto('/platform')
  await expect(page.getByRole('heading', { name: 'Decision ledger' })).toBeVisible()
  await expect(page.getByText(/PostgreSQL is the current source of truth/)).toBeVisible()
  await expect(page.getByText(/PostgreSQL is the authoritative persistence layer for commerce/)).toBeVisible()
  await expect(page.getByText('Synchronous', { exact: true })).toBeVisible()
  await expect(page.getByText('Asynchronous', { exact: true })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Platform sections' }).locator('a')).toHaveCount(6)
})

test('architecture describes PostgreSQL as the authoritative data layer', async ({ page }) => {
  await page.goto('/architecture')
  await expect(page.getByRole('heading', { name: 'Current data architecture' })).toBeVisible()
  await expect(page.getByText(/PostgreSQL is the current source of truth/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Event delivery and recovery' })).toBeVisible()
  await expect(page.getByText(/Consumers record processed event IDs in PostgreSQL/)).toBeVisible()
})

test('recovery page shows typed evidence paths without measured objectives', async ({ page }) => {
  await page.goto('/recovery')
  await expect(page.getByText('RTO not measured', { exact: true })).toBeVisible()
  await expect(page.getByText('RPO not measured', { exact: true })).toBeVisible()
  await expect(page.getByText('Synthetic catalog and inventory restore')).toBeVisible()
  await expect(page.getByText('docs/12-disaster-recovery/FINAL_RECOVERY_SUMMARY.md').first()).toBeVisible()
  await expect(page.getByText(/No simulated operational data is presented as a measured result/)).toBeVisible()
})
