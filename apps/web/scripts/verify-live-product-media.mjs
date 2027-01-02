/* global document, innerWidth */
import { chromium } from 'playwright'

const baseUrl = process.env.E2E_WEB_URL ?? 'http://127.0.0.1:15180'
const email = process.env.E2E_ADMIN_EMAIL
const password = process.env.E2E_ADMIN_PASSWORD
if (!email || !password) throw new Error('Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD in the process environment.')

const views = [
  { src: 'https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=1200&q=80', alt: 'Temporary synthetic side view for the media workflow verification', view: 'side' },
  { src: 'https://images.unsplash.com/photo-1497215842964-222b430dc094?auto=format&fit=crop&w=1200&q=80', alt: 'Temporary synthetic detail view for the media workflow verification', view: 'detail' },
]
const provenance = { source: 'Temporary browser verification fixture; Unsplash image CDN', license: 'Unsplash License; temporary verification only' }
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, ignoreHTTPSErrors: false })
const page = await context.newPage()
const pageErrors = []
const consoleErrors = []
const imageResponses = []
const requestFailures = []
page.on('pageerror', (error) => pageErrors.push(error.message))
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
page.on('requestfailed', (request) => {
  if (request.url().includes('images.unsplash.com')) requestFailures.push({ url: request.url(), error: request.failure()?.errorText ?? 'unknown' })
})
page.on('response', async (response) => {
  if (response.url().includes('images.unsplash.com')) imageResponses.push({ status: response.status(), contentType: await response.headerValue('content-type') })
})
let productId

async function login() {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded' })
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 15000 })
}

async function selectEmptyGallery() {
  await page.goto(`${baseUrl}/admin/product-media`, { waitUntil: 'domcontentloaded' })
  const select = page.locator('#media-product')
  await select.waitFor({ state: 'visible' })
  const options = await select.locator('option').evaluateAll((items) => items.map((item) => ({ id: item.value, label: item.textContent ?? '' })).filter((item) => item.id))
  for (const option of options) {
    const existing = await page.evaluate(async (id) => {
      const response = await fetch(`/api/v1/admin/products/${encodeURIComponent(id)}/media`)
      if (!response.ok) throw new Error(`Admin media read returned ${response.status}`)
      return response.json()
    }, option.id)
    if (existing.length === 0) {
      productId = option.id
      if (await select.inputValue() !== productId) await select.selectOption(productId)
      try {
        await page.waitForFunction(() => {
          const button = [...document.querySelectorAll('button')].find((item) => item.textContent?.trim() === 'Add view')
          return Boolean(button && !button.disabled)
        }, { timeout: 10000 })
      } catch {
        throw new Error(`Admin media page did not finish gallery loading: ${await page.locator('.rc-admin-media').innerText()}`)
      }
      return option.label
    }
  }
  throw new Error('The first admin product page did not contain an empty synthetic gallery.')
}

async function addView(asset) {
  await page.locator('#media-src').fill(asset.src)
  await page.locator('#media-alt').fill(asset.alt)
  await page.locator('#media-view').selectOption(asset.view)
  await page.locator('#media-source').fill(provenance.source)
  await page.locator('#media-license').fill(provenance.license)
  await page.locator('#media-classification').selectOption('licensed-representative')
  await page.getByRole('button', { name: 'Add view' }).click()
}

async function saveGallery() {
  await page.getByRole('button', { name: 'Save gallery' }).click()
  await page.getByRole('status').filter({ hasText: 'Gallery media and provenance saved.' }).waitFor()
}

try {
  await login()
  const productLabel = await selectEmptyGallery()
  await addView(views[0])
  await addView(views[1])
  await saveGallery()

  let records = await page.evaluate(async (id) => (await fetch(`/api/v1/admin/products/${encodeURIComponent(id)}/media`)).json(), productId)
  if (records.length !== 2 || records[0].view !== 'side' || records[1].view !== 'detail') throw new Error('Initial gallery save or order was not persisted.')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('#media-product').selectOption(productId)
  await page.getByText(/2 distinct gallery views/).waitFor()
  await page.getByRole('button', { name: 'Move detail view up' }).click()
  await saveGallery()
  records = await page.evaluate(async (id) => (await fetch(`/api/v1/admin/products/${encodeURIComponent(id)}/media`)).json(), productId)
  if (records[0].view !== 'detail' || records[1].view !== 'side') throw new Error('Gallery reordering was not persisted.')

  await page.goto(`${baseUrl}/products/${encodeURIComponent(productId)}`, { waitUntil: 'domcontentloaded' })
  const thumbnails = page.getByRole('group', { name: 'Product image views' })
  await thumbnails.waitFor()
  const second = page.getByRole('button', { name: 'Show product image 2 of 3' })
  const third = page.getByRole('button', { name: 'Show product image 3 of 3' })
  await second.click()
  try {
    await page.getByRole('img', { name: views[1].alt }).evaluate((image) => image.decode())
  } catch {
    throw new Error(`Additional image decode failed. responses=${JSON.stringify(imageResponses)} failures=${JSON.stringify(requestFailures)} console=${JSON.stringify(consoleErrors)}`)
  }
  await second.focus()
  await page.keyboard.press('ArrowRight')
  await third.waitFor({ state: 'visible' })
  await page.getByRole('img', { name: views[0].alt }).evaluate((image) => image.decode())
  await page.setViewportSize({ width: 390, height: 844 })
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('Product gallery overflows at 390px.')

  await page.goto(`${baseUrl}/admin/product-media`, { waitUntil: 'domcontentloaded' })
  await page.locator('#media-product').selectOption(productId)
  const sideRow = page.locator('.rc-admin-media-list li').filter({ hasText: 'side view' })
  await sideRow.getByRole('button', { name: 'Remove' }).click()
  await saveGallery()
  records = await page.evaluate(async (id) => (await fetch(`/api/v1/admin/products/${encodeURIComponent(id)}/media`)).json(), productId)
  if (records.length !== 1 || records[0].view !== 'detail') throw new Error('Removing the synthetic secondary view was not persisted.')

  await page.goto(`${baseUrl}/products/${encodeURIComponent(productId)}`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('group', { name: 'Product image views' }).waitFor()
  if (await page.getByRole('group', { name: 'Product image views' }).getByRole('button').count() !== 2) throw new Error('Public gallery did not reflect the persisted removal.')
  if (pageErrors.length) throw new Error(`Browser page errors: ${pageErrors.join(' | ')}`)
  process.stdout.write(`PASS admin media save/reload/reorder, public gallery keyboard/mobile, remove/persistence; product=${productLabel.split(' · ')[0]}\n`)
} finally {
  if (productId) {
    try {
      await page.goto(`${baseUrl}/admin/product-media`, { waitUntil: 'domcontentloaded', timeout: 5000 })
      await page.locator('#media-product').selectOption(productId, { timeout: 5000 })
      const fixtureRows = page.locator('.rc-admin-media-list li').filter({ hasText: 'Temporary synthetic' })
      const count = await fixtureRows.count()
      for (let index = count - 1; index >= 0; index--) await fixtureRows.nth(index).getByRole('button', { name: 'Remove' }).click()
      if (count) await saveGallery()
    } catch {
      process.stderr.write('CLEANUP_REQUIRED synthetic product media fixture could not be removed automatically\n')
    }
  }
  await context.close()
  await browser.close()
}
