import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/* global document, window, HTMLElement */

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const output = path.join(repo, 'docs/release/visual-review')
const screenshots = path.join(output, 'screenshots')
const base = process.env.SCREENSHOT_BASE_URL ?? 'http://127.0.0.1:15180'
await mkdir(screenshots, { recursive: true })

const response = await fetch(base + '/api/v1/products?page=0&size=1&sort=name&direction=asc')
if (!response.ok) throw new Error('Public product API returned ' + response.status)
const products = await response.json()
const product = products.content?.[0] ?? products.items?.[0] ?? products[0]
if (!product?.id) throw new Error('The public catalog response did not include a product identifier.')
const pilotResponse = await fetch(base + '/api/v1/products?q=CR-07-03-01&page=0&size=5&sort=name&direction=asc')
if (!pilotResponse.ok) throw new Error('Gallery pilot product lookup returned ' + pilotResponse.status)
const pilotPage = await pilotResponse.json()
const pilot = pilotPage.content?.find((item) => item.sku === 'CR-07-03-01')
if (!pilot?.id) throw new Error('The active gallery pilot SKU CR-07-03-01 was not found.')

const routes = [
  { name: 'home', path: '/' },
  { name: 'catalog', path: '/catalog' },
  { name: 'product-detail', path: '/products/' + encodeURIComponent(product.id) },
  { name: 'gallery-pilot', path: '/products/' + encodeURIComponent(pilot.id) },
  { name: 'compare', path: '/compare' },
  { name: 'cart', path: '/cart' },
  { name: 'collections', path: '/collections' },
  { name: 'journal', path: '/journal' },
  { name: 'login', path: '/login' },
  { name: 'register', path: '/register' },
]
const viewports = [
  { name: 'desktop-1440', width: 1440, height: 1000 },
  { name: 'mobile-390', width: 390, height: 844 },
]

async function revealProductCards(page) {
  const cards = page.locator('.rc-product-card, .product-grid article')
  const count = await cards.count()
  await cards.evaluateAll((elements) => {
    // Full-page screenshots must materialize cards that use content-visibility:auto.
    elements.forEach((element) => { element.style.contentVisibility = 'visible' })
  })
  for (let index = 0; index < count; index += 1) {
    const card = cards.nth(index)
    await card.scrollIntoViewIfNeeded()
    await page.waitForFunction((element) => {
      if (!(element instanceof HTMLElement)) return false
      const style = window.getComputedStyle(element)
      return element.innerText.trim().length > 0 && Number(style.opacity) >= 0.99
    }, await card.elementHandle(), { timeout: 10000 })
    await card.evaluate(async (element) => {
      await Promise.all([...element.querySelectorAll('img')].map((image) => image.decode()))
    })
  }
  await page.evaluate(() => window.scrollTo(0, 0))
}

