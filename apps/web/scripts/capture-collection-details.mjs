/* global document, window */

import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const output = path.join(repo, 'docs/release/visual-review')
const screenshots = path.join(output, 'screenshots')
const base = 'http://127.0.0.1:15180'
const candidateImageDigests = {
  web: process.env.REVIEW_WEB_IMAGE_DIGEST ?? 'sha256:10bea482660a26fc67095a6ed9cbbc748cd1d30334797ae84a4f1e96afaaec03',
  api: process.env.REVIEW_API_IMAGE_DIGEST ?? 'sha256:48a6f6956d893080346a8c36e33dbe66976685b86a535660c7dce0262191c916',
}

await mkdir(screenshots, { recursive: true })
const listResponse = await fetch(`${base}/api/v1/collections`)
if (!listResponse.ok) throw new Error(`Collections API returned ${listResponse.status}`)
const collections = await listResponse.json()
if (!Array.isArray(collections) || collections.length !== 8) throw new Error(`Expected eight published collections; received ${collections?.length ?? 'invalid response'}`)

const browser = await chromium.launch({ headless: true })
const captures = []
try {
  for (const viewport of [{ name: 'desktop-1440', width: 1440, height: 1000 }, { name: 'mobile-390', width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, reducedMotion: 'reduce' })
    const page = await context.newPage()
    await page.goto(`${base}/collections`, { waitUntil: 'domcontentloaded' })
    const tiles = page.locator('main.collections-page a.collection-tile')
    await page.waitForFunction((expected) => document.querySelectorAll('main.collections-page a.collection-tile').length === expected, collections.length, { timeout: 20_000 })
    if (await tiles.count() !== collections.length) throw new Error(`Collections index rendered ${await tiles.count()} tiles for ${collections.length} API collections`)
    for (const collection of collections) {
      const tile = page.locator(`main.collections-page a.collection-tile[href="/collections/${collection.slug}"]`)
      if (await tile.count() !== 1) throw new Error(`${collection.slug} does not have one collection index tile`)
      await tile.scrollIntoViewIfNeeded()
      await tile.getByRole('img').evaluate(async (image) => {
        await image.decode()
        if (image.naturalWidth < 1 || image.naturalHeight < 1) throw new Error('collection cover decoded without dimensions')
      })
      const expectedCount = `${collection.productCount} ${collection.productCount === 1 ? 'piece' : 'pieces'}`
      if (!(await tile.innerText()).includes(expectedCount)) throw new Error(`${collection.slug} collection index count is not API-backed`)
    }
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForFunction(() => window.scrollY === 0)
    const file = `screenshots/collections-after-${viewport.name}.png`
    await page.screenshot({ path: path.join(output, file), fullPage: true })
    captures.push({ name: 'collections-after', path: '/collections', viewport: viewport.name, theme: 'persisted application theme', file })
    await context.close()
  }

  for (const collection of collections) {
    const detailResponse = await fetch(`${base}/api/v1/collections/${encodeURIComponent(collection.slug)}`)
    if (!detailResponse.ok) throw new Error(`${collection.slug} detail returned ${detailResponse.status}`)
    const detail = await detailResponse.json()
    if (detail.id !== collection.id || detail.productCount !== detail.products.length || collection.productCount !== detail.products.length) {
      throw new Error(`${collection.slug} API count or identity mismatch`)
    }
    if (detail.products.length === 0 || !detail.products.some((product) => product.sku === collection.coverSku)) {
      throw new Error(`${collection.slug} has no products or its cover SKU is not a member`)
    }

    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
    const page = await context.newPage()
    await page.goto(`${base}/collections/${encodeURIComponent(collection.slug)}`, { waitUntil: 'domcontentloaded' })
    const main = page.locator('main.collections-page')
    await main.getByRole('heading', { name: collection.title, level: 1 }).waitFor({ state: 'visible' })
    await page.waitForFunction(() => {
      const mainElement = document.querySelector('main.collections-page')
      return Boolean(mainElement && mainElement.querySelectorAll('.collection-product').length > 0)
    })
    const count = await main.locator('.collection-product').count()
    if (count !== detail.productCount) throw new Error(`${collection.slug} rendered ${count} products for API count ${detail.productCount}`)
    const imageFailures = await page.evaluate(async () => {
      const failures = []
      for (const image of [...document.images]) {
        image.scrollIntoView({ block: 'center' })
        if (!image.complete) await new Promise((resolve) => {
          image.addEventListener('load', resolve, { once: true })
          image.addEventListener('error', resolve, { once: true })
          setTimeout(resolve, 15000)
        })
        try {
          await image.decode()
          if (image.naturalWidth < 1 || image.naturalHeight < 1) throw new Error('empty dimensions')
        } catch {
          failures.push({ alt: image.alt, source: image.currentSrc || image.src })
        }
      }
      window.scrollTo(0, 0)
      return failures
    })
    if (imageFailures.length) throw new Error(`${collection.slug} image decode failures: ${JSON.stringify(imageFailures)}`)
    await page.waitForFunction(() => window.scrollY === 0)
    await page.evaluate(() => document.fonts.ready)
    const file = `screenshots/collection-detail-${collection.slug}-desktop-1440.png`
    await page.screenshot({ path: path.join(output, file), fullPage: true })
    captures.push({ name: `collection-detail-${collection.slug}`, path: `/collections/${collection.slug}`, viewport: 'desktop-1440', theme: 'persisted application theme', file })

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`${base}/collections/${encodeURIComponent(collection.slug)}`, { waitUntil: 'domcontentloaded' })
    await main.getByRole('heading', { name: collection.title, level: 1 }).waitFor({ state: 'visible' })
    const mobileCount = await main.locator('.collection-product').count()
    if (mobileCount !== detail.productCount) throw new Error(`${collection.slug} mobile product count differs from API`)
    const coverProduct = detail.products.find((product) => product.sku === collection.coverSku)
    if (!coverProduct) throw new Error(`${collection.slug} cover SKU is missing from its detail response`)
    const coverCard = main.locator('.collection-product').filter({ has: page.getByRole('heading', { name: coverProduct.name, exact: true }) })
    const coverImage = coverCard.locator('img')
    if (await coverImage.count() !== 1) throw new Error(`${collection.slug} mobile cover SKU ${collection.coverSku} has no unique product image`)
    await coverImage.evaluate(async (image) => {
      await image.decode()
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('collection cover image decoded without dimensions')
    })
    const mobileFailures = await page.evaluate(async () => {
      const failed = []
      for (const image of [...document.images]) {
        image.scrollIntoView({ block: 'center' })
        try { await image.decode(); if (!image.naturalWidth || !image.naturalHeight) throw new Error('empty') }
        catch { failed.push(image.currentSrc || image.src) }
      }
      window.scrollTo(0, 0)
      return failed
    })
    if (mobileFailures.length) throw new Error(`${collection.slug} mobile image decode failures: ${JSON.stringify(mobileFailures)}`)
    await page.waitForFunction(() => window.scrollY === 0)
    const mobileFile = `screenshots/collection-detail-${collection.slug}-mobile-390.png`
    await page.screenshot({ path: path.join(output, mobileFile), fullPage: true })
    captures.push({ name: `collection-detail-${collection.slug}`, path: `/collections/${collection.slug}`, viewport: 'mobile-390', theme: 'persisted application theme', file: mobileFile })
    await context.close()
  }
} finally {
  await browser.close()
}

const manifestPath = path.join(output, 'manifest.json')
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
const refreshedFiles = new Set(captures.map((capture) => capture.file))
manifest.captures = (manifest.captures ?? []).filter((capture) => !refreshedFiles.has(capture.file)).concat(captures)
manifest.candidateImageDigests = candidateImageDigests
manifest.generatedAt = new Date().toISOString()
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
process.stdout.write(`Captured ${captures.length} decoded collection detail views and updated manifest for web ${candidateImageDigests.web} / API ${candidateImageDigests.api}\n`)
