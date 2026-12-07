/* global Image, document */
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url))
const appDirectory = path.resolve(scriptDirectory, '..')
const repositoryDirectory = path.resolve(appDirectory, '../..')
const manifest = JSON.parse(await readFile(path.join(appDirectory, 'src/assets/mappedProductMedia.json'), 'utf8'))
const inventory = JSON.parse(await readFile(path.join(repositoryDirectory, 'docs/assets/product-image-inventory.json'), 'utf8'))
const outputRoot = path.join(appDirectory, 'public')
const records = []
const exact = new Map()
const failures = []

const inventoryProducts = Array.isArray(inventory.products) ? inventory.products : []
const inventoryBySku = new Map(inventoryProducts.map((product) => [product.productCode, product]))
const expectedSkus = new Set(inventoryBySku.keys())
const mappedSkus = new Set(Object.keys(manifest))
for (const sku of expectedSkus) if (!mappedSkus.has(sku)) failures.push({ sku, issue: 'missing SKU media mapping' })
for (const sku of mappedSkus) if (!expectedSkus.has(sku)) failures.push({ sku, issue: 'SKU is absent from the product inventory' })

function resolveLocalAsset(src, sku, role) {
  if (typeof src !== 'string' || !src.startsWith('/')) {
    failures.push({ sku, issue: `${role} must use a root-relative local asset path` })
    return null
  }
  const resolved = path.resolve(outputRoot, `.${src}`)
  if (!resolved.startsWith(`${outputRoot}${path.sep}`)) {
    failures.push({ sku, issue: `${role} escapes the public asset directory` })
    return null
  }
  return resolved
}

const assetsToDecode = new Map()

for (const [sku, media] of Object.entries(manifest)) {
  const product = inventoryBySku.get(sku)
  if (!product) continue
  if (!media.primary) {
    failures.push({ sku, issue: 'primary image is missing' })
    continue
  }
  if (!media.sourceStatus || !media.sourceProvenance || !media.sourceVisualReview) failures.push({ sku, issue: 'media status, provenance, or review record is missing' })
  const primaryPath = resolveLocalAsset(media.primary, sku, 'primary image')
  if (!primaryPath) continue
  let bytes
  try {
    bytes = await readFile(primaryPath)
  } catch {
    failures.push({ sku, issue: `primary image file does not exist: ${media.primary}` })
    continue
  }
  const hash = createHash('sha256').update(bytes).digest('hex')
  const duplicateOf = exact.get(hash)
  if (!duplicateOf) exact.set(hash, sku)
  const variants = Object.entries(media.variants ?? {})
  const cardVariant = media.variants?.['400']
  if (!cardVariant || !variants.some(([width]) => Number(width) >= 800)) failures.push({ sku, issue: 'responsive 400px and 800px-or-larger variants are required' })
  const variantRecords = []
  for (const [label, variant] of variants) {
    const variantPath = resolveLocalAsset(variant.src, sku, `${label}px responsive variant`)
    if (!variantPath) continue
    try {
      const variantBytes = await readFile(variantPath)
      const actualHash = createHash('sha256').update(variantBytes).digest('hex')
      variantRecords.push({ label, src: variant.src, width: variant.width, height: variant.height, bytes: variantBytes.byteLength, hash: actualHash })
      assetsToDecode.set(`${sku}:${label}px`, { src: variant.src, path: variantPath, width: variant.width, height: variant.height, sku, role: `${label}px responsive variant` })
      if (variant.bytes !== undefined && variant.bytes !== variantBytes.byteLength) failures.push({ sku, issue: `${label}px variant byte metadata is stale` })
    } catch {
      failures.push({ sku, issue: `${label}px responsive variant file does not exist: ${variant.src}` })
    }
  }
  if (media.sourceStatus !== product.mediaStatus) failures.push({ sku, issue: 'manifest media class differs from inventory classification' })
  assetsToDecode.set(`${sku}:primary`, { src: media.primary, path: primaryPath, width: media.width, height: media.height, sku, role: 'primary image' })
  records.push({ sku, src: media.primary, primaryBytes: bytes.byteLength, cardSrc: cardVariant?.src ?? null, cardBytes: variantRecords.find((variant) => variant.label === '400')?.bytes ?? null, hash, duplicateOf: duplicateOf ?? null, variants: variantRecords, mediaStatus: media.sourceStatus, provenancePresent: Boolean(media.sourceProvenance), visualReview: media.sourceVisualReview })
}

