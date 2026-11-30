import { expect, test } from '@playwright/test'

test('platform documents the decision ledger and sync/async flows', async ({ page }) => {
  await page.goto('/platform')
  await expect(page.getByRole('heading', { name: 'Decision ledger' })).toBeVisible()
  await expect(page.getByText(/PostgreSQL is the current source of truth/)).toBeVisible()
  await expect(page.getByText(/MongoDB is a planned, gated migration only/)).toBeVisible()
  await expect(page.getByText('Synchronous', { exact: true })).toBeVisible()
  await expect(page.getByText('Asynchronous', { exact: true })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Platform sections' }).locator('a')).toHaveCount(6)
})

test('architecture separates current PostgreSQL from planned MongoDB', async ({ page }) => {
  await page.goto('/architecture')
  await expect(page.getByRole('heading', { name: 'Current data architecture' })).toBeVisible()
  await expect(page.getByText(/PostgreSQL is the current source of truth/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Planned migration — not live' })).toBeVisible()
  await expect(page.getByText(/No MongoDB dependency, collection or cutover exists/)).toBeVisible()
})
