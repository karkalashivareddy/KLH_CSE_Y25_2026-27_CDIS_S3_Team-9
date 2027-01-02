import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

test.describe.configure({ retries: 0 })

test('opt-in isolated registration creates one synthetic customer and verifies its account overview', async ({ page }, testInfo) => {
  test.skip(process.env.E2E_CUSTOMER_ACCOUNT !== '1', 'Opt-in only: creates one persistent synthetic customer in the isolated release database.')
  test.skip(testInfo.project.name !== 'chromium-desktop', 'Run this one-shot persistent-account check only in Chromium desktop.')
  const configuredBaseUrl = testInfo.project.use.baseURL
  test.skip(typeof configuredBaseUrl !== 'string' || new URL(configuredBaseUrl).origin !== 'http://127.0.0.1:15180', 'This check may create an account only through the isolated review app on 127.0.0.1:15180.')

  const suffix = randomUUID()
  const email = `cloudresilience-account-${suffix}@example.test`
  const password = `Cr-${randomUUID()}-aA9!`

  await page.goto('/register')
  await page.getByLabel('First name').fill('Synthetic')
  await page.getByLabel('Last name').fill('Account')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/login$/)

  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.locator('form.auth-form').getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/account$/)

  const account = page.getByTestId('account-page')
  await expect(account.getByRole('heading', { name: 'Welcome back, Synthetic.' })).toBeVisible()
  await expect(account).toContainText(email)
  await expect(account).toContainText('Your order history will appear here after your first purchase.')
  await expect(account.getByRole('link', { name: 'My orders' })).toHaveAttribute('href', '/orders')
  await expect(account.getByRole('link', { name: 'Wishlist' })).toHaveAttribute('href', '/account/wishlist')
  await expect(account.getByRole('link', { name: 'Notifications' })).toHaveAttribute('href', '/account/notifications')
  await expect(account.getByRole('link', { name: 'Saved addresses' })).toHaveAttribute('href', '/account/addresses')
  await expect(account.getByRole('link', { name: 'Shopping bag' })).toHaveAttribute('href', '/cart')
  await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Create an account', exact: true })).toHaveCount(0)

  const emailLocator = account.locator('.account-email')
  await expect(emailLocator).toBeVisible()
  await expect(emailLocator).toContainText('@example.test')

  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.evaluate(() => document.fonts.ready)
  const screenshotRoot = fileURLToPath(new URL('../../../docs/release/visual-review/screenshots/', import.meta.url))
  const desktopScreenshot = path.join(screenshotRoot, 'customer-dashboard-after-20270101.png')
  await mkdir(path.dirname(desktopScreenshot), { recursive: true })
  await page.screenshot({ path: desktopScreenshot, fullPage: true, animations: 'disabled' })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => document.fonts.ready)
  await expect(emailLocator).toBeVisible()
  await expect(emailLocator).toContainText('@example.test')
  const mobileLayout = await page.evaluate(() => ({ viewportWidth: window.innerWidth, documentWidth: document.documentElement.scrollWidth }))
  expect(mobileLayout.documentWidth).toBeLessThanOrEqual(mobileLayout.viewportWidth)
  const mobileScreenshot = path.join(screenshotRoot, 'customer-dashboard-after-20270102-mobile.png')
  await page.screenshot({ path: mobileScreenshot, fullPage: true, animations: 'disabled' })

  const capturedAt = new Date().toISOString()
  const dashboardManifestPath = fileURLToPath(new URL('../../../docs/release/visual-review/manifest.json', import.meta.url))
  const dashboardManifest = JSON.parse(await readFile(dashboardManifestPath, 'utf8')) as {
    generatedAt?: string
    candidateImageDigests?: { web?: string; api?: string }
    captures: Array<Record<string, unknown>>
  }
  const screenshotEntries = await Promise.all([
    { name: 'customer-dashboard-after', route: '/account', viewport: 'desktop-1440', file: 'screenshots/customer-dashboard-after-20270101.png', absolutePath: desktopScreenshot },
    { name: 'customer-dashboard-after', route: '/account', viewport: 'mobile-390', file: 'screenshots/customer-dashboard-after-20270102-mobile.png', absolutePath: mobileScreenshot },
  ].map(async (capture) => {
    const image = await readFile(capture.absolutePath)
    return {
      name: capture.name,
      path: capture.route,
      viewport: capture.viewport,
      theme: 'persisted application theme; authenticated synthetic customer',
      file: capture.file,
      capturedAt,
      bytes: image.byteLength,
      sha256: createHash('sha256').update(image).digest('hex').toUpperCase(),
      candidateImageDigests: dashboardManifest.candidateImageDigests,
    }
  }))
  dashboardManifest.captures = dashboardManifest.captures
    .filter((capture) => !(capture.name === 'customer-dashboard-after' && ['desktop-1440', 'mobile-390'].includes(String(capture.viewport))))
    .concat(screenshotEntries)
  dashboardManifest.generatedAt = capturedAt
  const temporaryManifestPath = `${dashboardManifestPath}.tmp`
  await writeFile(temporaryManifestPath, `${JSON.stringify(dashboardManifest, null, 2)}\n`)
  await rename(temporaryManifestPath, dashboardManifestPath)
})
