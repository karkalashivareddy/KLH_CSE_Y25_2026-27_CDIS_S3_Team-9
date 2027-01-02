import { expect, test } from '@playwright/test'
import { installMockApi } from './fixtures/mockApp'

test('homepage department CTA reveals populated departments and routes to the selected category', async ({ page }) => {
  await installMockApi(page, { role: 'guest' })
  await page.goto('/', { waitUntil: 'domcontentloaded' })

  await page.getByRole('link', { name: /Explore departments/i }).click()
  const departments = page.getByRole('navigation', { name: 'Shop by department' })
  await expect(departments).toBeVisible()
  await expect(departments.getByRole('link')).toHaveCount(2)

  const coreKits = departments.getByRole('link', { name: /Core Kits/ })
  await expect(coreKits).toHaveAttribute('href', '/catalog?categoryId=cat-core')
  await coreKits.click()
  await expect(page).toHaveURL(/\/catalog\?categoryId=cat-core$/)
  await expect(page.getByRole('heading', { name: 'Core Kits' })).toBeVisible()
})

test('mobile catalog stacks product price and stock status in card metadata', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await installMockApi(page, { role: 'guest' })
  await page.goto('/catalog', { waitUntil: 'domcontentloaded' })

  const metadata = page.getByTestId('product-card').first().locator('.rc-card-meta')
  await expect(metadata).toBeVisible()
  await expect(metadata.locator('strong')).toBeVisible()
  await expect(metadata.locator('span')).toBeVisible()
  await expect.poll(() => metadata.evaluate(element => getComputedStyle(element).flexDirection)).toBe('column')
})

test('lazy storefront routes keep cumulative layout shift below the release limit', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'The Layout Instability API used for CLS is Chromium-specific.')
  await installMockApi(page, { role: 'guest' })
  await page.addInitScript(() => {
    const target = window as typeof window & { __cloudResilienceCls?: number }
    target.__cloudResilienceCls = 0
    if (!PerformanceObserver.supportedEntryTypes.includes('layout-shift')) return
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & { value: number; hadRecentInput: boolean }
        if (!shift.hadRecentInput) target.__cloudResilienceCls = (target.__cloudResilienceCls ?? 0) + shift.value
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })

  await page.goto('/login', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await page.waitForTimeout(500)
  const cls = await page.evaluate(() => (window as typeof window & { __cloudResilienceCls?: number }).__cloudResilienceCls ?? 0)
  expect(cls).toBeLessThan(0.1)
})

test('storefront route changes land at the top and product cards respond to pointer movement', async ({ page }) => {
  await installMockApi(page, { role: 'guest' })
  await page.goto('/catalog', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Explore products' })).toBeVisible()
  await expect(page.getByTestId('product-card').first()).toBeVisible()
  const photoSources = await page.locator('.rc-card-image').evaluateAll(images => images.map(image => image.getAttribute('src')))
  expect(new Set(photoSources).size).toBe(photoSources.length)

  const card = page.getByTestId('product-card').first()
  await card.hover()
  await expect.poll(() => card.getAttribute('style')).toContain('--pointer-x')
  const hoveredTransform = await card.evaluate(element => getComputedStyle(element).transform)
  expect(hoveredTransform).not.toBe('none')
  await page.evaluate(() => window.scrollTo({ top: 720, behavior: 'instant' }))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(220)

  await card.getByRole('link', { name: 'Resilience Starter Kit' }).click()
  await expect(page.getByRole('heading', { name: 'Resilience Starter Kit' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await expect(page.getByRole('heading', { name: 'Product overview' })).toBeVisible()
  const artworkBounds = await page.locator('.rc-detail .product-placeholder').boundingBox()
  expect(artworkBounds).not.toBeNull()
  expect((artworkBounds?.width ?? 0) / (artworkBounds?.height ?? 1)).toBeCloseTo(4 / 5, 1)
})

test('the storefront atmosphere follows the visible editorial section', async ({ page }) => {
  await installMockApi(page, { role: 'guest' })
  await page.goto('/')
  const store = page.locator('.aurora-store')
  const initial = await store.getAttribute('data-atmosphere-mood')
  // The discovery wrapper grows from a compact prompt into the editorial
  // catalog when its observer activates. Scroll to a stable coordinate past
  // the wrapper instead of asking Playwright to stabilize a changing box.
  await page.evaluate(() => {
    const anchor = document.querySelector('.home-discovery-anchor')
    if (!anchor) throw new Error('Homepage discovery anchor is missing')
    document.documentElement.style.scrollBehavior = 'auto'
    window.scrollTo(0, anchor.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.45)
  })
  const story = page.getByRole('region', { name: 'A considered edit for work, travel and home' })
  await expect(story).toBeAttached()
  await story.locator('.home-story-travel').evaluate((element) => {
    const bounds = element.getBoundingClientRect()
    window.scrollTo(0, bounds.top + window.scrollY - window.innerHeight * 0.35)
  })
  await expect.poll(() => store.getAttribute('data-atmosphere-mood')).toBe('sand')
  expect(initial).not.toBe('sand')
})

test('mobile navigation close control remains above the sticky header', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1280) > 700, 'mobile drawer stacking is only relevant on compact layouts')
  await installMockApi(page, { role: 'guest' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open navigation' }).click()
  const dialog = page.getByRole('dialog', { name: 'Navigation' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Close navigation' }).click()
  await expect(dialog).toHaveCount(0)
})

