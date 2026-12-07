/* global document */
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const [sourceArg, outputArg, stem, qualityArg = '0.8'] = process.argv.slice(2)
const quality = Number(qualityArg)
if (!sourceArg || !outputArg || !stem || !Number.isFinite(quality) || quality <= 0 || quality > 1) {
  throw new Error('Usage: node scripts/encode-webp.mjs <source-image> <output-dir> <name> [quality between 0 and 1]')
}
const source = resolve(sourceArg)
const output = resolve(outputArg)
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  await page.goto(pathToFileURL(source).href)
  const variants = await page.evaluate(async (encodeQuality) => {
    const image = document.querySelector('img')
    if (!image) throw new Error('Source image did not decode')
    await image.decode()
    return Promise.all([640, 1200].map((width) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = Math.round(image.naturalHeight * width / image.naturalWidth)
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas is unavailable')
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      return { width, height: canvas.height, base64: canvas.toDataURL('image/webp', encodeQuality).split(',')[1] }
    }))
  }, quality)
  for (const variant of variants) {
    const path = resolve(output, `${stem}-${variant.width}.webp`)
    await writeFile(path, Buffer.from(variant.base64, 'base64'))
    console.log(`${path}: ${variant.width}x${variant.height}, ${Buffer.byteLength(variant.base64, 'base64')} bytes`)
  }
} finally {
  await browser.close()
}
