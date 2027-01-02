import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repository = path.resolve(app, '../..')
const manifest = JSON.parse(await readFile(path.join(app, 'src/assets/mappedProductMedia.json'), 'utf8'))
const products = []

for (const [productCode, media] of Object.entries(manifest).sort(([left], [right]) => left.localeCompare(right))) {
  const files = []
  for (const [role, src] of [['primary', media.primary], ...Object.entries(media.variants ?? {}).map(([width, variant]) => [`${width}px`, variant.src])]) {
    if (typeof src !== 'string' || !src.startsWith('/images/products/')) throw new Error(`${productCode}: invalid ${role} path`)
    const file = path.resolve(app, 'public', `.${src}`)
    if (!file.startsWith(`${path.join(app, 'public')}${path.sep}`)) throw new Error(`${productCode}: path escapes public directory`)
    const bytes = await readFile(file)
    files.push({ role, src, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') })
  }
  products.push({ productCode, mediaStatus: media.sourceStatus, files })
}

const inventory = { source: 'apps/web/src/assets/mappedProductMedia.json + apps/web/public', totalProducts: products.length, products }
await writeFile(path.join(repository, 'docs/assets/product-image-inventory.json'), `${JSON.stringify(inventory, null, 2)}\n`)
console.log(`Generated inventory for ${products.length} mapped products from manifest and local image bytes`)
