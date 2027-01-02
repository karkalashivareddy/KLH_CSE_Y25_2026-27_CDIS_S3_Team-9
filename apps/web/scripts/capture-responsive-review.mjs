import { chromium } from 'playwright'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/* global document, window */

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const reviewRoot = path.join(repo, 'docs/release/visual-review')
const captureFolder = 'responsive-20270102'
const output = path.join(reviewRoot, captureFolder)
const base = process.env.RESPONSIVE_REVIEW_BASE ?? 'http://127.0.0.1:15180'
const candidateImageDigests = {
  web: process.env.REVIEW_WEB_IMAGE_DIGEST ?? 'sha256:10bea482660a26fc67095a6ed9cbbc748cd1d30334797ae84a4f1e96afaaec03',
  api: process.env.REVIEW_API_IMAGE_DIGEST ?? 'sha256:48a6f6956d893080346a8c36e33dbe66976685b86a535660c7dce0262191c916',
}
const widths = [320, 360, 390, 414, 768, 1024, 1280, 1440, 1920]
const productResponse = await fetch(new URL('/api/v1/products?page=0&size=1&sort=name&direction=asc', base))
if (!productResponse.ok) throw new Error(`Public product API returned HTTP ${productResponse.status}`)
const productPage = await productResponse.json()
const product = productPage.content?.[0] ?? productPage.items?.[0] ?? productPage[0]
if (!product?.id) throw new Error('The public catalog did not return a product ID')

const collectionResponse = await fetch(new URL('/api/v1/collections', base))
if (!collectionResponse.ok) throw new Error(`Public collection API returned HTTP ${collectionResponse.status}`)
const collections = await collectionResponse.json()
const collection = collections.find((item) => Number.isInteger(item.productCount) && item.productCount > 0 && item.coverSku)
if (!collection) throw new Error('No populated public collection with a cover SKU is available')

const routes = [
  { name: 'home', path: '/' },
  { name: 'catalog', path: '/catalog' },
  { name: 'product', path: `/products/${encodeURIComponent(product.id)}` },
  { name: 'collection', path: `/collections/${encodeURIComponent(collection.slug)}` },
]
await mkdir(output, { recursive: true })
const dashboardManifestPath = path.join(reviewRoot, 'manifest.json')
const dashboardManifest = JSON.parse((await readFile(dashboardManifestPath, 'utf8')).replace(/^\uFEFF/, ''))
const refreshedCaptures = []

async function writeCaptureManifests(generatedAt) {
  const responsiveManifest = {
    generatedAt,
    base,
    candidateImageDigests,
    scope: 'Public production-Nginx routes at approved widths; API-backed product and collection identities.',
    captures: refreshedCaptures,
    horizontalOverflow: overflow,
  }
  await writeFile(path.join(output, 'manifest.json'), `${JSON.stringify(responsiveManifest, null, 2)}\n`)
  dashboardManifest.generatedAt = generatedAt
  dashboardManifest.candidateImageDigests = candidateImageDigests
  dashboardManifest.captures = dashboardManifest.captures.filter((item) => !item.name.startsWith('responsive-')).concat(refreshedCaptures)
  const pendingManifest = `${dashboardManifestPath}.tmp`
  await writeFile(pendingManifest, `${JSON.stringify(dashboardManifest, null, 2)}\n`)
  await rename(pendingManifest, dashboardManifestPath)
}

