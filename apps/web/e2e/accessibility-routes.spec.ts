import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { installMockApi, mockProducts, setMotion, setTheme } from './fixtures/mockApp'

const axeTags = ['wcag2a', 'wcag2aa', 'wcag22a', 'wcag22aa']

async function expectNoAxeViolations(page: Page, state: string) {
  const results = await new AxeBuilder({ page }).withTags(axeTags).analyze()
  expect(results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    targets: violation.nodes.map((node) => node.target),
  })), `${state} WCAG 2.2 A/AA axe scan`).toEqual([])
}

async function prepare(page: Page, role: 'guest' | 'customer' = 'guest') {
  await setTheme(page, 'dark')
  await setMotion(page, 'off')
  await installMockApi(page, { role, catalogPreloadProduct: true })
}

const collectionProduct = {
  ...mockProducts[0],
  sku: 'CR-11-04-02',
  name: 'Active Bottle carrier',
  slug: 'active-bottle-carrier-cr-11-04-02',
}

const collection = {
  id: 'collection-accessibility-1',
  slug: 'workspace-edit',
  title: 'The Workspace Edit',
  description: 'A considered workspace collection for this accessibility fixture.',
  displayOrder: 1,
  productCount: 1,
  coverSku: collectionProduct.sku,
  coverName: collectionProduct.name,
}

async function installCollectionApi(page: Page) {
  await page.route('**/api/v1/collections**', async (route) => {
    const pathname = new URL(route.request().url()).pathname
    if (pathname === '/api/v1/collections') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([collection]) })
      return
    }
    if (pathname === `/api/v1/collections/${collection.slug}`) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ...collection, products: [collectionProduct] }),
      })
      return
    }
    await route.fallback()
  })
}

test('register form has no axe WCAG 2.2 A/AA violations', async ({ page }) => {
  await prepare(page)
  await page.goto('/register', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Create customer account' })).toBeVisible()
  await expectNoAxeViolations(page, 'register form')
})

test('collections index has no axe WCAG 2.2 A/AA violations', async ({ page }) => {
  await prepare(page)
  await installCollectionApi(page)
  await page.goto('/collections', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Considered collections' })).toBeVisible()
  await expect(page.getByRole('link', { name: /The Workspace Edit/ })).toBeVisible()
  await expectNoAxeViolations(page, 'collections index')
})

test('collection detail has no axe WCAG 2.2 A/AA violations', async ({ page }) => {
  await prepare(page)
  await installCollectionApi(page)
  await page.goto(`/collections/${collection.slug}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: collection.title })).toBeVisible()
  await expect(page.locator('.collection-product')).toHaveCount(1)
  await expectNoAxeViolations(page, 'collection detail')
})

test('product detail gallery lightbox has no axe WCAG 2.2 A/AA violations', async ({ page }) => {
  await prepare(page)
  await page.goto(`/products/${collectionProduct.id}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: collectionProduct.name })).toBeVisible()
  await page.getByRole('button', { name: `View larger image of ${collectionProduct.name}` }).click()
  await expect(page.getByRole('dialog', { name: `Product image: ${collectionProduct.name}` })).toBeVisible()
  await expectNoAxeViolations(page, 'product detail gallery lightbox')
})

test('checkout form has no axe WCAG 2.2 A/AA violations', async ({ page }) => {
  await prepare(page, 'customer')
  await page.goto('/checkout', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Review and place order' })).toBeVisible()
  await expect(page.getByLabel('Recipient name')).toBeVisible()
  await expectNoAxeViolations(page, 'checkout form')
})
