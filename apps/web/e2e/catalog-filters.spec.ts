import { expect, test } from '@playwright/test'
import { installMockApi } from './fixtures/mockApp'

test('catalog keeps submitted filters in the URL and API request', async ({ page }) => {
  await installMockApi(page)
  await page.goto('/catalog')
  const form = page.locator('form.catalog-filters')
  await form.getByLabel('Search products').fill('lamp')
  await form.getByLabel('Category', { exact: true }).selectOption({ index: 1 })
  await form.getByLabel('Minimum price (USD)').fill('10')
  await form.getByLabel('Maximum price (USD)').fill('20')
  await form.getByLabel('In stock only').check()
  const request = page.waitForRequest(req => req.url().includes('/api/v1/products?') && req.url().includes('availableOnly=true'))
  await form.getByRole('button', { name: 'Apply filters' }).click()
  const sent = new URL((await request).url()).searchParams
  const url = new URL(page.url()).searchParams
  for (const key of ['q','categoryId','minPrice','maxPrice','availableOnly','sort','direction','page']) {
    expect(sent.get(key)).toBeTruthy()
    expect(sent.get(key)).toBe(url.get(key))
  }
  await form.getByRole('button', { name: 'Reset search' }).click()
  await expect(form.getByLabel('In stock only')).not.toBeChecked()
  await page.goBack()
  await expect(form.getByLabel('Minimum price (USD)')).toHaveValue('10')
})
