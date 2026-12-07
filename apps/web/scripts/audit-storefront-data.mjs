import { mkdir, readFile, writeFile } from 'node:fs/promises'

const origin = process.env.STOREFRONT_API_ORIGIN ?? 'http://localhost:8080'
const first = await fetch(`${origin}/api/v1/products?page=0&size=100`).then((r) => {
  if (!r.ok) throw new Error(`Catalog request failed: ${r.status}`)
  return r.json()
})
const pages = await Promise.all(Array.from({ length: first.totalPages }, (_, page) =>
  fetch(`${origin}/api/v1/products?page=${page}&size=100`).then((r) => {
    if (!r.ok) throw new Error(`Catalog page ${page} failed: ${r.status}`)
    return r.json()
  }),
))
const [categories] = await Promise.all([
  fetch(`${origin}/api/v1/categories`).then((r) => {
    if (!r.ok) throw new Error(`Categories request failed: ${r.status}`)
    return r.json()
  }),
])
const imageSource = await readFile(new URL('../src/lib/merchandiseImage.ts', import.meta.url), 'utf8')
const imageMap = new Map([...imageSource.matchAll(/\['([^']+)',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)'\]/gu)].map(([, sku, path, , status, provenance]) => [sku, { path, status, provenance }]))
const byId = new Map(categories.map((category) => [category.id, category.name]))
const products = pages.flatMap((page) => page.content).map((product) => {
  const match = product.name.match(/^([^\s]+)\s+(.+)$/u)
  return {
    id: product.id,
    productCode: product.sku,
    name: product.name,
    categoryId: product.category_id,
    department: product.category_name ?? byId.get(product.category_id) ?? 'Uncategorized',
    price: product.price,
    currency: product.currency,
    line: match?.[1] ?? 'Unclassified',
    type: match?.[2] ?? product.name,
    description: product.description ?? product.short_description ?? '',
    imageUrl: product.image_url ?? null,
    storefrontImage: imageMap.get(product.sku)?.path ?? null,
    mediaStatus: imageMap.get(product.sku)?.status ?? 'type-specific SVG concept artwork fallback; photography needed',
    mediaProvenance: imageMap.get(product.sku)?.provenance ?? null,
    galleryImages: [],
    visualReviewStatus: imageMap.has(product.sku)
      ? 'visually checked for product-type relevance; exact fictional SKU variant not verified'
      : 'not visually reviewed; generic concept fallback is not accepted as photography',
    status: product.status,
    createdAt: product.created_at,
  }
})

await mkdir('../../docs/assets', { recursive: true })
await mkdir('../../docs/reports', { recursive: true })
await writeFile('../../docs/assets/product-image-inventory.json', `${JSON.stringify({
  generatedAt: new Date().toISOString(),
  source: `${origin}/api/v1/products` ,
  readOnly: true,
  totalProducts: products.length,
  totalCategories: categories.length,
  mappedStorefrontImages: products.filter((product) => product.storefrontImage).length,
  products,
}, null, 2)}\n`)

const lineCounts = groupCounts(products, (product) => product.line)
const typeCounts = groupCounts(products, (product) => product.type)
const duplicateNames = [...groupCounts(products, (product) => product.name)].filter(([, count]) => count > 1)
const noDescription = products.filter((product) => !product.description.trim())
const seededDescription = products.filter((product) => /fictional CloudResilience demo design/iu.test(product.description))
const highPrice = products.filter((product) => product.currency === 'INR' && product.price >= 7000)
const mapped = products.filter((product) => product.storefrontImage)
const licensed = mapped.filter((product) => product.mediaStatus === 'licensed-product-type-photo')
const generated = mapped.filter((product) => product.mediaStatus === 'generated-concept-photo')
const legacy = mapped.filter((product) => product.mediaStatus === 'legacy-demo-concept')
const topPrice = [...products].sort((a, b) => b.price - a.price).slice(0, 20)
const markdown = [
  '# Storefront data review',
  '',
  `Read-only catalog snapshot generated ${new Date().toISOString()}. Source: \`${origin}/api/v1/products\`.`,
  '',
  '## Snapshot',
  '',
  `- Products: ${products.length}; active categories: ${categories.length}.`,
  `- Currency reported by API: ${[...new Set(products.map((product) => product.currency))].join(', ')}.`,
  `- Product types derived from the first name token: ${typeCounts.size}. This is a naming heuristic, not an authoritative taxonomy.`,
  `- Product lines derived from the first name token: ${lineCounts.size}. This is a naming heuristic, not an authoritative taxonomy.`,
  `- Missing/blank descriptions: ${noDescription.length}.`,
  `- Seed boilerplate descriptions explicitly label fictional demo designs: ${seededDescription.length}.`,
  `- Exact duplicate product names: ${duplicateNames.length}.`,
  `- SKU-specific local media mappings matching current products: ${mapped.length}/${products.length} (${licensed.length} licensed product-type photos; ${generated.length} generated concept photos; ${legacy.length} legacy demo assets).`,
  `- Remaining products use type-specific SVG studio artwork and need photography: ${products.length - mapped.length}.`,
  '',
  '## Derived product type and line breakdown',
  '',
  '### Types',
  '',
  ...[...typeCounts].sort(([a], [b]) => a.localeCompare(b)).map(([name, count]) => `- ${name}: ${count}`),
  '',
  '### Name prefixes (candidate lines)',
  '',
  ...[...lineCounts].sort(([a], [b]) => a.localeCompare(b)).map(([name, count]) => `- ${name}: ${count}`),
  '',
  '## Pricing review candidates (no values changed)',
  '',
  `The API returns INR for all ${products.length} products. ${highPrice.length} demo prices are at least ₹7,000; this is a review threshold only, not proof of an incorrect price. The catalog does not publish cost, material, or pricing-policy evidence, so these values should be approved before any seed correction. Historical orders/payments must not be rewritten.`,
  '',
  ...topPrice.map((product) => `- ${product.name} (${product.productCode}, ${product.department}): ₹${product.price.toLocaleString('en-IN')}`),
  '',
  '## Description and duplicate-name review',
  '',
  `- Missing descriptions: ${noDescription.length}${noDescription.length ? ` (${noDescription.map((product) => product.productCode).join(', ')})` : ''}.`,
  `- Fictional-demo boilerplate: ${seededDescription.length}. The current catalog data itself describes these as fictional demo designs; this disclosure should remain visible in customer-facing product details.`,
  `- Exact duplicate names: ${duplicateNames.length}${duplicateNames.length ? ` (${duplicateNames.map(([name, count]) => `${name} × ${count}`).join('; ')})` : ''}.`,
  '',
  '## Recommendation',
  '',
  'Use a separate, reversible, development-only seed update for any price, description, or naming cleanup. This audit is read-only and makes no catalog changes. Validate against a product-type pricing policy and preserve all order/payment snapshots.',
  '',
]
await writeFile('../../docs/reports/STOREFRONT_DATA_REVIEW.md', `${markdown.join('\n')}\n`)
console.log(JSON.stringify({ products: products.length, categories: categories.length, distinctTypes: typeCounts.size, candidateLines: lineCounts.size, mapped: mapped.length, licensed: licensed.length, generated: generated.length, legacy: legacy.length, missingDescriptions: noDescription.length, boilerplateDescriptions: seededDescription.length, duplicateNames: duplicateNames.length, highPriceCandidates: highPrice.length }))

function groupCounts(items, key) {
  return items.reduce((counts, item) => counts.set(key(item), (counts.get(key(item)) ?? 0) + 1), new Map())
}
