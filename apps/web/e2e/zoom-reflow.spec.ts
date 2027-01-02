import { expect, test } from '@playwright/test'
import { installMockApi, setMotion, setTheme } from './fixtures/mockApp'

test('home remains reachable at the 640 CSS px reflow width equivalent to 200% zoom from 1280px', async ({ page }) => {
  await setTheme(page, 'dark')
  await setMotion(page, 'off')
  await installMockApi(page, { role: 'guest' })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: /Make room for better/i, level: 1 })).toBeVisible()

  // A 1280 CSS px desktop viewport at 200% browser zoom exposes approximately
  // 640 CSS px to the page. Use that reflow width directly because Playwright
  // does not control browser chrome zoom consistently across engines.
  await page.setViewportSize({ width: 640, height: 450 })
  await expect(page.getByRole('heading', { name: /Make room for better/i, level: 1 })).toBeVisible()

  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }))
  expect(dimensions.document, `document overflow at 200%-equivalent width: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(dimensions.viewport + 1)
  expect(dimensions.body, `body overflow at 200%-equivalent width: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(dimensions.viewport + 1)

  const openNavigation = page.getByRole('button', { name: 'Open navigation' })
  await expect(openNavigation).toBeVisible()
  await openNavigation.click()
  const navigation = page.getByRole('dialog', { name: 'Navigation' })
  await expect(navigation).toBeVisible()
  await expect(navigation.getByRole('link', { name: /Catalog/i })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Make room for better/i, level: 1 })).toBeVisible()
})
