/* global Image */
import { readFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const baseUrl = process.env.APP_URL ?? 'http://127.0.0.1:5173'
const source = await readFile(new URL('../src/lib/merchandiseImage.ts', import.meta.url), 'utf8')
const assets = [...source.matchAll(/\['([^']+)',\s*'([^']+)'/gu)].map(([, sku, path]) => ({ sku, path }))
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
const result = await page.evaluate(async (items) => Promise.all(items.map(item => new Promise(resolve => {
  const image = new Image()
  image.onload = () => resolve({ ...item, width: image.naturalWidth, height: image.naturalHeight, loaded: true })
  image.onerror = () => resolve({ ...item, width: 0, height: 0, loaded: false })
  image.src = item.path
}))), assets)
console.log(JSON.stringify(result, null, 2))
await browser.close()
