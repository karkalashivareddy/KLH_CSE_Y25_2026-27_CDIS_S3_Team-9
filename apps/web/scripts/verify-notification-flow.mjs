import { webkit, expect } from '@playwright/test'

const baseURL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:15180'
const email = process.env.E2E_NOTIFICATION_EMAIL
const password = process.env.E2E_TEST_PASSWORD
const orderNumber = process.env.E2E_NOTIFICATION_ORDER_NUMBER

if (!email || !password || !orderNumber) {
  throw new Error('Set E2E_NOTIFICATION_EMAIL, E2E_TEST_PASSWORD, and E2E_NOTIFICATION_ORDER_NUMBER to isolated synthetic fixture values.')
}

const browser = await webkit.launch({ headless: true })
let context
try {
  context = await browser.newContext({ viewport: { width: 412, height: 839 }, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  const notificationResponses = []
  page.on('response', (response) => {
    if (new URL(response.url()).pathname === '/api/v1/notifications') {
      notificationResponses.push(response.status())
    }
  })

  await page.goto(`${baseURL}/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByTestId('account-page')).toBeVisible()

  await page.goto(`${baseURL}/account/notifications`)
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible()
  const notification = page.locator('article.account-notification').filter({ has: page.getByRole('link', { name: 'View order', exact: true }) })
  await expect(notification).toHaveCount(1)
  await expect(notification).toHaveClass(/is-read/)
  await expect(notification).toContainText(orderNumber)
  await expect(notification.getByRole('link', { name: 'View order', exact: true })).toHaveAttribute('href', /\/orders\/[0-9a-f-]+$/i)
  expect(notificationResponses).toContain(200)

  process.stdout.write(`PASS: WebKit mobile loaded persisted notification for ${orderNumber}; notification API statuses=${notificationResponses.join(',')}\n`)
} finally {
  if (context) await context.close()
  await browser.close()
}