const browser = await chromium.launch({ headless: true })
const captures = []
const overflow = []
try {
  for (const width of widths) {
    const height = width <= 414 ? 844 : 1000
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })
    const page = await context.newPage()
    for (const route of routes) {
      process.stdout.write(`Capturing ${route.path} at ${width}px\n`)
      const response = await page.goto(new URL(route.path, base).href, { waitUntil: 'domcontentloaded' })
      if (!response?.ok()) throw new Error(`${route.path} returned HTTP ${response?.status() ?? 'no response'} at ${width}px`)
      if (route.name === 'product') {
        await page.locator('[data-testid="product-detail-loading"]').waitFor({ state: 'detached', timeout: 20_000 })
        await page.locator('.rc-detail h1').waitFor({ state: 'visible' })
        await page.locator('.rc-detail-image').evaluate(async (image) => {
          await image.decode()
          if (!image.naturalWidth || !image.naturalHeight) throw new Error('Product detail image decoded without dimensions')
        })
      } else if (route.name === 'collection') {
        await page.locator('main.collections-page h1').waitFor({ state: 'visible' })
      } else if (route.name === 'catalog') {
        await page.getByRole('heading', { name: 'Explore products' }).waitFor({ state: 'visible' })
      } else {
        await page.locator('main h1').waitFor({ state: 'visible' })
      }

      await page.evaluate(async ({ routePath, width }) => {
        const visibleImages = [...document.images].filter((image) => {
          const bounds = image.getBoundingClientRect()
          return bounds.width > 0 && bounds.height > 0
            && bounds.bottom > 0 && bounds.right > 0
            && bounds.top < window.innerHeight && bounds.left < window.innerWidth
        })
        for (const image of visibleImages) {
          const source = image.currentSrc || image.src || '(no source)'
          image.scrollIntoView({ block: 'center', inline: 'nearest' })
          if (!image.complete) await new Promise((resolve, reject) => {
            const timer = setTimeout(() => finish(new Error(`Image request timed out: ${source}`)), 15000)
            const finish = (error) => {
              clearTimeout(timer)
              image.removeEventListener('load', loaded)
              image.removeEventListener('error', failed)
              if (error) reject(error)
              else resolve()
            }
            const loaded = () => finish()
            const failed = () => finish(new Error(`Image request failed: ${source}`))
            image.addEventListener('load', loaded, { once: true })
            image.addEventListener('error', failed, { once: true })
            if (image.complete) finish()
          }).catch((error) => { throw new Error(`${routePath} at ${width}px: ${error instanceof Error ? error.message : String(error)}`) })
          await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error(`Image decode timed out: ${source}`)), 15000)
            image.decode().then(() => { clearTimeout(timer); resolve() }, (error) => {
              clearTimeout(timer)
              reject(new Error(`Image decode failed: ${source}: ${String(error)}`))
            })
          }).catch((error) => { throw new Error(`${routePath} at ${width}px: ${error instanceof Error ? error.message : String(error)}`) })
          if (!image.naturalWidth || !image.naturalHeight) throw new Error(`${routePath} at ${width}px: image decoded without dimensions: ${source}`)
        }
      }, { routePath: route.path, width })

      await page.evaluate(() => window.scrollTo(0, 0))
      await page.evaluate(() => new Promise((resolve) => {
        window.requestAnimationFrame(() => window.requestAnimationFrame(resolve))
      }))
      const scrollPosition = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }))
      if (scrollPosition.x !== 0 || scrollPosition.y !== 0) {
        throw new Error(`${route.path} at ${width}px did not return to the top before screenshot: ${JSON.stringify(scrollPosition)}`)
      }

      const geometry = await page.evaluate(() => ({
        viewport: window.innerWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
      }))
      const hasOverflow = geometry.document > geometry.viewport || geometry.body > geometry.viewport
      const file = `${captureFolder}/${route.name}-${width}.png`
      await page.screenshot({ path: path.join(output, `${route.name}-${width}.png`), fullPage: false, animations: 'disabled' })
      const capture = {
        name: `responsive-${route.name}`,
        path: route.path,
        viewport: `${width}x${height}`,
        theme: 'persisted application theme; reduced motion',
        file,
        horizontalOverflow: hasOverflow,
        measuredDocumentWidth: geometry.document,
      }
      captures.push(capture)
      refreshedCaptures.push(capture)
      if (hasOverflow) overflow.push({ route: route.path, width, ...geometry })
      await writeCaptureManifests(new Date().toISOString())
    }
    await context.close()
  }
} finally {
  await browser.close()
}

const generatedAt = new Date().toISOString()
await writeCaptureManifests(generatedAt)
console.log(JSON.stringify({ generatedAt, candidateImageDigests, widths, routeCount: routes.length, captures: captures.length, horizontalOverflow: overflow }, null, 2))
if (overflow.length) process.exitCode = 1
