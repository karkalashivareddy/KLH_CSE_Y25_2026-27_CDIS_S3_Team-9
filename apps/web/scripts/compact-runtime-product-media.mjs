import { readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const runtimePath = new URL('../src/assets/runtimeProductMedia.json', import.meta.url)
const sourcePath = new URL('../src/assets/mappedProductMedia.json', import.meta.url)
const runtime = JSON.parse(await readFile(runtimePath, 'utf8'))
const source = JSON.parse(await readFile(sourcePath, 'utf8'))
const before = await readFile(runtimePath)
const runtimeSkus = Object.keys(runtime).sort()
const sourceSkus = Object.keys(source).sort()

if (runtimeSkus.length !== 304 || sourceSkus.length !== runtimeSkus.length || runtimeSkus.some((sku, index) => sku !== sourceSkus[index])) {
  throw new Error(`Runtime/source SKU set differs: runtime=${runtimeSkus.length}, source=${sourceSkus.length}`)
}

const compact = {}
for (const sku of runtimeSkus) {
  const current = runtime[sku]
  const canonical = source[sku]
  for (const field of ['primary', 'width', 'height', 'srcSet', 'sourceStatus', 'alt']) {
    if (current[field] !== canonical[field]) throw new Error(`${sku}: runtime ${field} differs from source manifest`)
  }
  if (!canonical.sourceProvenance || !canonical.sourceVisualReview) throw new Error(`${sku}: canonical provenance or visual review is missing`)
  if (typeof current.approved !== 'boolean') throw new Error(`${sku}: runtime approval flag is missing`)
  compact[sku] = {
    primary: current.primary,
    width: current.width,
    height: current.height,
    srcSet: current.srcSet,
    sourceStatus: current.sourceStatus,
    alt: current.alt,
    approved: current.approved,
  }
}

const after = `${JSON.stringify(compact)}\n`
await writeFile(runtimePath, after)
console.log(JSON.stringify({
  skus: runtimeSkus.length,
  provenancePreservedInSource: sourceSkus.filter((sku) => Boolean(source[sku].sourceProvenance)).length,
  visualReviewsPreservedInSource: sourceSkus.filter((sku) => Boolean(source[sku].sourceVisualReview)).length,
  runtimeRawBytesBefore: before.byteLength,
  runtimeRawBytesAfter: Buffer.byteLength(after),
  runtimeGzipBytesBefore: gzipSync(before).byteLength,
  runtimeGzipBytesAfter: gzipSync(after).byteLength,
}, null, 2))