const captures = viewports.map((viewport) => ({
  name: 'collections-before',
  path: '/collections',
  viewport: viewport.name,
  theme: 'persisted application theme; preserved pre-repair baseline',
  file: 'screenshots/collections-' + viewport.name + '.png'
}))
const browser = await chromium.launch({ headless: true })
try {
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, reducedMotion: 'reduce' })
    const page = await context.newPage()
    for (const route of routes) {
      const result = await page.goto(new URL(route.path, base).href, { waitUntil: 'domcontentloaded' })
      if (!result || !result.ok()) throw new Error(route.path + ' returned ' + (result?.status() ?? 'no response'))
      if (route.name === 'product-detail' || route.name === 'gallery-pilot') {
        await page.locator('[data-testid="product-detail-loading"]').waitFor({ state: 'detached', timeout: 20000 })
        await page.locator('.rc-detail h1').waitFor({ state: 'visible' })
        const spacing = await page.evaluate(() => {
          const back = document.querySelector('.rc-detail > .rc-back-link')?.getBoundingClientRect()
          const category = document.querySelector('.rc-detail > .eyebrow')?.getBoundingClientRect()
          return back && category ? { horizontalGap: category.left - back.right, verticalGap: category.top - back.bottom } : null
        })
        if (!spacing || (spacing.horizontalGap < 8 && spacing.verticalGap < 0)) throw new Error('Product detail back link and category label overlap.')
        if (route.name === 'gallery-pilot') {
          const secondView = page.getByRole('button', { name: 'Show product image 2 of 2' })
          await secondView.waitFor({ state: 'visible', timeout: 15000 })
          await secondView.click()
          await page.locator('.rc-product-gallery .rc-detail-image').evaluate((image) => image.decode())
        }
      } else if (route.name === 'catalog') {
        await page.getByRole('heading', { name: 'Explore products' }).waitFor({ state: 'visible' })
        await page.waitForFunction(() => document.querySelectorAll('.product-grid article').length > 0, undefined, { timeout: 20000 })
        await revealProductCards(page)
      } else {
        await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {})
      }
      const imageFailures = await page.evaluate(async () => {
        const failures = []
        for (const image of [...document.images]) {
          image.scrollIntoView({ block: 'center' })
          if (!image.complete) await new Promise((resolve) => {
            image.addEventListener('load', resolve, { once: true })
            image.addEventListener('error', resolve, { once: true })
            setTimeout(resolve, 10000)
          })
          try {
            await image.decode()
            if (!image.naturalWidth || !image.naturalHeight) throw new Error('decoded image has no dimensions')
          } catch {
            failures.push({ alt: image.alt, source: image.currentSrc || image.src || '(no source)' })
          }
        }
        window.scrollTo(0, 0)
        return failures
      })
      if (imageFailures.length) throw new Error(route.path + ' has ' + imageFailures.length + ' image(s) that failed to decode: ' + JSON.stringify(imageFailures))
      await page.evaluate(() => document.fonts.ready)
      const screenshotName = route.name === 'collections' ? 'collections-after-' + viewport.name : route.name + '-' + viewport.name
      const file = path.join(screenshots, screenshotName + '.png')
      await page.screenshot({ path: file, fullPage: true })
      captures.push({ name: route.name === 'collections' ? 'collections-after' : route.name, path: route.path, viewport: viewport.name, theme: 'persisted application theme', file: path.relative(output, file).replaceAll('\\', '/') })
      if (route.name === 'home' && viewport.name === 'desktop-1440') {
        await page.locator('.department-more summary').click()
        await page.locator('.department-mega').waitFor({ state: 'visible' })
        await page.waitForFunction(() => document.querySelectorAll('.department-mega a').length > 1, undefined, { timeout: 15000 })
        const menuFile = path.join(screenshots, 'department-menu-desktop-1440.png')
        await page.screenshot({ path: menuFile, fullPage: true })
        captures.push({ name: 'department-menu-open', path: '/', viewport: viewport.name, theme: 'persisted application theme', file: path.relative(output, menuFile).replaceAll('\\', '/') })
        await page.locator('.department-more summary').click()
      }
      if (route.name === 'home' && viewport.name === 'mobile-390') {
        await page.getByRole('button', { name: 'Open navigation' }).click()
        await page.getByRole('dialog', { name: 'Navigation' }).waitFor({ state: 'visible' })
        const menuFile = path.join(screenshots, 'mobile-navigation-open-390.png')
        await page.screenshot({ path: menuFile, fullPage: true })
        captures.push({ name: 'mobile-navigation-open', path: '/', viewport: viewport.name, theme: 'persisted application theme', file: path.relative(output, menuFile).replaceAll('\\', '/') })
        await page.locator('.mobile-departments summary').click()
        await page.locator('.mobile-departments nav').waitFor({ state: 'visible' })
        await page.waitForFunction(() => document.querySelectorAll('.mobile-departments nav a').length > 1, undefined, { timeout: 15000 })
        const departmentFile = path.join(screenshots, 'mobile-departments-open-390.png')
        await page.screenshot({ path: departmentFile, fullPage: true })
        captures.push({ name: 'mobile-departments-open', path: '/', viewport: viewport.name, theme: 'persisted application theme', file: path.relative(output, departmentFile).replaceAll('\\', '/') })
        await page.getByRole('button', { name: 'Close navigation' }).click()
      }
    }
    await context.close()
  }
} finally {
  await browser.close()
}
const manifest = { generatedAt: new Date().toISOString(), base, productId: product.id, scope: 'Public routes only; protected customer and administrator states require authorized synthetic credentials.', captures }
await writeFile(path.join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
process.stdout.write('Captured ' + captures.length + ' real application screenshots (' + routes.length + ' routes x ' + viewports.length + ' viewports) into docs/release/visual-review\n')
