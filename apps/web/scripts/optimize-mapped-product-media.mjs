/* global document, FileReader */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url))
const appDirectory = path.resolve(scriptDirectory, '..')
const repositoryDirectory = path.resolve(appDirectory, '../..')
const inventoryPath = path.join(repositoryDirectory, 'docs/assets/product-image-inventory.json')
const imageRoot = path.join(appDirectory, 'public')
const outputRoot = path.join(imageRoot, 'images/products/responsive')
const inventory = JSON.parse(await readFile(inventoryPath, 'utf8'))
const products = inventory.products.filter((product) => product.sourceMaster || product.storefrontImage?.startsWith('/images/products/'))
const browser = await chromium.launch({ headless: true })
const manifest = {}
await mkdir(outputRoot, { recursive: true })

try {
  const page = await browser.newPage()
  for (let index = 0; index < products.length; index += 1) {
    const product = products[index]
    const source = product.sourceMaster
      ? path.resolve(repositoryDirectory, product.sourceMaster)
      : path.resolve(imageRoot, `.${product.storefrontImage}`)
    const sourceUrl = pathToFileURL(source).href
    await page.goto(sourceUrl)
    const variants = await page.evaluate(async () => {
      const image = document.querySelector('img')
      if (!image) throw new Error('The product source did not decode')
      await image.decode()
      const sourceWidth = image.naturalWidth
      const sourceHeight = image.naturalHeight
      const widths = [...new Set([400, 640, 1200].map((requestedWidth) => Math.min(sourceWidth, requestedWidth)))]
      return await Promise.all(widths.map(async (width) => {
          const height = Math.max(1, Math.round(sourceHeight * width / sourceWidth))
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          const context = canvas.getContext('2d')
          if (!context) throw new Error('Canvas is unavailable')
          context.drawImage(image, 0, 0, width, height)
          const blob = await new Promise((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('WebP encoding failed')), 'image/webp', 0.76))
          return { width, height, base64: await new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onerror = () => reject(reader.error)
            reader.onload = () => resolve(String(reader.result).split(',')[1])
            reader.readAsDataURL(blob)
          }) }
        }))
    })

    const variantsByWidth = {}
    for (const variant of variants) {
      const bytes = Buffer.from(variant.base64, 'base64')
      const file = `${product.productCode}-${variant.width}.webp`
      await writeFile(path.join(outputRoot, file), bytes)
      variantsByWidth[variant.width] = { src: `/images/products/responsive/${file}`, width: variant.width, height: variant.height, bytes: bytes.byteLength }
    }
    const sources = Object.values(variantsByWidth)
    manifest[product.productCode] = { primary: sources.at(-1).src, width: sources.at(-1).width, height: sources.at(-1).height,
      srcSet: sources.map(({ src, width }) => `${src} ${width}w`).join(', '), variants: variantsByWidth,
      source: product.sourceMaster ?? product.storefrontImage, sourceStatus: product.mediaStatus,
      sourceProvenance: product.mediaProvenance ?? '', sourceVisualReview: product.visualReviewStatus ?? '', alt: `${product.name} — ${product.mediaStatus === 'generated-fictional-product-visualization' ? 'fictional product visualization' : 'product photograph'}` }
    if ((index + 1) % 10 === 0 || index + 1 === products.length) console.log(`Optimized ${index + 1}/${products.length} mapped products`)
  }
} finally {
  await browser.close()
}

await mkdir(path.dirname(path.join(appDirectory, 'src/assets/mappedProductMedia.json')), { recursive: true })
await writeFile(path.join(appDirectory, 'src/assets/mappedProductMedia.json'), `${JSON.stringify(manifest, null, 2)}\n`)
for (const product of inventory.products) {
  const media = manifest[product.productCode]
  if (media) product.storefrontImage = media.primary
}
await writeFile(inventoryPath, `${JSON.stringify(inventory, null, 2)}\n`)
const totalBytes = Object.values(manifest).reduce((total, product) => total + Object.values(product.variants).reduce((sum, variant) => sum + variant.bytes, 0), 0)
console.log(`Wrote ${Object.keys(manifest).length} SKU media sets (${(totalBytes / 1024 / 1024).toFixed(2)} MiB) to src/assets/mappedProductMedia.json`)
