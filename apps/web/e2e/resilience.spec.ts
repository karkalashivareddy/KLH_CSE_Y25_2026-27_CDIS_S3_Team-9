import { expect, test } from '@playwright/test'
import { installMockApi } from './fixtures/mockApp'

test.describe('resilience and error states', () => {
  test('catalog shows error and retry recovers', async ({ page }) => {
    await installMockApi(page, { role: 'guest', failProducts: true })
    await page.goto('/catalog')
    await expect(page.getByText('Products could not be loaded. Please retry.')).toBeVisible()

    // Replace the failing mock, then change a filter so the catalog refetches.
    await page.unroute('**/api/v1/**')
    await installMockApi(page, { role: 'guest' })
    const catalog = page.getByTestId('catalog-page')
    await expect(catalog).toBeVisible()
    const filterTrigger = catalog.getByRole('button', { name: 'Filter and sort' })
    if (await filterTrigger.getAttribute('aria-expanded') !== 'true') await filterTrigger.click()
    await expect(catalog.locator('#catalog-q')).toBeVisible()
    await page.locator('#catalog-q').fill('resilience')
    await page.getByRole('button', { name: 'Apply filters' }).click()
    await expect(page.getByRole('heading', { name: /Results for.*resilience/i })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Resilience Starter Kit' })).toBeVisible()
  })

  test('401/session-ended is surfaced by protected route redirect behavior', async ({ page }) => {
    await installMockApi(page, { role: 'guest' })
    await page.goto('/orders')
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  })

  test('offline banner appears after offline event', async ({ page }) => {
    await installMockApi(page, { role: 'guest' })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: /Make room for better/i, level: 1 })).toBeVisible()
    await page.context().setOffline(true)
    await page.evaluate(() => window.dispatchEvent(new Event('offline')))
    await expect(page.getByText('You are offline.', { exact: true })).toBeVisible()
    await page.context().setOffline(false)
  })

  test('cart stale/partial availability and checkout retry are observable', async ({ page }) => {
    await installMockApi(page, { role: 'customer', staleCart: true, partialProduct: true })
    await page.goto('/cart')
    await expect(page.getByRole('heading', { name: /^Cart/ })).toBeVisible()
    await expect(page.getByText(/quantity exceeds current availability/i)).toBeVisible()
    await expect(page.getByText(/this product is no longer active/i)).toBeVisible()

    let firstCheckout = true
    await page.unroute('**/api/v1/**')
    // Install the base mock first, then the checkout fault injector. Playwright
    // evaluates the most recently registered route first.
    await installMockApi(page, { role: 'customer', staleCart: true })
    await page.route('**/api/v1/**', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.pathname === '/api/v1/checkout' && request.method() === 'POST') {
        if (firstCheckout) {
          firstCheckout = false
          await route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ message: 'Insufficient available inventory' }) })
          return
        }
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            id: 'order-created-2', orderNumber: 'CR-2026-0003', status: 'CONFIRMED', paymentStatus: 'SUCCEEDED',
            subtotal: 49.99, discountAmount: 0, taxAmount: 0, shippingAmount: 0, totalAmount: 49.99, currency: 'USD',
            createdAt: '2026-11-28T12:00:00Z', updatedAt: '2026-11-28T12:00:00Z', items: [], history: [],
          }),
        })
        return
      }
      await route.fallback()
    })
    await page.goto('/checkout')
    await expect(page.getByRole('heading', { name: 'Review and place order' })).toBeVisible()
    await page.getByLabel('Recipient name').fill('Test Shopper')
    await page.getByLabel('Street address').fill('17 Sample Road')
    await page.getByLabel('City').fill('Hyderabad')
    await page.getByLabel('Postal code').fill('500001')
    await page.getByLabel('Two-letter country code').fill('IN')
    await page.getByRole('radio', { name: /Standard delivery \(demo\)/ }).check()
    await page.getByRole('button', { name: /Place order/ }).click()
    await expect(page.getByRole('alert')).toContainText('Insufficient available inventory')
    await page.getByRole('button', { name: 'Start new attempt' }).click()
    await page.getByRole('radio', { name: /Standard delivery \(demo\)/ }).check()
    await page.getByRole('button', { name: /Place order/ }).click()
    await expect(page).toHaveURL(/\/orders\/order-created-2/)
  })

  test('simulated payment notice and order error+retry are visible', async ({ page }) => {
    await installMockApi(page, { role: 'customer', failOrders: true })
    await page.goto('/orders')
    await expect(page.getByRole('alert')).toContainText('Orders could not be loaded.')

    await page.unroute('**/api/v1/**')
    await installMockApi(page, { role: 'customer' })
    await page.getByRole('button', { name: 'Retry' }).click()
    await expect(page.getByRole('heading', { name: 'Your orders' })).toBeVisible()
    await page.goto('/checkout')
    await expect(page.getByText(/simulated payment; no real payment details or charges are involved/i)).toBeVisible()
  })
})
