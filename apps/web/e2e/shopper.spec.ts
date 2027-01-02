import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { installMockApi } from './fixtures/mockApp'

const password = 'E2E-only-Strong-Passphrase-2026!'
const live = process.env.E2E_CHECKOUT === '1'
let liveProductId = process.env.E2E_PRODUCT_ID ?? ''
let fixtureName = live ? (process.env.E2E_PRODUCT_NAME ?? '') : 'Resilience Starter Kit'

async function resolveLiveProduct(page: Page) {
  if (!liveProductId) {
    const listing = await page.request.get('/api/v1/products?page=0&size=50&sort=name&direction=asc')
    expect(listing.ok(), 'The isolated API must provide a live catalog fixture').toBeTruthy()
    const payload = await listing.json() as { content?: Array<{ id: string; name: string; status: string; available_quantity: number }> }
    const product = payload.content?.find(item => item.status === 'ACTIVE' && item.available_quantity > 0)
    expect(product, 'The isolated catalog must contain an active, stocked product').toBeTruthy()
    liveProductId = product!.id
    fixtureName = process.env.E2E_PRODUCT_NAME ?? product!.name
  }

  const response = await page.request.get(`/api/v1/products/${liveProductId}`)
  expect(response.ok(), `Isolated product ${liveProductId} must be available`).toBeTruthy()
  const product = await response.json() as { id: string; name: string; status: string; available_quantity: number }
  expect(product).toMatchObject({ id: liveProductId, name: fixtureName || product.name, status: 'ACTIVE' })
  expect(product.available_quantity, `Isolated product ${liveProductId} must be stocked`).toBeGreaterThan(0)
  if (!fixtureName) fixtureName = product.name
}

