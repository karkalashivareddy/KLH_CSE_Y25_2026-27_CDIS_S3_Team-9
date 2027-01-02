/* global document, window */
import { chromium } from 'playwright'

const baseUrl = process.env.E2E_WEB_URL ?? 'http://127.0.0.1:15180'
const email = process.env.E2E_ADMIN_EMAIL
const password = process.env.E2E_ADMIN_PASSWORD
if (!email || !password) throw new Error('Set isolated administrator credentials in E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.')

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const page = await context.newPage()
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
try {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded' })
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 15000 })

  const reportResponse = page.waitForResponse((response) => response.url().includes('/api/v1/admin/analytics') && response.request().method() === 'GET')
  await page.goto(`${baseUrl}/admin/analytics`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Order analytics', exact: true }).waitFor()
  const response = await reportResponse
  if (!response.ok()) throw new Error(`Analytics API returned ${response.status()}.`)
  const report = await response.json()
  if (report.timeZone !== 'UTC' || !Array.isArray(report.topProducts) || !report.byStatus) throw new Error('Analytics response is missing its documented aggregate fields.')
  await page.getByText('Net collected', { exact: true }).waitFor()
  await page.getByRole('heading', { name: 'Paid product performance' }).waitFor()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Order analytics', exact: true }).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  if (overflow) throw new Error('Analytics page has horizontal overflow at 390px.')
  if (errors.length) throw new Error(`Browser errors: ${errors.join(' | ')}`)
  process.stdout.write(`PASS live admin analytics API, UTC date range, persisted page refresh, mobile width; orders=${report.totalOrders}; paid=${report.paidOrders}; products=${report.topProducts.length}\n`)
} finally {
  await context.close()
  await browser.close()
}
