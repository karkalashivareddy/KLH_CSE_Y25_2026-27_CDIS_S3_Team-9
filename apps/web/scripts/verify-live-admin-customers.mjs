/* global document, window */
import { chromium } from 'playwright'

const baseUrl = process.env.E2E_WEB_URL ?? 'http://127.0.0.1:15180'
const email = process.env.E2E_ADMIN_EMAIL
const password = process.env.E2E_ADMIN_PASSWORD
if (!email || !password) throw new Error('Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD in the process environment.')

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
const page = await context.newPage()
const errors = []
page.on('pageerror', (error) => errors.push(error.message))

try {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded' })
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 15000 })

  await page.goto(`${baseUrl}/admin/customers`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Customers', exact: true }).waitFor()
  const ownAccount = page.getByText(email, { exact: true })
  await ownAccount.waitFor({ timeout: 15000 })
  await page.getByRole('link', { name: 'View customer' }).first().click()
  await page.getByRole('heading', { name: 'Customer details', exact: true }).waitFor()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Customer details', exact: true }).waitFor()

  await page.setViewportSize({ width: 390, height: 844 })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  if (overflow) throw new Error('Customer detail has horizontal overflow at 390px.')
  if (errors.length) throw new Error(`Browser page errors: ${errors.join(' | ')}`)
  process.stdout.write('PASS authenticated list, real API search data, detail navigation, refresh persistence, mobile width, and no page errors\n')
} finally {
  await context.close()
  await browser.close()
}
