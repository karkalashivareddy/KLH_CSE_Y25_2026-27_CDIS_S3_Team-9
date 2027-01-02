import { chromium } from '@playwright/test'

/* global document, HTMLImageElement */

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:15180'
const pilotSkus = ['CR-07-03-01', 'CR-07-02-01', 'CR-11-04-05', 'CR-11-05-05', 'CR-11-03-05', 'CR-05-02-01', 'CR-05-03-01', 'CR-05-04-01', 'CR-04-01-03', 'CR-04-04-03']
const skus = process.argv[3] === '--pilot' ? pilotSkus : [process.argv[3] ?? pilotSkus[0]]
const apiBase = new URL(baseUrl)
const products = new Map()

for (let pageNumber = 0; pageNumber < 20 && products.size < skus.length; pageNumber += 1) {
  const response = await fetch(new URL(`/api/v1/products?page=${pageNumber}&size=50&sort=name&direction=asc`, apiBase))
  if (!response.ok) throw new Error(`Catalog API returned ${response.status}`)
  const page = await response.json()
  for (const product of page.content) if (skus.includes(product.sku)) products.set(product.sku, product)
  if (pageNumber + 1 >= page.totalPages) break
}
for (const sku of skus) if (!products.has(sku)) throw new Error(`Active product ${sku} was not found in the public catalog`)

const browser = await chromium.launch({ headless: true })
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  const results = []
  for (const sku of skus) {
    const product = products.get(sku)
    const imageFailures = []
    const onResponse = (response) => {
      if (response.url().includes(`/images/products/gallery/${sku}-`) && !response.ok())
        imageFailures.push(`${response.status()} ${new URL(response.url()).pathname}`)
    }
    page.on('response', onResponse)
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.goto(new URL(`/products/${product.id}`, apiBase).toString(), { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { name: product.name }).waitFor({ state: 'visible' })
    const secondView = page.getByRole('button', { name: 'Show product image 2 of 2' })
    await secondView.waitFor({ state: 'visible' })
    await secondView.click()
    await page.locator('img.rc-detail-image').waitFor({ state: 'visible' })
    await page.waitForFunction((expected) => {
      const element = document.querySelector('img.rc-detail-image')
      return element instanceof HTMLImageElement && element.currentSrc.includes(expected) && element.complete && element.naturalWidth > 0
    }, `${sku}-`)
    if (await secondView.getAttribute('aria-pressed') !== 'true') throw new Error(`${sku}: selected thumbnail did not become active`)
    await secondView.focus()
    await page.keyboard.press('ArrowLeft')
    if (await page.getByRole('button', { name: 'Show product image 1 of 2' }).getAttribute('aria-pressed') !== 'true')
      throw new Error(`${sku}: keyboard gallery navigation did not select the primary image`)
    await secondView.click()
    await page.getByRole('button', { name: `View larger image of ${product.name}` }).click()
    const dialog = page.getByRole('dialog', { name: `Product image: ${product.name}` })
    await dialog.waitFor({ state: 'visible' })
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    if (imageFailures.length) throw new Error(`${sku}: gallery asset requests failed: ${imageFailures.join(', ')}`)
    await page.setViewportSize({ width: 390, height: 844 })
    const screenshot = `test-results/gallery-pilot-${sku}-mobile.png`
    await page.screenshot({ path: screenshot, fullPage: true })
    results.push({ sku, productId: product.id, views: 2, thumbnail: 'PASS', keyboard: 'PASS', lightboxEscape: 'PASS', imageLoaded: 'PASS', mobileScreenshot: screenshot })
    page.off('response', onResponse)
  }
  console.log(JSON.stringify({ result: 'PASS', checked: results.length, products: results }, null, 2))
  await context.close()
} finally {
  await browser.close()
}
