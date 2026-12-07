import { expect, test } from '@playwright/test'

const enabled = process.env.E2E_RECOVERY === '1'
const mailpitApi = process.env.E2E_MAILPIT_API ?? 'http://127.0.0.1:18026'
const originalPassword = 'Recoverable-E2E-Current-2026!'
const replacementPassword = 'Recovered-E2E-Passphrase-2026!'

// Run this live spec with --workers=1: the isolated API applies a real Redis
// per-client recovery cooldown shared across browser projects.
test('customer can recover a password from the local mail sink with a single-use link', async ({ page, request }) => {
  test.skip(!enabled, 'Requires an isolated API configured with the local Mailpit sink; never run against customer data.')

  const email = `recovery-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.test`
  await page.goto('/register')
  await page.getByLabel('First name').fill('Recovery')
  await page.getByLabel('Last name').fill('Fixture')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(originalPassword)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/login$/)

  await page.goto('/forgot-password')
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Request recovery link' }).click()
  await expect(page.getByRole('status')).toContainText('look for a recovery link')

  let messageText = ''
  await expect.poll(async () => {
    const listResponse = await request.get(`${mailpitApi}/api/v1/messages`)
    expect(listResponse.ok()).toBeTruthy()
    const list = await listResponse.json() as { messages?: Array<{ ID?: string; To?: unknown }> }
    const message = list.messages?.find((candidate) => JSON.stringify(candidate.To ?? '').toLowerCase().includes(email.toLowerCase()))
    if (!message?.ID) return ''
    const detailResponse = await request.get(`${mailpitApi}/api/v1/message/${encodeURIComponent(message.ID)}`)
    expect(detailResponse.ok()).toBeTruthy()
    const detail = await detailResponse.json() as { Text?: string }
    messageText = detail.Text ?? ''
    return messageText
  }, { timeout: 15_000 }).toContain('#token=')

  const token = messageText.match(/#token=([A-Za-z0-9_-]{43})/)?.[1]
  expect(token).toBeTruthy()
  const resetUrl = `/reset-password#token=${token}`
  await page.goto(resetUrl)
  await page.getByLabel('New password', { exact: true }).fill(replacementPassword)
  await page.getByLabel('Confirm new password', { exact: true }).fill(replacementPassword)
  await page.getByRole('button', { name: 'Reset password' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('status')).toContainText('Password reset')

  await page.goto(resetUrl)
  await page.getByLabel('New password', { exact: true }).fill('Another-Recovery-Password-2026!')
  await page.getByLabel('Confirm new password', { exact: true }).fill('Another-Recovery-Password-2026!')
  await page.getByRole('button', { name: 'Reset password' }).click()
  await expect(page.getByRole('alert')).toBeVisible()

  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(originalPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toBeVisible()

  await page.getByLabel('Password', { exact: true }).fill(replacementPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByTestId('account-page')).toBeVisible()
})

test('changing a password clears the session and requires the new credential', async ({ page }) => {
  test.skip(!enabled, 'Requires the isolated latest-schema account runtime; never run against customer data.')

  const email = `security-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.test`
  await page.goto('/register')
  await page.getByLabel('First name').fill('Security')
  await page.getByLabel('Last name').fill('Fixture')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(originalPassword)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/login$/)
  // The URL updates before the lazy login route has replaced the registration
  // form. Wait for its heading so credential entry targets the mounted form.
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(originalPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByTestId('account-page')).toBeVisible()

  await page.goto('/account/security')
  await page.getByLabel('Current password').fill(originalPassword)
  await page.getByLabel('New password', { exact: true }).fill(replacementPassword)
  await page.getByLabel('Confirm new password', { exact: true }).fill(replacementPassword)
  await page.getByRole('button', { name: 'Change password' }).click()
  await expect(page).toHaveURL(/\/login$/)
  // /login is lazy-loaded; the shared route fallback also exposes a status
  // message until the real form mounts, so wait for the form before asserting
  // its one-time success notice.
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('Password changed')

  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(originalPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByLabel('Password', { exact: true }).fill(replacementPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  // The auth guard preserves the original protected destination after login.
  await expect(page).toHaveURL(/\/account\/security$/)
  await expect(page.getByRole('heading', { name: 'Account security' })).toBeVisible()
})
