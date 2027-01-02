import { chromium } from 'playwright'
import { readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/* global document */

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const reviewRoot = path.join(repo, 'docs/release/visual-review')
const base = process.env.E2E_WEB_URL ?? 'http://127.0.0.1:15180'
const credentials = {
  admin: { email: process.env.E2E_ADMIN_EMAIL, password: process.env.E2E_ADMIN_PASSWORD },
  customer: { email: process.env.E2E_CUSTOMER_EMAIL, password: process.env.E2E_CUSTOMER_PASSWORD },
}
for (const [role, value] of Object.entries(credentials)) {
  if (!value.email || !value.password) throw new Error(`Authorized synthetic ${role} credentials are required in the process environment.`)
}
const baseUrl = new URL(base)
if (baseUrl.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(baseUrl.hostname))
  throw new Error('Authenticated screenshots are restricted to the local HTTP review application.')

const viewports = [
  { name: 'desktop-1440', width: 1440, height: 1000 },
  { name: 'mobile-390', width: 390, height: 844 },
]
const customerRoutes = [
  ['customer-dashboard', '/account'],
  ['customer-addresses', '/account/addresses'],
  ['customer-wishlist', '/account/wishlist'],
  ['customer-notifications', '/account/notifications'],
  ['customer-security', '/account/security'],
  ['customer-support', '/account/support'],
  ['customer-order-history', '/orders'],
]
const adminRoutes = [
  ['admin-dashboard', '/admin'],
  ['admin-customers', '/admin/customers'],
  ['admin-products-categories', '/admin/catalog'],
  ['admin-variants-inventory', '/admin/product-variants'],
  ['admin-product-media', '/admin/product-media'],
  ['admin-review-moderation', '/admin/reviews'],
  ['admin-order-fulfillment', '/admin/orders'],
  ['admin-promotions', '/admin/promotions'],
  ['admin-returns', '/admin/returns'],
  ['admin-analytics', '/admin/analytics'],
  ['admin-audit', '/admin/audit'],
  ['admin-support', '/admin/support'],
]
const captures = []
const failures = []
const browser = await chromium.launch({ headless: true })

async function signIn(page, account) {
  await page.goto(new URL('/login', baseUrl).href, { waitUntil: 'domcontentloaded' })
  await page.locator('#login-email').fill(account.email)
  await page.locator('#login-password').fill(account.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 15000 })
}

async function capture(page, name, route, viewport) {
  const response = await page.goto(new URL(route, baseUrl).href, { waitUntil: 'domcontentloaded' })
  if (!response?.ok()) throw new Error(`${route}: document returned ${response?.status() ?? 'no response'}`)
  if (new URL(page.url()).pathname === '/login') throw new Error(`${route}: authentication redirected to login`)
  await page.locator('main h1').first().waitFor({ state: 'visible', timeout: 20000 })
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {})
  await page.evaluate(() => document.fonts.ready)
  const file = `screenshots/${name}-${viewport.name}.png`
  await page.screenshot({ path: path.join(reviewRoot, file), fullPage: true })
  captures.push({ name, path: route, viewport: viewport.name, theme: 'persisted application theme', file })
}

try {
  const manifest = JSON.parse(await readFile(path.join(reviewRoot, 'manifest.json'), 'utf8'))
  for (const viewport of viewports) {
    for (const [role, routes, account] of [
      ['customer', customerRoutes, credentials.customer],
      ['admin', adminRoutes, credentials.admin],
    ]) {
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, reducedMotion: 'reduce' })
      try {
        const page = await context.newPage()
        await signIn(page, account)
        for (const [name, route] of routes) {
          try {
            await capture(page, name, route, viewport)
            if (name === 'customer-order-history') {
              const href = await page.locator('a[href^="/orders/"]').first().getAttribute('href').catch(() => null)
              if (href) {
                await capture(page, 'customer-order-detail-tracking', href, viewport)
                const invoiceButton = page.getByRole('button', { name: 'Download demo invoice' })
                if (await invoiceButton.count()) {
                  const downloadPromise = page.waitForEvent('download')
                  await invoiceButton.click()
                  const download = await downloadPromise
                  const invoicePage = await context.newPage()
                  await invoicePage.setContent(await readFile(await download.path(), 'utf8'), { waitUntil: 'domcontentloaded' })
                  await invoicePage.getByRole('heading', { name: 'CloudResilience' }).waitFor({ state: 'visible' })
                  const invoiceFile = `screenshots/customer-invoice-${viewport.name}.png`
                  await invoicePage.screenshot({ path: path.join(reviewRoot, invoiceFile), fullPage: true })
                  captures.push({ name: 'customer-downloaded-invoice', path: href, viewport: viewport.name, theme: 'downloaded order-time invoice HTML', file: invoiceFile })
                  await invoicePage.close()
                } else failures.push({ role, viewport: viewport.name, name: 'customer-downloaded-invoice', route: href, error: 'The persisted order detail has no invoice download control.' })
              } else failures.push({ role, viewport: viewport.name, name: 'customer-order-detail-tracking', route, error: 'No persisted order is available for this synthetic customer.' })
            }
          } catch (error) {
            failures.push({ role, viewport: viewport.name, name, route, error: error instanceof Error ? error.message : String(error) })
          }
        }
        if (role === 'admin') {
          for (const [name, route] of [
            ['admin-customer-detail', '/admin/customers'],
            ['admin-order-detail', '/admin/orders'],
          ]) {
            try {
              await page.goto(new URL(route, baseUrl).href, { waitUntil: 'domcontentloaded' })
              const link = page.locator(route === '/admin/customers' ? 'a[href^="/admin/customers/"]' : 'a[href^="/admin/orders/"]').first()
              const href = await link.getAttribute('href', { timeout: 5000 })
              if (href && href !== route) await capture(page, name, href, viewport)
              else failures.push({ role, viewport: viewport.name, name, route, error: 'No persisted detail link is available for this synthetic account.' })
            } catch (error) {
              failures.push({ role, viewport: viewport.name, name, route, error: error instanceof Error ? error.message : String(error) })
            }
          }
        }
      } finally {
        await context.close()
      }
    }
  }
  const capturedKeys = new Set(captures.map(({ name, viewport }) => `${name}:${viewport}`))
  manifest.captures = manifest.captures.filter(({ name, viewport }) => !capturedKeys.has(`${name}:${viewport}`)).concat(captures)
  manifest.authenticatedGeneratedAt = new Date().toISOString()
  manifest.authenticatedCaptureFailures = failures
  const manifestPath = path.join(reviewRoot, 'manifest.json')
  const temporaryManifestPath = `${manifestPath}.tmp`
  await writeFile(temporaryManifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  await rename(temporaryManifestPath, manifestPath)
  process.stdout.write(JSON.stringify({ captured: captures.length, failures }, null, 2) + '\n')
  if (failures.length) process.exitCode = 1
} finally {
  await browser.close()
}
