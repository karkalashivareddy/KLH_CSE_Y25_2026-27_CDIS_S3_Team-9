import { expect, test } from '@playwright/test'

test('release candidate shows only persisted published reviews and gates writing by delivered purchase', async ({ page, request }) => {
  test.skip(process.env.E2E_REVIEWS !== '1', 'Requires the isolated V23 full-catalog release-candidate API.')

  const catalogResponse = await request.get('/api/v1/products?page=0&size=1')
  expect(catalogResponse.ok()).toBeTruthy()
  const catalog = await catalogResponse.json() as { content: Array<{ id: string; sku: string; name: string }> }
  const product = catalog.content[0]
  expect(product, 'The isolated catalog must contain a product').toBeTruthy()

  const reviewsResponse = await request.get(`/api/v1/products/${product!.id}/reviews?page=0&size=10`)
  expect(reviewsResponse.ok()).toBeTruthy()
  await expect(reviewsResponse.json()).resolves.toMatchObject({
    productId: product!.id,
    reviewCount: 0,
    averageRating: 0,
    totalElements: 0,
    items: [],
  })

  await page.goto(`/products/${product!.id}`)
  const productImage = page.locator('.rc-product-gallery img.rc-detail-image')
  await expect(productImage).toBeVisible()
  await expect(productImage).toHaveAttribute('src', new RegExp(`/images/products/responsive/${product!.sku}-`))
  const reviews = page.getByRole('region', { name: 'Customer reviews' })
  await expect(reviews.getByText('No published reviews yet.', { exact: false })).toBeVisible()
  await expect(reviews.getByText(/\/ 5/)).toHaveCount(0)
  await expect(reviews.locator('.rc-review-signin').getByRole('link', { name: 'Sign in' }).first()).toBeVisible()

  const email = `review-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`
  const password = 'E2E-only-Strong-Passphrase-2026!'
  await page.goto('/register')
  await page.getByLabel('First name').fill('Review')
  await page.getByLabel('Last name').fill('Verification')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.locator('form.auth-form').getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/account$/)

  await page.goto(`/products/${product!.id}`)
  const signedInReviews = page.getByRole('region', { name: 'Customer reviews' })
  await expect(signedInReviews.getByText('A review form is available after this product has been delivered and payment confirmed.', { exact: false })).toBeVisible()
  await expect(signedInReviews.getByRole('button', { name: 'Submit for review' })).toHaveCount(0)
})
