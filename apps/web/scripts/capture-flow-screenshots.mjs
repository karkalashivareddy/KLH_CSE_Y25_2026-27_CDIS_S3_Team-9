import { chromium } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '../../..')
const outDir = path.join(repoRoot, 'docs/ui-redesign/screenshots/current')
// Port 5174 is one of the API's configured CORS-allowed origins; registration
// through the real UI sends an Origin header and must not be rejected as a
// cross-origin request by Spring Security.
const baseURL = process.env.SCREENSHOT_BASE_URL ?? 'http://127.0.0.1:5174/'
const viewports = [
  { name: 'desktop-1440x900', width: 1440, height: 900 },
  { name: 'tablet-820x1180', width: 820, height: 1180 },
  { name: 'mobile-390x844', width: 390, height: 844 },
]
const themes = ['dark', 'light']
// Disposable TEST-DB user. Both values stay in this process only; neither is
// logged, written to evidence, or stored in the repository.
const customerEmail = `flowshot-${randomUUID()}@example.test`
const customerPassword = `Fs-${randomUUID()}-aA9!`

const manifest = {
  generatedAt: new Date().toISOString(),
  baseURL,
  build: 'production Nginx container (cloudresilience-web:flowshots)',
  motion: 'off',
  note: 'Customer routes use a disposable user registered through the real UI in the isolated TEST DB. Admin routes use a mocked ADMIN session because no admin-creation code path exists. Passwords are never persisted.',
  captures: [],
}

await mkdir(outDir, { recursive: true })
const browser = await chromium.launch()

async function prepare(page, theme, viewport) {
  await page.setViewportSize({ width: viewport.width, height: viewport.height })
  // About:blank denies localStorage. Land on the app origin first so theme
  // and motion preferences can be set before the route screenshot is taken.
  await page.goto(new URL('/', baseURL).toString(), { waitUntil: 'domcontentloaded' })
  await page.evaluate((value) => {
    localStorage.setItem('cr-theme', value)
    localStorage.setItem('cr-motion', 'off')
  }, theme)
}

