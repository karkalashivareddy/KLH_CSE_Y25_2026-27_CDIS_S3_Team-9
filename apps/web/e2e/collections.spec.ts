import { expect, test } from '@playwright/test'

type CollectionSummary = {
  id: string
  slug: string
  title: string
  productCount: number
  coverSku: string | null
}

test('published collections show API-backed counts and decoded covers, and details survive reload', async ({ page }) => {
  await page.goto('/collections', { waitUntil: 'domcontentloaded' })
  const index = page.locator('main.collections-page')
  await expect(index.getByRole('heading', { name: 'Considered collections' })).toBeVisible()
  const listResponse = await page.evaluate(async (): Promise<{ ok: boolean; collections: CollectionSummary[] }> => {
    const response = await fetch('/api/v1/collections')
    return { ok: response.ok, collections: await response.json() as CollectionSummary[] }
  })
  expect(listResponse.ok, 'public collections API must be available').toBeTruthy()
  const collections = listResponse.collections
  expect(collections.length).toBeGreaterThan(0)

  for (const collection of collections) {
    const detailResponse = await page.evaluate(async (slug): Promise<{ ok: boolean; detail: { id: string; slug: string; productCount: number; products: Array<{ sku: string }> } }> => {
      const response = await fetch(`/api/v1/collections/${encodeURIComponent(slug)}`)
      return { ok: response.ok, detail: await response.json() }
    }, collection.slug)
    expect(detailResponse.ok, `${collection.slug} public detail must load`).toBeTruthy()
    const detail = detailResponse.detail
    expect(detail.id).toBe(collection.id)
    expect(detail.slug).toBe(collection.slug)
    expect(collection.productCount).toBe(detail.products.length)
    expect(detail.productCount).toBe(detail.products.length)
    expect(new Set(detail.products.map((product) => product.sku)).size).toBe(detail.products.length)
    if (detail.products.length > 0) {
      expect(collection.coverSku).toBeTruthy()
      expect(detail.products.some((product) => product.sku === collection.coverSku)).toBe(true)
    }

    const tile = index.locator(`a.collection-tile[href="/collections/${collection.slug}"]`)
    await expect(tile).toHaveCount(1)
    await expect(tile).toContainText(`${collection.productCount} ${collection.productCount === 1 ? 'piece' : 'pieces'}`)
    const cover = tile.locator('img')
    await cover.scrollIntoViewIfNeeded()
    await expect(cover).toBeVisible()
    const coverDecoded = await cover.evaluate(async (image: HTMLImageElement) => {
      await image.decode()
      return image.naturalWidth > 0 && image.naturalHeight > 0
    })
    expect(coverDecoded).toBe(true)

    await tile.click()
    await expect(page).toHaveURL(new RegExp(`/collections/${collection.slug}$`))
    const detailPage = page.locator('main.collections-page')
    await expect(detailPage.getByRole('heading', { name: collection.title, level: 1 })).toBeVisible()
    await expect(detailPage.locator('.collection-product')).toHaveCount(collection.productCount)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator('main.collections-page .collection-product')).toHaveCount(collection.productCount)
    await page.goto('/collections', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main.collections-page').getByRole('heading', { name: 'Considered collections' })).toBeVisible()
  }
})