const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  const origin = process.env.APP_URL ?? 'http://127.0.0.1:5174'
  await page.goto(origin, { waitUntil: 'domcontentloaded' })
  for (const asset of assetsToDecode.values()) {
    try {
      const decoded = await page.evaluate(async (src) => {
      const image = new Image()
      image.src = src
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 9
      canvas.height = 8
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!context) throw new Error('Canvas 2D context unavailable')
      context.drawImage(image, 0, 0, 9, 8)
      const pixels = context.getImageData(0, 0, 9, 8).data
      const gray = []
      for (let index = 0; index < pixels.length; index += 4) gray.push(Math.round(pixels[index] * 0.299 + pixels[index + 1] * 0.587 + pixels[index + 2] * 0.114))
      let hash = 0n
      for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) {
        hash = (hash << 1n) | BigInt(gray[y * 9 + x] > gray[y * 9 + x + 1] ? 1 : 0)
      }
      return { hash: hash.toString(16).padStart(16, '0'), width: image.naturalWidth, height: image.naturalHeight }
      }, `${origin}${asset.src}`)
      if (decoded.width !== asset.width || decoded.height !== asset.height) failures.push({ sku: asset.sku, issue: `${asset.role} dimensions mismatch (manifest ${asset.width}x${asset.height}, file ${decoded.width}x${decoded.height})` })
      const owningRecord = records.find((record) => record.sku === asset.sku)
      if (asset.role === 'primary image') owningRecord.perceptualHash = decoded.hash
    } catch (error) {
      failures.push({ sku: asset.sku, issue: `${asset.role} cannot be decoded: ${error instanceof Error ? error.message : String(error)}` })
    }
  }
  for (const record of records) {
    if (record.cardBytes === null || record.cardBytes > 60 * 1024) record.overCardBudget = true
  }
} finally {
  await browser.close()
}

const distance = (left, right) => {
  let value = BigInt(`0x${left}`) ^ BigInt(`0x${right}`)
  let count = 0
  while (value) { count += Number(value & 1n); value >>= 1n }
  return count
}
const nearDuplicates = []
for (let left = 0; left < records.length; left += 1) for (let right = left + 1; right < records.length; right += 1) {
  const hammingDistance = distance(records[left].perceptualHash, records[right].perceptualHash)
  if (hammingDistance <= 7) nearDuplicates.push({ left: records[left].sku, right: records[right].sku, hammingDistance })
}
const report = { auditedAt: new Date().toISOString(), inventoryCount: inventoryProducts.length, mappedCount: records.length, unmappedSkus: [...expectedSkus].filter((sku) => !mappedSkus.has(sku)), orphanedMappings: [...mappedSkus].filter((sku) => !expectedSkus.has(sku)), exactDuplicates: records.filter((record) => record.duplicateOf).map(({ sku, duplicateOf }) => ({ sku, duplicateOf })), nearDuplicates, overCardBudget: records.filter((record) => record.overCardBudget).map(({ sku, cardBytes }) => ({ sku, cardBytes })), failures, records }
const reportPath = path.join(repositoryDirectory, 'docs/assets/mapped-product-media-audit.json')
await (await import('node:fs/promises')).writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`)
console.log(`Decoded ${assetsToDecode.size} local media files for ${records.length}/${inventoryProducts.length} inventory SKUs. Exact duplicate primaries: ${report.exactDuplicates.length}; perceptual pairs (dHash distance ≤7): ${nearDuplicates.length}; card-budget files >60KB: ${report.overCardBudget.length}; validation failures: ${failures.length}. Report: docs/assets/mapped-product-media-audit.json`)
if (report.exactDuplicates.length || nearDuplicates.length || report.overCardBudget.length || failures.length) process.exitCode = 1
