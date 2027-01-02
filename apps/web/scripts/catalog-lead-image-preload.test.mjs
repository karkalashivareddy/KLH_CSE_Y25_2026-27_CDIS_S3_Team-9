import test from 'node:test'
import assert from 'node:assert/strict'
import { catalogLeadImagePreload } from './catalog-lead-image-preload.mjs'

const href = '/images/products/responsive/CR-11-04-02-900.webp'
const srcSet = '/images/products/responsive/CR-11-04-02-400.webp 400w, /images/products/responsive/CR-11-04-02-640.webp 640w, /images/products/responsive/CR-11-04-02-900.webp 900w'

test('preloads a validated responsive image selected from the current catalog response', () => {
  assert.equal(catalogLeadImagePreload({ href, srcSet }), '<link rel="preload" as="image" href="/images/products/responsive/CR-11-04-02-900.webp" imagesrcset="/images/products/responsive/CR-11-04-02-400.webp 400w, /images/products/responsive/CR-11-04-02-640.webp 640w, /images/products/responsive/CR-11-04-02-900.webp 900w" imagesizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 25vw" fetchpriority="high" />')
})

test('omits absent or malformed catalog image hints', () => {
  assert.equal(catalogLeadImagePreload({ href: undefined, srcSet }), '')
  assert.equal(catalogLeadImagePreload({ href: 'https://example.test/image.webp', srcSet }), '')
  assert.equal(catalogLeadImagePreload({ href, srcSet: '/images/products/other.png 400w' }), '')
  assert.equal(catalogLeadImagePreload({ href: '/images/products/responsive/CR-11-04-02.webp?x=" onload="bad', srcSet }), '')
})
