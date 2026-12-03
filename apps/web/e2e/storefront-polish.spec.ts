import { expect, test } from '@playwright/test'
import { installMockApi } from './fixtures/mockApp'

test('storefront route changes land at the top and product cards respond to pointer movement', async ({ page }) => {
  await installMockApi(page, { role: 'guest' })
  await page.goto('/catalog', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Explore products' })).toBeVisible()
  await expect(page.getByTestId('product-card').first()).toBeVisible()
  const photoSources = await page.locator('.rc-card-image').evaluateAll(images => images.map(image => image.getAttribute('src')))
  expect(new Set(photoSources).size).toBe(photoSources.length)

  await page.evaluate(() => window.scrollTo(0, 360))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  const startTone = await page.locator('.aurora-store').getAttribute('data-scroll-tone')

  const card = page.getByTestId('product-card').first()
  await card.hover()
  await expect.poll(() => card.getAttribute('style')).toContain('--pointer-x')
  const hoveredTransform = await card.evaluate(element => getComputedStyle(element).transform)
  expect(hoveredTransform).not.toBe('none')
  await expect.poll(() => page.locator('.aurora-store').getAttribute('data-scroll-tone')).not.toBe('0')
  expect(startTone).not.toBeNull()

  await card.getByRole('link', { name: 'Resilience Starter Kit' }).click()
  await expect(page.getByRole('heading', { name: 'Resilience Starter Kit' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await expect(page.getByRole('heading', { name: 'Product overview' })).toBeVisible()
  const artworkBounds = await page.locator('.rc-detail .product-placeholder').boundingBox()
  expect(artworkBounds).not.toBeNull()
  expect(Math.abs((artworkBounds?.width ?? 0) - (artworkBounds?.height ?? 0))).toBeLessThan((artworkBounds?.width ?? 0) * 0.08)
})

