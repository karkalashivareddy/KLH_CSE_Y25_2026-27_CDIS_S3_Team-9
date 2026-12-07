import { expect, test } from '@playwright/test'
import { installMockApi } from './fixtures/mockApp'

test('catalog keeps submitted filters in the URL and API request', async ({ page }) => {
  await installMockApi(page)
  await page.goto('/catalog')
  // The route-aware Suspense fallback also uses this page's heading while the
  // lazy catalog module loads. Wait for the real route root before interacting
  // so a late mount cannot turn the filter-open click into a collapse click.
  const catalog = page.getByTestId('catalog-page')
  await expect(catalog).toBeVisible()
  const form = page.locator('form.catalog-filters')
  await expect(catalog.getByRole('heading', { name: 'Explore products' })).toBeVisible()
  const filterTrigger = catalog.getByRole('button', { name: 'Filter and sort' })
  if (await filterTrigger.getAttribute('aria-expanded') !== 'true') await filterTrigger.click()
  await expect(form).toBeVisible()
  await expect(form.locator('select#catalog-category option[value="cat-core"]')).toBeAttached()
  await form.getByLabel('Search products').fill('lamp')
  const [category] = await form.getByLabel('Category', { exact: true }).selectOption({ index: 1 })
  await form.getByLabel('Minimum price (INR)').fill('10')
  await form.getByLabel('Maximum price (INR)').fill('20')
  await form.getByLabel('In stock only').check()
  const request = page.waitForRequest(req => req.url().includes('/api/v1/products?') && req.url().includes('availableOnly=true'))
  await form.getByRole('button', { name: 'Apply filters' }).click()
  const sent = new URL((await request).url()).searchParams
  const url = new URL(page.url()).searchParams
  for (const [key, value] of Object.entries({ q: 'lamp', categoryId: category, minPrice: '10', maxPrice: '20', availableOnly: 'true', sort: 'name', direction: 'asc', page: '0' })) {
    expect(sent.get(key), key).toBe(value)
    expect(url.get(key), key).toBe(value)
  }
  await form.getByRole('button', { name: 'Reset search' }).click()
  await expect(form.getByLabel('In stock only')).not.toBeChecked()
  await page.goBack()
  await expect(form.getByLabel('Minimum price (INR)')).toHaveValue('10')
})
