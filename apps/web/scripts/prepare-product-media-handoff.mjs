import { mkdir, readFile, writeFile } from 'node:fs/promises'

const inventoryPath = new URL('../../../docs/assets/product-image-inventory.json', import.meta.url)
const outputPath = new URL('../../../docs/assets/missing-product-media.json', import.meta.url)
const inventory = JSON.parse(await readFile(inventoryPath, 'utf8'))
const products = inventory.products ?? []
const unresolved = products.filter((product) => !product.storefrontImage)

if (!products.length || !inventory.readOnly) throw new Error('Expected a non-empty read-only catalog inventory')
if (new Set(products.map((product) => product.productCode)).size !== products.length) throw new Error('Duplicate SKU in inventory')

const items = unresolved.map((product) => {
  const type = product.type || product.name
  const family = normalize(type)
  const subject = `${product.line} ${type}`.trim()
  const visualBrief = [
    `Create an original premium e-commerce studio image of one ${subject}.`,
    `This is a fictional CloudResilience ${product.department} catalog concept, SKU ${product.productCode}; depict the named ${type} clearly and recognizably.`,
    'Use a distinctive physical design for this SKU; do not reuse or recolor another product image.',
    'Use realistic materials and construction without inventing technical specifications that are not supplied.',
    'Place one product on a warm ivory, sage, pale oak, or dark forest studio surface appropriate to its department.',
    'Soft directional window light, realistic contact shadow, refined commercial product photography, centered 4:5 portrait composition, breathing room.',
    'No text, logo, watermark, packaging copy, people, unrelated products, collage, or visible interface.',
  ].join(' ')
  return {
    productId: product.id,
    sku: product.productCode,
    name: product.name,
    department: product.department,
    family,
    line: product.line,
    productType: type,
    sourceDescription: product.description,
    knownAttributes: [],
    existingCatalogImage: product.imageUrl,
    currentMediaStatus: product.mediaStatus,
    requiredPrimary: {
      path: `/images/products/generated/catalog/${product.productCode}/primary-1200.webp`,
      variants: [400, 800, 1200].map((width) => `/images/products/generated/catalog/${product.productCode}/primary-${width}.webp`),
      format: 'WebP; retain an uncompressed source master outside public assets',
      dimensions: { width: 1200, height: 1500 },
      prompt: visualBrief,
    },
    requiredGalleryImages: [],
    recommendedGalleryViews: [
      { view: 'alternate-angle', prompt: `A second original commercial photograph of the same fictional ${subject}, SKU ${product.productCode}, from a clearly different useful camera angle; preserve the same recognizable design and colorway.` },
      { view: 'material-detail', prompt: `A macro commercial photograph of a genuine visible construction or material detail on the same fictional ${subject}, SKU ${product.productCode}; do not add unsupported technical claims or text.` },
    ],
    provenance: 'pending-original-image-generation-or-licensed-source',
    semanticVerification: 'not-reviewed; do not expose as completed product photography',
  }
})

const familyGroups = [...groupBy(items, (item) => item.family)]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([family, familyItems]) => ({ family, count: familyItems.length, skus: familyItems.map((item) => item.sku) }))

const result = {
  generatedAt: new Date().toISOString(),
  sourceInventory: 'docs/assets/product-image-inventory.json',
  catalogSnapshot: { totalProducts: products.length, mappedProducts: products.length - unresolved.length, unresolvedProducts: unresolved.length },
  status: unresolved.length ? 'OPEN_MEDIA_PRODUCTION_HANDOFF' : 'NO_UNMAPPED_SKUS',
  note: 'This handoff contains production briefs, not image assets. Filenames are targets only. The photo gate remains open until each generated or licensed file is visually reviewed and entered in the authoritative SKU media manifest.',
  familyGroups,
  products: items,
}

await mkdir(new URL('../../../docs/assets/', import.meta.url), { recursive: true })
await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`)
console.log(JSON.stringify({ total: products.length, mapped: products.length - unresolved.length, unresolved: unresolved.length, families: familyGroups.length, output: outputPath.pathname }))

function normalize(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/gu, '-').replace(/^-|-$/gu, '') || 'unclassified'
}

function groupBy(values, key) {
  const groups = new Map()
  for (const value of values) groups.set(key(value), [...(groups.get(key(value)) ?? []), value])
  return groups
}
