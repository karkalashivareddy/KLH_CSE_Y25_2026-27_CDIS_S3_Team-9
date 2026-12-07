import { expect, test } from '@playwright/test'

test('isolated customer can submit and reload a persisted support request', async ({ page }) => {
  test.skip(process.env.E2E_SUPPORT !== '1', 'Requires the isolated V21 release-candidate API.')

  if (process.env.E2E_DIAGNOSTICS === '1') {
    page.on('response', async (response) => {
      if (/\/api\/v1\/auth\/(register|login)$/.test(response.url()))
        console.log(`[support live auth] ${response.status()} ${response.url()}`)
    })
    page.on('requestfailed', request => console.error(`[support live request failed] ${request.method()} ${request.url()} ${request.failure()?.errorText ?? ''}`))
  }

  const email = `support-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`
  const password = 'E2E-only-Strong-Passphrase-2026!'

  await page.goto('/register')
  await page.getByLabel('First name').fill('Support')
  await page.getByLabel('Last name').fill('Verification')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/login$/)

  await expect(page.locator('#login-email')).toBeVisible()
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await expect(page.locator('#login-email')).toHaveValue(email)
  await expect(page.locator('#login-password')).toHaveValue(password)
  await page.locator('form.auth-form').getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/account$/)

  await page.goto('/account/support')
  const subject = `Delivery support ${Date.now()}`
  await page.getByLabel('Subject').fill(subject)
  await page.getByLabel('Topic').selectOption('ORDER')
  await page.getByLabel('Message').fill('Please help me confirm the status of my recent order.')
  await page.getByRole('button', { name: 'Send support request' }).click()
  await expect(page.getByRole('status')).toHaveText('Your support request was submitted.')
  await expect(page.locator('.rc-support-ticket-list').getByRole('heading', { name: subject })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: subject })).toBeVisible()
  await page.getByRole('button', { name: 'View request' }).click()
  await expect(page.getByRole('article', { name: 'Support request details' }))
    .toContainText('Please help me confirm the status of my recent order.')
})
