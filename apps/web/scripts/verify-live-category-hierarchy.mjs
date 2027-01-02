/* global document, innerWidth */
import { chromium } from 'playwright'

const baseUrl = process.env.E2E_WEB_URL ?? 'http://127.0.0.1:15180'
const email = process.env.E2E_ADMIN_EMAIL
const password = process.env.E2E_ADMIN_PASSWORD
const token = process.env.HIERARCHY_TOKEN
if (!email || !password || !token) throw new Error('Set isolated administrator credentials and a unique HIERARCHY_TOKEN.')

const rootName = `Hierarchy root ${token}`
const childName = `Hierarchy child ${token}`
const rootSlug = `phase1-hierarchy-${token}-root`
const childSlug = `phase1-hierarchy-${token}-child`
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
  await page.waitForURL((url) => !url.pathname.endsWith('/login'))

  await page.goto(`${baseUrl}/admin/catalog`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Catalog & inventory' }).waitFor()
  await page.locator('#category-name').fill(rootName)
  await page.locator('#category-slug').fill(rootSlug)
  await page.getByRole('button', { name: 'Create category' }).click()
  await page.getByRole('status').filter({ hasText: 'Category created.' }).waitFor()

  const roots = await page.evaluate(async () => {
    const response = await fetch('/api/v1/admin/categories')
    if (!response.ok) throw new Error(`Admin category read returned ${response.status}`)
    return response.json()
  })
  const root = roots.find((category) => category.slug === rootSlug)
  if (!root || root.parent_category_id != null) throw new Error('Created category did not persist as a root.')

  await page.locator('#category-name').fill(childName)
  await page.locator('#category-slug').fill(childSlug)
  await page.getByLabel('Parent category').selectOption(root.id)
  await page.getByRole('button', { name: 'Create category' }).click()
  await page.getByRole('status').filter({ hasText: 'Category created.' }).waitFor()
  const saved = await page.evaluate(async () => (await fetch('/api/v1/admin/categories')).json())
  const child = saved.find((category) => category.slug === childSlug)
  if (!child || child.parent_category_id !== root.id) throw new Error('Child category parent relationship was not persisted.')

  await page.goto(`${baseUrl}/catalog?categoryId=${encodeURIComponent(child.id)}`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { level: 1, name: childName }).waitFor()
  const breadcrumb = await page.getByRole('navigation', { name: 'Breadcrumb' }).innerText()
  if (!breadcrumb.includes(rootName) || !breadcrumb.includes(childName)) throw new Error(`Storefront category breadcrumb was incomplete: ${breadcrumb}`)
  await page.getByRole('combobox', { name: 'Category' }).waitFor()
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('Category storefront overflows at desktop width.')
  await page.setViewportSize({ width: 390, height: 844 })
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('Category storefront overflows at mobile width.')
  if (errors.length) throw new Error(`Browser errors: ${errors.join(' | ')}`)
  process.stdout.write(`PASS category admin create/root-child persistence and storefront breadcrumb/filter; root=${root.id}; child=${child.id}\n`)
} finally {
  await context.close()
  await browser.close()
}
