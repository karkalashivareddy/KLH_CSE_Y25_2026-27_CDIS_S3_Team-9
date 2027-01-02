import { chromium } from '@playwright/test'

/* global document, HTMLImageElement */

const base = (process.argv[2] ?? 'http://127.0.0.1:15180').replace(/\/$/, '')
const expected = new URL('/api/v1/products?page=0&size=12&sort=name&direction=asc', base).href
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext()
const page = await context.newPage()
const productRequests = []
const productResponses = []
const mediaModuleRequests = []
page.on('request', (request) => {
  if (request.url() === expected) productRequests.push({ at: Date.now(), resourceType: request.resourceType() })
  if (/\/assets\/merchandiseImage-[\w-]+\.js(?:\?.*)?$/.test(new URL(request.url()).pathname)) {
    mediaModuleRequests.push({ at: Date.now(), url: request.url() })
  }
})
page.on('response', (response) => {
  if (response.url() === expected) productResponses.push({ status: response.status(), at: Date.now() })
})

try {
  // Hold the browser-facing product response so the route's media-module
  // prefetch can be shown to start independently of catalog data arrival.
  await page.route(expected, async (route) => {
    const response = await route.fetch()
    await new Promise((resolve) => setTimeout(resolve, 800))
    await route.fulfill({ response })
  })
  const productResponse = page.waitForResponse((response) => response.url() === expected && response.ok(), { timeout: 15000 })
  const navigation = await page.goto(`${base}/catalog`, { waitUntil: 'domcontentloaded', timeout: 15000 })
  if (!navigation || navigation.status() !== 200) throw new Error(`catalog navigation returned ${navigation?.status() ?? 'no response'}`)
  await page.getByRole('heading', { name: 'Explore products' }).waitFor({ state: 'visible', timeout: 10000 })
  await productResponse
  await page.waitForFunction(() => {
    const image = document.querySelector('img.rc-card-image')
    return image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0
  }, undefined, { timeout: 10000 })
  const count = productRequests.length
  if (count !== 1) throw new Error(`expected one matching product request, observed ${count}`)
  const responseAt = productResponses[0]?.at
  const mediaRequest = mediaModuleRequests[0]
  if (!responseAt) throw new Error('the delayed product response was not observed')
  if (!mediaRequest) throw new Error('the merchandise image module request was not observed')
  if (mediaRequest.at >= responseAt) {
    throw new Error(`merchandise image module started at ${mediaRequest.at}, not before delayed product response at ${responseAt}`)
  }
  console.log(JSON.stringify({
    route: `${base}/catalog`,
    headingVisible: true,
    firstProductImageDecoded: true,
    exactProductRequestCount: count,
    request: productRequests[0],
    response: productResponses.at(-1),
    mediaModuleRequest: mediaRequest,
    mediaModuleStartedBeforeProductResponse: true,
    result: 'PASS'
  }, null, 2))
} finally {
  await context.close()
  await browser.close()
}
