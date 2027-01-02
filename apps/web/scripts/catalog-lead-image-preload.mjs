const responsiveAsset = /^\/images\/products\/responsive\/[A-Za-z0-9][A-Za-z0-9._-]*\.webp$/
const srcSetEntry = /^\/images\/products\/responsive\/[A-Za-z0-9][A-Za-z0-9._-]*\.webp\s+[1-9][0-9]*w$/

/**
 * Emit a route-only preload for the current API-selected lead product. The
 * image hint never supplies product identity or display data to the app.
 */
export function catalogLeadImagePreload({ href, srcSet }) {
  if (typeof href !== 'string' || !responsiveAsset.test(href) || typeof srcSet !== 'string') return ''
  const entries = srcSet.split(',').map((entry) => entry.trim())
  if (!entries.length || entries.some((entry) => !srcSetEntry.test(entry)) || !entries.some((entry) => entry.startsWith(`${href} `))) return ''
  const safeSrcSet = entries.join(', ')
  return `<link rel="preload" as="image" href="${href}" imagesrcset="${safeSrcSet}" imagesizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 25vw" fetchpriority="high" />`
}
