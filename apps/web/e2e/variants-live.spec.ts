import { expect, test } from '@playwright/test'

test('integrated candidate resolves real catalog products to canonical singleton variants', async ({ page, request }) => {
  test.skip(process.env.E2E_VARIANTS !== '1', 'Requires the isolated V22 release-candidate API.')

  const catalogResponse = await request.get('/api/v1/products?page=0&size=1')
  expect(catalogResponse.ok()).toBeTruthy()
  const catalog = await catalogResponse.json() as { content: Array<{ id: string; sku: string; name: string }> }
  const product = catalog.content[0]
  if (!product) throw new Error('The isolated full catalog returned no products.')

  const variantResponse = await request.get(`/api/v1/products/${product.id}/variants`)
  expect(variantResponse.ok()).toBeTruthy()
  await expect(variantResponse.json()).resolves.toMatchObject({
    groupProductId: product.id,
    configured: false,
    variants: [{ id: product.id, sku: product.sku, options: {} }],
  })

  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`/products/${product.id}`)
  await expect(page.getByRole('heading', { name: product.name, exact: true })).toBeVisible()
  await expect(page.locator('.rc-variant-picker')).toHaveCount(0)
  expect(errors).toEqual([])
})
