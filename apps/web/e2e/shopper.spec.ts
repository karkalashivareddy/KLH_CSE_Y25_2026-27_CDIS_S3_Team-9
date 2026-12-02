import { expect, test, type Page } from '@playwright/test'

const password = 'E2E-only-Strong-Passphrase-2026!'

async function registerAndSignIn(page: Page) {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`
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

  // The workspace sidebar is intentionally hidden below 960px; mobile exposes
  // the same signed-in state through the header menu and drawer navigation.
  if ((page.viewportSize()?.width ?? 1280) <= 960) {
    const openNavigation = page.getByRole('button', { name: 'Open navigation' })
    await expect(openNavigation).toBeVisible()
    await openNavigation.click()
    await expect(page.getByRole('navigation', { name: 'Mobile account navigation' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Mobile account navigation' }).getByRole('button', { name: 'Sign out' })).toBeVisible()
    await page.getByRole('button', { name: 'Close navigation' }).click()
    await expect(page.getByRole('main').getByText(email)).toBeVisible()
  } else {
    await expect(page.getByRole('complementary').getByText(email)).toBeVisible()
  }
  return email
}

async function navigateToCart(page: Page) {
  if ((page.viewportSize()?.width ?? 1280) <= 960) {
    await page.getByRole('button', { name: 'Open navigation' }).click()
    await page.getByRole('navigation', { name: 'Mobile account navigation' }).getByRole('link', { name: /Cart/ }).click()
  } else {
    await page.getByRole('link', { name: /Cart/ }).click()
  }
}

test('customer can register, authenticate, browse the live catalog, and inspect their cart', async ({ page }) => {
  await registerAndSignIn(page)
  await page.goto('/catalog')
  await expect(page.getByRole('heading', { name: 'Explore products' })).toBeVisible()
  await expect(page.getByText('Live catalog data from the CloudResilience API.')).toBeVisible()
  await expect(page.getByText('Products could not be loaded. Please retry.')).toHaveCount(0)

  await navigateToCart(page)
  await expect(page.getByRole('heading', { name: /^Cart/ })).toBeVisible()
  await expect(page.getByText('Your cart is empty')).toBeVisible()
})

test('customer can add a seeded product and complete simulated checkout', async ({ page }) => {
  test.skip(process.env.E2E_CHECKOUT !== '1', 'Set E2E_CHECKOUT=1 only in a disposable local Compose environment with an active, stocked product.')

  await registerAndSignIn(page)
  await page.goto('/catalog')
  await expect(page.getByRole('heading', { name: 'Explore products' })).toBeVisible()
  const addButton = page.getByRole('button', { name: 'Add to cart' }).first()
  await expect(addButton, 'Checkout requires at least one active, stocked catalog product').toBeVisible()
  await addButton.click()
  await expect(page.getByText('Added to cart.')).toBeVisible()
  await navigateToCart(page)
  await page.getByRole('link', { name: 'Continue to checkout' }).click()
  await expect(page.getByRole('heading', { name: 'Review and place order' })).toBeVisible()
  await page.getByLabel('Recipient name').fill('Test Shopper')
  await page.getByLabel('Street address').fill('17 Sample Road')
  await page.getByLabel('City').fill('Hyderabad')
  await page.getByLabel('Postal code').fill('500001')
  await page.getByLabel('Two-letter country code').fill('IN')
  await page.getByRole('button', { name: /Place order/ }).click()
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/i)
  await expect(page.getByRole('heading', { name: 'Order details' })).toBeVisible()
  await expect(page.getByText('17 Sample Road', { exact: false })).toBeVisible()
  await expect(page.getByText('Payment succeeded', { exact: true })).toBeVisible()
})

test('checkout rejects a cart quantity that exceeds currently available stock', async ({ page }) => {
  test.skip(process.env.E2E_CHECKOUT !== '1', 'Set E2E_CHECKOUT=1 only in a disposable local Compose environment with an active, stocked product.')

  await registerAndSignIn(page)
  await page.goto('/catalog')
  await page.getByRole('button', { name: 'Add to cart' }).first().click()
  await navigateToCart(page)
  const quantity = page.getByRole('spinbutton', { name: /Quantity for/ })
  await quantity.fill('999')
  await quantity.press('Enter')
  await expect(page.getByText(/only \d+ currently available/)).toBeVisible()
  await page.getByRole('link', { name: 'Continue to checkout' }).click()
  await page.getByLabel('Recipient name').fill('Test Shopper')
  await page.getByLabel('Street address').fill('17 Sample Road')
  await page.getByLabel('City').fill('Hyderabad')
  await page.getByLabel('Postal code').fill('500001')
  await page.getByLabel('Two-letter country code').fill('IN')
  await page.getByRole('button', { name: /Place order/ }).click()
  await expect(page.getByRole('alert')).toContainText('Insufficient available inventory')
  await expect(page.getByRole('alert')).toContainText('Your cart has not been ordered.')
  await expect(page).toHaveURL(/\/checkout$/)
})