async function capture(page, routeName, routePath, theme, viewport, authMode) {
  await page.goto(new URL(routePath, baseURL).toString(), { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => globalThis.document.fonts.ready)
  await page.waitForTimeout(250)
  const file = path.join(outDir, `flow-${theme}-${viewport.name}-${routeName}.png`)
  await page.screenshot({ path: file })
  manifest.captures.push({
    theme,
    viewport: viewport.name,
    size: `${viewport.width}x${viewport.height}`,
    route: routePath,
    authMode,
    file: path.relative(repoRoot, file).replaceAll('\\', '/'),
  })
  process.stdout.write(`captured ${path.basename(file)}\n`)
}

try {
  const customerContext = await browser.newContext({ viewport: viewports[0], deviceScaleFactor: 1, colorScheme: 'dark', reducedMotion: 'reduce' })
  const page = await customerContext.newPage()

  // Real UI registration in the isolated TEST database. Password never leaves memory.
  await page.goto(new URL('/register', baseURL).toString(), { waitUntil: 'domcontentloaded' })
  await page.getByLabel('First name').fill('Flow')
  await page.getByLabel('Last name').fill('Capture')
  await page.getByLabel('Email').fill(customerEmail)
  await page.getByLabel('Password', { exact: true }).fill(customerPassword)
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByText('Account created. Sign in to continue.').waitFor()
  await page.getByLabel('Email').fill(customerEmail)
  await page.getByLabel('Password', { exact: true }).fill(customerPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('complementary').getByText(customerEmail).waitFor()

  // Create one real simulated order so the orders page has content.
  await page.goto(new URL('/catalog', baseURL).toString(), { waitUntil: 'domcontentloaded' })
  const productHref = await page.locator('a[href^="/products/"]').first().getAttribute('href')
  if (!productHref) throw new Error('No product detail link found in the live catalog')
  const addResponse = page.waitForResponse((response) =>
    response.url().includes('/api/v1/cart/items') && response.request().method() === 'POST')
  await page.getByRole('button', { name: 'Add to cart' }).first().click()
  const added = await addResponse
  if (added.status() !== 200) throw new Error(`Real cart write failed with HTTP ${added.status()}`)
  await page.goto(new URL('/cart', baseURL).toString(), { waitUntil: 'domcontentloaded' })
  await page.getByRole('link', { name: 'Continue to checkout' }).waitFor()
  await page.getByRole('link', { name: 'Continue to checkout' }).click()
  await page.getByLabel('Recipient name').fill('Test Shopper')
  await page.getByLabel('Street address').fill('17 Sample Road')
  await page.getByLabel('City').fill('Hyderabad')
  await page.getByLabel('Postal code').fill('500001')
  await page.getByLabel('Two-letter country code').fill('IN')
  await page.getByRole('button', { name: /Place order/ }).click()
  await page.getByRole('heading', { name: 'Order details' }).waitFor()

  const customerRoutes = [
    { name: 'catalog', path: '/catalog' },
    { name: 'product-detail', path: productHref },
    { name: 'cart', path: '/cart' },
    { name: 'checkout', path: '/checkout' },
    { name: 'orders', path: '/orders' },
  ]
  for (const theme of themes) {
    for (const viewport of viewports) {
      await prepare(page, theme, viewport)
      for (const route of customerRoutes) {
        await capture(page, route.name, route.path, theme, viewport, 'real-customer-ui')
      }
    }
  }
  await customerContext.close()

  const guestContext = await browser.newContext({ viewport: viewports[0], deviceScaleFactor: 1, colorScheme: 'dark', reducedMotion: 'reduce' })
  const guestPage = await guestContext.newPage()
  for (const theme of themes) {
    for (const viewport of viewports) {
      await prepare(guestPage, theme, viewport)
      await capture(guestPage, 'login', '/login', theme, viewport, 'guest')
      await capture(guestPage, 'registration', '/register', theme, viewport, 'guest')
    }
  }
  await guestContext.close()

  const adminContext = await browser.newContext({ viewport: viewports[0], deviceScaleFactor: 1, colorScheme: 'dark', reducedMotion: 'reduce' })
  const adminPage = await adminContext.newPage()
  const adminUser = { id: '22222222-2222-4222-8222-222222222222', email: 'admin@example.test', firstName: 'Alex', lastName: 'Admin', roles: ['ADMIN', 'CUSTOMER'] }
  const sampleProduct = { id: '30000000-0000-4000-8000-000000000001', sku: 'SHOT-ADMIN-001', name: 'Simulated Edge Kit', slug: 'simulated-edge-kit', short_description: 'Sample admin catalog item', description: 'Sample data for screenshot evidence.', price: 149.5, currency: 'USD', category_id: '40000000-0000-4000-8000-000000000001', category_name: 'Core Kits', status: 'ACTIVE', available_quantity: 12 }
  await adminPage.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname
    const body = (status, value) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(value) })
    if (p === '/api/v1/health') return body(200, { status: 'UP', application: 'cloudresilience-api' })
    if (p === '/api/v1/auth/csrf') return body(200, { headerName: 'X-CSRF-TOKEN', token: 'mock-csrf-token' })
    if (p === '/api/v1/auth/me') return body(200, adminUser)
    if (p === '/api/v1/admin/access-check') return body(200, { authorization: 'ADMIN' })
    if (p === '/api/v1/admin/categories') return body(200, [{ id: sampleProduct.category_id, name: 'Core Kits', slug: 'core-kits', description: 'Sample', active: true }])
    if (p === '/api/v1/admin/products') return body(200, { content: [sampleProduct], page: 0, size: 20, totalElements: 1, totalPages: 1 })
    if (p === '/api/v1/admin/orders/summary') return body(200, { totalOrders: 1, byStatus: { CONFIRMED: 1 } })
    if (p === '/api/v1/admin/orders') return body(200, { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })
    return body(404, { message: `Unhandled mock: ${p}` })
  })
  const adminRoutes = [
    { name: 'admin', path: '/admin' },
    { name: 'admin-catalog', path: '/admin/catalog' },
    { name: 'admin-orders', path: '/admin/orders' },
  ]
  for (const theme of themes) {
    for (const viewport of viewports) {
      await prepare(adminPage, theme, viewport)
      for (const route of adminRoutes) {
        await capture(adminPage, route.name, route.path, theme, viewport, 'mock-admin-session')
      }
    }
  }
  await adminContext.close()
} finally {
  await browser.close()
}

await writeFile(path.join(outDir, 'flow-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
process.stdout.write(`Captured ${manifest.captures.length} flow screenshots\n`)
