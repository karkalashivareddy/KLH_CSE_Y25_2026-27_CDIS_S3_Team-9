import { expect, test } from '@playwright/test'

const enabled = process.env.E2E_LIVE_COMPARISON === '1'

test('comparison selects, removes and clears real same-department catalog products', async ({ page, request }) => {
  test.skip(!enabled, 'Requires the isolated full-catalog API; this read-only browser journey is opt-in.')

  const byDepartment = new Map<string, Array<{ id: string; name: string }>>()
  let pair: Array<{ id: string; name: string }> | undefined
  for (let pageNumber = 0; pageNumber < 4 && !pair; pageNumber += 1) {
    const response = await request.get(`/api/v1/products?page=${pageNumber}&size=100&sort=name&direction=asc`)
    expect(response.ok()).toBeTruthy()
    const body = await response.json() as { content: Array<{ id: string; name: string; category_id: string }> }
    for (const product of body.content) {
      const products = byDepartment.get(product.category_id) ?? []
      products.push({ id: product.id, name: product.name })
      byDepartment.set(product.category_id, products)
      if (products.length >= 2) pair = products.slice(0, 2)
    }
  }
  expect(pair, 'the full catalog should contain two comparable products in at least one department').toBeTruthy()
  const [first, second] = pair!

  await page.goto('/')
  await page.evaluate(() => localStorage.removeItem('cr-product-comparison'))
  await page.goto(`/products/${first.id}`)
  await expect(page.getByRole('heading', { name: first.name, level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Add to comparison' }).click()
  await expect(page.getByRole('complementary', { name: 'Product comparison' })).toContainText('1 of 3 selected')

  await page.goto(`/products/${second.id}`)
  await expect(page.getByRole('heading', { name: second.name, level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Add to comparison' }).click()
  const tray = page.getByRole('complementary', { name: 'Product comparison' })
  await expect(tray).toContainText('2 of 3 selected')
  await tray.getByRole('link', { name: 'View comparison' }).click()

  const table = page.getByRole('region', { name: 'Product comparison table' })
  await expect(table.getByRole('link', { name: first.name })).toBeVisible()
  await expect(table.getByRole('link', { name: second.name })).toBeVisible()
  await page.getByRole('button', { name: `Remove ${first.name} from comparison` }).click()
  await expect(page.getByText('1 of 3 products selected')).toBeVisible()
  await page.getByRole('button', { name: 'Clear comparison' }).click()
  await expect(page.getByText(/open a product and add it to your comparison/i)).toBeVisible()
})