async function registerAndSignIn(page: Page) {
  if (process.env.E2E_DIAGNOSTICS === '1') {
    page.on('pageerror', error => console.error(`[browser pageerror] ${error.stack ?? error.message}`))
    page.on('console', message => { if (message.type() === 'error') console.error(`[browser console] ${message.text()}`) })
    page.on('requestfailed', request => console.error(`[browser request failed] ${request.method()} ${request.url()} ${request.failure()?.errorText ?? ''}`))
    page.on('response', response => { if (response.status() >= 400) console.error(`[browser response] ${response.status()} ${response.url()}`) })
  }
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`
  if (live) {
    await resolveLiveProduct(page)
  } else {
    await installMockApi(page, { cartEmpty: true })
  }
  await page.goto('/register')
  await page.getByLabel('First name').fill('E2E')
  await page.getByLabel('Last name').fill('Shopper')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('status')).toHaveText('Account created. Sign in to continue.')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()

  const profile = page.getByTestId('account-page')
  await expect(profile.getByText(email, { exact: true })).toBeVisible()
  await expect(profile.getByRole('button', { name: 'Sign out' })).toBeVisible()
  return email
}

async function navigateToCart(page: Page) {
  await page.getByRole('link', { name: /Shopping bag, .* items/ }).click()
}

async function revealForPointer(page: Page, locator: Locator) {
  await locator.evaluate(element => {
    const rect = element.getBoundingClientRect()
    const top = rect.top + (document.scrollingElement?.scrollTop ?? window.scrollY)
    window.scrollTo({ top: Math.max(0, top - window.innerHeight / 2), behavior: 'instant' })
  })
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const position = await locator.evaluate(element => {
      const rect = element.getBoundingClientRect()
      return { top: rect.top, bottom: rect.bottom, height: innerHeight, width: innerWidth }
    })
    if (position.top >= 0 && position.bottom <= position.height) break
    if (position.width <= 700) {
      await locator.evaluate(element => {
        const rect = element.getBoundingClientRect()
        const root = document.scrollingElement
        if (!root) return
        root.scrollTo({ top: Math.max(0, root.scrollTop + rect.top - root.clientHeight / 2), behavior: 'instant' })
      })
    } else {
      await page.mouse.wheel(0, position.top - position.height / 2)
    }
  }
  await expect(locator).toBeInViewport()
}

test('customer can register, authenticate, browse the catalog, and inspect their cart', async ({ page }) => {
  await registerAndSignIn(page)
  await page.goto('/catalog')
  await expect(page.getByRole('heading', { name: 'Explore products' })).toBeVisible()
  await expect(page.getByRole('link', { name: fixtureName, exact: true })).toBeVisible()
  await expect(page.getByText('Products could not be loaded. Please retry.')).toHaveCount(0)

  await navigateToCart(page)
  await expect(page.getByRole('heading', { name: /^Cart/ })).toBeVisible()
  await expect(page.getByText('Your cart is empty')).toBeVisible()
})

test('an empty cart does not download the SKU media library', async ({ page }) => {
  await installMockApi(page, { cartEmpty: true })
  const mediaRequests: string[] = []
  page.on('request', request => {
    if (request.url().includes('/assets/merchandiseImage-')) mediaRequests.push(request.url())
  })

  await page.goto('/cart')
  await expect(page.getByTestId('cart-empty')).toBeVisible()
  expect(mediaRequests).toHaveLength(0)
})

test('a guest bag survives a reload and merges at sign-in', async ({ page }) => {
  test.skip(!live, 'Requires the isolated guest-cart and PostgreSQL runtime.')

  await resolveLiveProduct(page)
  await page.goto(`/products/${liveProductId}`)
  await page.getByRole('spinbutton', { name: 'Quantity' }).fill('2')
  await page.getByRole('button', { name: 'Add to bag' }).click()
  await expect(page.getByText('Added to your cart.')).toBeVisible()
  await navigateToCart(page)
  await expect(page.getByRole('spinbutton', { name: new RegExp(`Quantity for ${fixtureName}`) })).toHaveValue('2')
  await page.reload()
  await expect(page.getByRole('spinbutton', { name: new RegExp(`Quantity for ${fixtureName}`) })).toHaveValue('2')
  await registerAndSignIn(page)
  await navigateToCart(page)
  await expect(page.getByRole('spinbutton', { name: new RegExp(`Quantity for ${fixtureName}`) })).toHaveValue('2')
  await expect(page.getByRole('link', { name: 'Continue to checkout' })).toBeVisible()
})

test('guest bag fixture resolves to an active product page before cart changes', async ({ page }) => {
  test.skip(!live, 'Requires the isolated guest-cart and PostgreSQL runtime.')

  await resolveLiveProduct(page)
  await page.goto(`/products/${liveProductId}`)
  await expect(page.getByRole('heading', { name: fixtureName, exact: true })).toBeVisible()
  await expect(page.getByRole('spinbutton', { name: 'Quantity' })).toBeVisible()
})

test('guest can place an isolated simulated order and reopen it with the private access code', async ({ page }) => {
  test.skip(process.env.E2E_GUEST_CHECKOUT !== '1', 'Enable only against the isolated full-catalog release-candidate database.')
  const response = await page.request.get('/api/v1/products?availableOnly=true&page=0&size=24&sort=name&direction=asc')
  expect(response.ok()).toBeTruthy()
  const catalog = await response.json() as { content: Array<{ id: string; name: string; status: string; available_quantity: number }> }
  const product = catalog.content.find((item) => item.status === 'ACTIVE' && item.available_quantity > 0)
  expect(product, 'The isolated catalog must contain an active stocked product').toBeTruthy()

  await page.goto(`/products/${product!.id}`)
  await expect(page.getByRole('heading', { name: product!.name })).toBeVisible()
  await page.getByRole('button', { name: 'Add to bag' }).click()
  await expect(page.getByText('Added to your cart.')).toBeVisible()
  await navigateToCart(page)
  await page.getByRole('link', { name: 'Continue to checkout' }).click()
  await expect(page.getByTestId('guest-checkout-note')).toBeVisible()
  await page.getByLabel('Email for order updates').fill(`guest-${Date.now()}@example.test`)
  await page.getByLabel('Recipient name').fill('Isolated Guest')
  await page.getByLabel('Street address').fill('17 Synthetic Lane')
  await page.getByLabel('City').fill('Hyderabad')
  await page.getByLabel('Postal code').fill('500001')
  await page.getByLabel('Two-letter country code').fill('IN')
  await page.getByRole('radio', { name: /Standard delivery \(demo\)/ }).check()
  await page.getByRole('button', { name: /Place order/ }).click()

  await expect(page.getByRole('heading', { name: 'Your order is confirmed' })).toBeVisible()
  const orderNumber = await page.getByTestId('guest-order-number').textContent()
  const accessCode = await page.getByLabel('Private order access code').inputValue()
  expect(accessCode).toMatch(/^[A-Za-z0-9_-]{43}$/)
  expect(page.url()).not.toContain(accessCode)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Your order is confirmed' })).toBeVisible()
  await expect(page.getByLabel('Private order access code')).toHaveValue(accessCode)
  await page.goto('/guest-order')
  await expect(page.getByRole('heading', { name: 'Your order is confirmed' })).toBeVisible()
  await expect(page.getByLabel('Private order access code')).toHaveValue(accessCode)
  await expect(page.getByTestId('guest-order-number')).toHaveText(orderNumber!)
})

test('customer can add a seeded product and complete simulated checkout', async ({ page }, testInfo) => {
  test.skip(process.env.E2E_CHECKOUT !== '1', 'Set E2E_CHECKOUT=1 only in a disposable local Compose environment with an active, stocked product.')

  await registerAndSignIn(page)
  await page.getByRole('button', { name: 'Edit profile' }).click()
  await page.getByLabel('First name').fill('Updated')
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Updated.' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Welcome back, Updated.' })).toBeVisible()
  await page.getByRole('link', { name: 'Saved addresses' }).click()
  await page.getByRole('button', { name: 'Add address' }).click()
  await page.getByLabel('Address label').fill('Home')
  await page.getByLabel('Recipient name').fill('Test Shopper')
  await page.getByLabel('Street address').fill('17 Sample Road')
  await page.getByLabel('City').fill('Hyderabad')
  await page.getByLabel('Postal code').fill('500001')
  await page.getByLabel('Two-letter country code').fill('IN')
  await page.getByRole('button', { name: 'Save address' }).click()
  await expect(page.getByText('Address saved.')).toBeVisible()
  await page.goto('/catalog')
  await expect(page.getByRole('heading', { name: 'Explore products' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Explore products' })).toBeVisible()
  const wishlistButton = page.getByRole('button', { name: `Add to wishlist: ${fixtureName}` })
  await revealForPointer(page, wishlistButton)
  await wishlistButton.click()
  await expect(page.getByRole('button', { name: `Remove from wishlist: ${fixtureName}` })).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/account/wishlist')
  await expect(page.getByRole('link', { name: fixtureName, exact: true })).toBeVisible()
  await page.goto('/catalog')
  const productLink = page.getByRole('link', { name: fixtureName, exact: true })
  await revealForPointer(page, productLink)
  await productLink.click()
  await expect(page.getByRole('heading', { name: fixtureName, exact: true })).toBeVisible()
  const addButton = page.getByRole('button', { name: 'Add to cart' })
  await expect(addButton, 'Checkout requires at least one active, stocked catalog product').toBeVisible()
  await addButton.click()
  await expect(page.getByText('Added to your cart.')).toBeVisible()
  await navigateToCart(page)
  await page.getByRole('link', { name: 'Continue to checkout' }).click()
  await expect(page.getByRole('heading', { name: 'Review and place order' })).toBeVisible()
  await page.getByLabel('Use a saved address').selectOption({ label: 'Home (Default)' })
  await expect(page.getByLabel('Street address')).toHaveValue('17 Sample Road')
  await page.getByRole('radio', { name: /Standard delivery \(demo\)/ }).check()
  await page.getByRole('button', { name: /Place order/ }).click()
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/i)
  await expect(page.getByRole('heading', { name: 'Order details' })).toBeVisible()
  await expect(page.getByText('17 Sample Road', { exact: false })).toBeVisible()
  await expect(page.getByText('Payment succeeded', { exact: true })).toBeVisible()
  const orderUrl = page.url()
  await page.goto('/account/addresses')
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel('Street address').fill('63 New Address Road')
  await page.getByRole('button', { name: 'Save address' }).click()
  await expect(page.getByText('Address saved.')).toBeVisible()
  await page.goto(orderUrl)
  await expect(page.getByText('17 Sample Road', { exact: false })).toBeVisible()
  await expect(page.getByText('63 New Address Road', { exact: false })).toHaveCount(0)
  const orderId = new URL(orderUrl).pathname.split('/').at(-1)!
  const persistedOrderResponse = await page.request.get(`/api/v1/orders/${orderId}`)
  expect(persistedOrderResponse.ok()).toBeTruthy()
  const persistedOrder = await persistedOrderResponse.json() as {
    orderNumber: string; currency: string; status: string; subtotal: number; discountAmount: number
    taxAmount: number; shippingAmount: number; totalAmount: number
    shippingAddress: { line1: string } | null
    items: Array<{ sku: string; productName: string; quantity: number; unitPrice: number; lineTotal: number }>
  }
  expect(persistedOrder.shippingAddress?.line1).toBe('17 Sample Road')
  expect(persistedOrder.items.length).toBeGreaterThan(0)
  const invoiceDownloadEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download demo invoice' }).click()
  const invoiceDownload = await invoiceDownloadEvent
  const safeOrderNumber = persistedOrder.orderNumber.replace(/[^a-z\d-]/gi, '-')
  expect(invoiceDownload.suggestedFilename()).toBe(`invoice-${safeOrderNumber}.html`)
  const invoicePath = testInfo.outputPath(invoiceDownload.suggestedFilename())
  await invoiceDownload.saveAs(invoicePath)
  const invoice = await readFile(invoicePath, 'utf8')
  const formatInvoiceMoney = (value: number) => new Intl.NumberFormat(
    persistedOrder.currency === 'INR' ? 'en-IN' : 'en-US',
    { style: 'currency', currency: persistedOrder.currency, minimumFractionDigits: 2, maximumFractionDigits: 2 },
  ).format(Number(value) || 0)
  expect(invoice).toContain(`Invoice reference INV-${persistedOrder.orderNumber}`)
  expect(invoice).toContain(`Order ${persistedOrder.orderNumber}`)
  expect(invoice).toContain(`Status: ${persistedOrder.status}`)
  expect(invoice).toContain('Payment is simulated. This document is not a tax invoice.')
  expect(invoice).toContain(`>${persistedOrder.currency}</div>`)
  expect(invoice).toContain('17 Sample Road')
  expect(invoice).not.toContain('63 New Address Road')
  expect(invoice).toContain(formatInvoiceMoney(persistedOrder.subtotal))
  expect(invoice).toContain(formatInvoiceMoney(persistedOrder.discountAmount))
  expect(invoice).toContain(formatInvoiceMoney(persistedOrder.taxAmount))
  expect(invoice).toContain(formatInvoiceMoney(persistedOrder.shippingAmount))
  expect(invoice).toContain(formatInvoiceMoney(persistedOrder.totalAmount))
  for (const item of persistedOrder.items) {
    expect(invoice).toContain(item.sku)
    expect(invoice).toContain(item.productName)
    expect(invoice).toContain(`<td>${item.quantity}</td>`)
    expect(invoice).toContain(formatInvoiceMoney(item.unitPrice))
    expect(invoice).toContain(formatInvoiceMoney(item.lineTotal))
  }
  const pendingDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download demo order summary' }).click()
  const download = await pendingDownload
  expect(download.suggestedFilename()).toMatch(/^order-[a-z0-9-]+\.txt$/i)
  const downloadedPath = testInfo.outputPath(download.suggestedFilename())
  await download.saveAs(downloadedPath)
  const summary = await readFile(downloadedPath, 'utf8')
  expect(summary).toContain('Payment is simulated.')
  expect(summary).toContain('Currency INR')
  expect(summary).toContain('17 Sample Road')
  expect(summary).not.toContain('63 New Address Road')
  // Order notification projection is asynchronous (outbox -> RabbitMQ -> DB).
  // Wait for the persisted notification for this order before opening the page;
  // otherwise the page's one initial fetch can legitimately render the empty state.
  await expect.poll(async () => {
    const response = await page.request.get('/api/v1/notifications?page=0&size=50')
    if (!response.ok()) return false
    const payload = await response.json() as { content?: Array<{ orderId?: string }> }
    return payload.content?.some((item) => item.orderId === orderId) ?? false
  }, {
    message: `notification for order ${orderId} is persisted`,
    timeout: 20_000,
    intervals: [250, 500, 1_000],
  }).toBe(true)

  await page.goto('/account/notifications')
  const notification = page.locator('article.account-notification').filter({
    has: page.getByRole('link', { name: 'View order', exact: true }).and(page.locator(`a[href="/orders/${orderId}"]`)),
  })
  await expect(notification).toHaveCount(1)
  await expect(notification).toHaveClass(/is-unread/)
  const readResponse = page.waitForResponse((response) =>
    response.request().method() === 'POST' &&
    /\/api\/v1\/notifications\/[^/]+\/read$/.test(new URL(response.url()).pathname) &&
    response.status() === 204,
  )
  await notification.getByRole('button', { name: 'Mark read' }).click()
  await readResponse
  await expect(notification).toHaveClass(/is-read/)
})

test('customer can quote and redeem the server-owned AURORA10 demo promotion', async ({ page }) => {
  test.skip(process.env.E2E_CHECKOUT !== '1', 'Run only against the isolated full-catalog release-candidate database.')

  await registerAndSignIn(page)
  await page.goto(`/products/${liveProductId}`)
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await expect(page.getByText('Added to your cart.')).toBeVisible()
  await navigateToCart(page)
  await page.getByRole('link', { name: 'Continue to checkout' }).click()
  await page.getByLabel('Recipient name').fill('Promotion Test Shopper')
  await page.getByLabel('Street address').fill('21 Isolated Test Lane')
  await page.getByLabel('City').fill('Hyderabad')
  await page.getByLabel('Postal code').fill('500001')
  await page.getByLabel('Two-letter country code').fill('IN')
  await page.getByRole('radio', { name: /Standard delivery \(demo\)/ }).check()
  await page.getByLabel('Demo promotion code').fill('AURORA10')
  await page.getByRole('button', { name: 'Apply code' }).click()
  await expect(page.getByRole('status')).toContainText(/AURORA10/)
  await expect(page.getByText(/Promotion · AURORA10/)).toBeVisible()
  const placeOrder = page.getByRole('button', { name: /Place order/ })
  await expect(placeOrder).toBeEnabled()
  await expect(placeOrder).toContainText('₹')
  await placeOrder.click()
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/i)
  await expect(page.getByRole('heading', { name: 'Order details' })).toBeVisible()
  await expect(page.getByText('Demo promotion AURORA10 applied.')).toBeVisible()
  await expect(page.getByText(/Allocated coupon discount/)).toBeVisible()
})

test('checkout rejects a cart quantity that exceeds currently available stock', async ({ page }) => {
  test.skip(process.env.E2E_CHECKOUT !== '1', 'Set E2E_CHECKOUT=1 only in a disposable local Compose environment with an active, stocked product.')

  await registerAndSignIn(page)
  await page.goto('/catalog')
  const productLink = page.getByRole('link', { name: fixtureName, exact: true })
  await revealForPointer(page, productLink)
  await productLink.click()
  await expect(page.getByRole('heading', { name: fixtureName, exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await navigateToCart(page)
  const quantity = page.getByRole('spinbutton', { name: /Quantity for/ })
  await quantity.fill('999')
  await quantity.press('Enter')
  await expect(page.getByText('Quantity exceeds current availability.', { exact: false })).toBeVisible()
  await page.getByRole('link', { name: 'Continue to checkout' }).click()
  await page.getByLabel('Recipient name').fill('Test Shopper')
  await page.getByLabel('Street address').fill('17 Sample Road')
  await page.getByLabel('City').fill('Hyderabad')
  await page.getByLabel('Postal code').fill('500001')
  await page.getByLabel('Two-letter country code').fill('IN')
  await page.getByRole('radio', { name: /Standard delivery \(demo\)/ }).check()
  await page.getByRole('button', { name: /Place order/ }).click()
  await expect(page.getByRole('alert')).toContainText('Insufficient available inventory')
  await expect(page.getByRole('alert')).toContainText('Your cart has not been ordered.')
  await expect(page).toHaveURL(/\/checkout$/)
})
