import { expect, test } from '@playwright/test'

test('store navigation is merchandising-led and contains no engineering promotion', async ({ page }) => {
  await page.goto('/')
  const mobile = (page.viewportSize()?.width ?? 1280) <= 850
  if (mobile) {
    await page.getByRole('button', { name: 'Open navigation' }).click()
    const drawer = page.getByRole('dialog', { name: 'Navigation' })
    await expect(drawer.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible()
    await drawer.getByText('Shop departments').click()
    await expect(drawer.getByRole('link', { name: 'Product catalog' })).toBeVisible()
  } else {
    const navigation = page.getByRole('navigation', { name: 'Store navigation' })
    await expect(navigation).toBeVisible()
    await expect(navigation.getByRole('link', { name: 'The edit' })).toBeVisible()
    await expect(navigation.getByRole('link', { name: 'Shop all', exact: true })).toBeVisible()
  }
  await expect(page.getByText('A LITTLE MORE BENEATH THE SURFACE')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Explore how it works' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'How it works' })).toHaveCount(0)
})

test('removed engineering URLs return shoppers to the storefront not-found experience', async ({ page }) => {
  for (const path of ['/platform', '/architecture', '/recovery', '/overview', '/engineering']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: 'This page isn’t here.' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to the shop' })).toBeVisible()
  }
})

test('customer account popover and overview render isolated signed-in fixture data', async ({ page }, testInfo) => {
  // Isolated deterministic browser fixture; never contacts the customer database.
  await page.route('**/api/v1/auth/me', route => route.fulfill({ json: { id: 'customer-demo', email: 'customer@example.test', firstName: 'Jordan', lastName: 'Davis', roles: ['CUSTOMER'] } }))
  await page.route('**/api/v1/cart', route => route.fulfill({ json: { cartId: null, items: [], itemCount: 0, totalQuantity: 0, subtotal: 0, currency: 'INR' } }))
  await page.route('**/api/v1/wishlist', route => route.fulfill({ json: [] }))
  const sampleOrder = { id: 'order-demo', orderNumber: 'CR-DEMO-1024', status: 'SHIPPED', paymentStatus: 'SUCCEEDED', subtotal: 1499, discountAmount: 0, taxAmount: 0, shippingAmount: 0, totalAmount: 1499, currency: 'INR', createdAt: '2026-12-02T09:30:00Z', updatedAt: '2026-12-03T09:30:00Z', items: [{ itemId: 'item-demo', productId: 'product-demo', sku: 'CR-02-01-01', productName: 'Arc Compact Keyboard', unitPrice: 1499, quantity: 1, lineTotal: 1499, createdAt: '2026-12-02T09:30:00Z' }], history: [] }
  await page.route('**/api/v1/orders?*', route => route.fulfill({ json: { content: [sampleOrder], page: 0, size: 5, totalElements: 1, totalPages: 1 } }))
  await page.route('**/api/v1/categories', route => route.fulfill({ json: [] }))
  await page.goto('/account')
  await expect(page.getByRole('heading', { name: 'Welcome back, Jordan.' })).toBeVisible()
  await expect(page.getByTestId('account-page').getByRole('heading', { name: 'Your account' })).toBeVisible()
  await expect(page.getByText('CR-DEMO-1024')).toBeVisible()
  await page.getByLabel('Account menu for Jordan Davis').click()
  const menu = page.getByRole('region', { name: 'Account menu' })
  await expect(menu.getByText('Jordan Davis')).toBeVisible()
  await expect(menu.getByRole('link', { name: 'My orders and tracking' })).toHaveAttribute('href', '/orders')
  await expect(menu.getByRole('link', { name: 'Saved products' })).toHaveAttribute('href', '/account/wishlist')
  await expect(menu.getByRole('button', { name: 'Sign out' })).toBeVisible()
  const viewport = page.viewportSize()
  const variant = (viewport?.width ?? 1280) < 700 ? 'mobile' : 'desktop'
  await page.screenshot({ path: testInfo.outputPath(`account-overview-${variant}-fixture.png`), fullPage: true })
})
