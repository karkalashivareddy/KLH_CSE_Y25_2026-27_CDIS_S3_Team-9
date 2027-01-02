import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { distinctProductMediaViews, merchandiseImage, productMedia, productMediaManifest } from './merchandiseImage'

const mappedSkus = [
  'CR-03-01-01', 'CR-03-01-02', 'CR-03-01-03', 'CR-03-01-04', 'CR-03-01-05',
  'CR-01-03-02', 'CR-01-04-02', 'CR-01-02-02', 'CR-01-05-04',
  'CR-01-01-04', 'CR-01-03-04', 'CR-01-04-04', 'CR-01-02-04', 'CR-01-05-05',
  'CR-01-01-05', 'CR-01-03-05', 'CR-01-04-05', 'CR-01-02-05',
  'CR-DESK-MAT', 'CR-DESK-TRAY', 'CR-TRAVEL-POUCH', 'CR-TRAVEL-TOTE',
  'CR-01-01-01', 'CR-01-03-01', 'CR-01-04-01', 'CR-01-05-01',
  'CR-11-04-02', 'CR-11-02-02', 'CR-11-05-02', 'CR-11-01-02', 'CR-11-01-01', 'CR-11-01-03', 'CR-11-01-04', 'CR-11-01-05',
  'CR-05-01-01', 'CR-05-01-02', 'CR-05-01-03', 'CR-05-01-04', 'CR-05-01-05',
  'CR-09-01-01', 'CR-09-01-02', 'CR-09-01-03', 'CR-09-01-04', 'CR-09-01-05',
  'CR-02-04-01', 'CR-02-04-02', 'CR-02-04-03', 'CR-02-04-04', 'CR-02-04-05',
  'CR-12-01-01', 'CR-08-05-01', 'CR-06-01-01', 'CR-06-01-02', 'CR-11-03-02',
  'CR-01-02-01', 'CR-07-01-01', 'CR-07-01-02', 'CR-07-01-03', 'CR-07-01-04', 'CR-07-01-05', 'CR-07-05-01',
  'CR-01-05-03', 'CR-01-01-03', 'CR-01-03-03', 'CR-01-04-03', 'CR-01-02-03',
  'CR-01-05-02', 'CR-01-01-02',
  'CR-02-01-01', 'CR-02-01-02', 'CR-02-01-03', 'CR-02-01-04', 'CR-02-01-05',
  'CR-04-01-02',
  'CR-02-02-01', 'CR-02-02-02', 'CR-02-02-03', 'CR-02-02-04', 'CR-02-02-05',
  'CR-08-03-01', 'CR-02-05-01',
  'CR-03-02-01', 'CR-03-02-02', 'CR-03-02-03', 'CR-03-02-04', 'CR-03-02-05', 'CR-03-03-01', 'CR-03-03-02', 'CR-03-03-03', 'CR-03-03-04', 'CR-03-03-05', 'CR-10-01-01', 'CR-10-01-02', 'CR-10-01-03', 'CR-10-01-04', 'CR-10-01-05',
  'CR-11-02-01', 'CR-11-02-03', 'CR-11-02-04', 'CR-11-02-05',
  'CR-08-01-01', 'CR-08-01-02', 'CR-08-01-03', 'CR-08-01-04', 'CR-08-01-05',
  'CR-08-03-02', 'CR-08-03-03', 'CR-08-03-04', 'CR-08-03-05',
  'CR-10-04-03', 'CR-07-04-01', 'CR-07-04-02', 'CR-07-04-03', 'CR-07-04-04', 'CR-07-04-05',
  'CR-10-04-01', 'CR-10-04-02', 'CR-10-04-04', 'CR-10-04-05',
  'CR-03-05-01', 'CR-03-05-02', 'CR-03-05-03', 'CR-03-05-04', 'CR-03-05-05',
  'CR-11-04-01', 'CR-11-04-03', 'CR-11-04-04', 'CR-11-04-05',
  'CR-04-01-01', 'CR-04-01-03', 'CR-04-01-04', 'CR-04-01-05',
  'CR-02-03-01', 'CR-04-03-03', 'CR-04-05-02', 'CR-07-02-01', 'CR-07-03-01', 'CR-07-05-05',
  'CR-11-03-01', 'CR-11-03-05', 'CR-11-05-01', 'CR-11-05-04',
  'CR-12-05-02', 'CR-03-04-05', 'CR-10-02-02', 'CR-06-03-03', 'CR-05-05-01', 'CR-06-02-01',
  'CR-09-02-04', 'CR-09-03-04', 'CR-09-05-04', 'CR-08-04-04', 'CR-08-02-04', 'CR-08-05-04',
  'CR-04-02-04', 'CR-12-04-04', 'CR-02-05-03', 'CR-10-05-02', 'CR-05-02-01', 'CR-05-03-01',
  'CR-05-04-01', 'CR-04-04-03', 'CR-04-02-03', 'CR-04-05-03', 'CR-12-04-02', 'CR-12-02-02', 'CR-12-03-02',
  'CR-04-03-02', 'CR-06-05-03', 'CR-07-05-02', 'CR-09-04-04', 'CR-08-04-01', 'CR-08-04-02',
  'CR-08-04-03', 'CR-02-03-02', 'CR-02-03-03', 'CR-02-03-04', 'CR-11-05-05',
  'CR-04-03-05', 'CR-05-05-03', 'CR-12-01-02', 'CR-03-04-03', 'CR-10-03-03', 'CR-10-02-03',
  'CR-10-05-03', 'CR-08-05-02', 'CR-08-02-01', 'CR-08-04-05', 'CR-06-01-03', 'CR-06-05-02', 'CR-06-02-03',
  'CR-07-02-05', 'CR-07-03-05', 'CR-03-04-04', 'CR-08-05-05', 'CR-12-05-04', 'CR-12-03-04', 'CR-12-02-04',
  'CR-05-02-03', 'CR-05-03-03', 'CR-05-04-03', 'CR-02-05-02', 'CR-02-05-05', 'CR-02-05-04',
  'CR-05-05-05', 'CR-05-04-05', 'CR-08-02-05', 'CR-12-04-05', 'CR-09-02-05', 'CR-09-03-05',
  'CR-09-05-05', 'CR-07-02-03', 'CR-07-03-03', 'CR-07-05-03', 'CR-11-05-03', 'CR-11-03-03', 'CR-11-03-04',
  'CR-06-02-02', 'CR-08-05-03', 'CR-12-01-04', 'CR-09-04-05', 'CR-04-04-05', 'CR-04-02-05', 'CR-04-05-05',
  'CR-06-03-02', 'CR-06-05-05', 'CR-06-04-03', 'CR-10-05-05', 'CR-10-03-05', 'CR-10-02-05',
  'CR-04-03-01', 'CR-04-05-01', 'CR-04-04-01', 'CR-04-02-01', 'CR-12-02-05', 'CR-12-03-05', 'CR-12-05-05', 'CR-02-03-05', 'CR-03-04-02', 'CR-08-02-02', 'CR-07-02-04', 'CR-07-03-04', 'CR-07-05-04',
  'CR-09-02-01', 'CR-09-03-01', 'CR-09-05-01', 'CR-09-04-01', 'CR-06-04-02', 'CR-12-01-05', 'CR-06-03-05', 'CR-06-01-05', 'CR-06-04-05', 'CR-06-02-05', 'CR-06-03-01', 'CR-06-05-01', 'CR-06-04-01',
  'CR-12-04-03', 'CR-12-01-03', 'CR-12-05-03', 'CR-12-02-03', 'CR-12-03-03', 'CR-10-05-01', 'CR-10-03-01', 'CR-10-02-01', 'CR-05-02-05', 'CR-05-03-05', 'CR-12-04-01', 'CR-12-02-01', 'CR-12-03-01',
  'CR-12-05-01', 'CR-06-03-04', 'CR-06-05-04', 'CR-06-01-04', 'CR-06-04-04', 'CR-06-02-04', 'CR-05-02-04', 'CR-05-03-04', 'CR-05-04-04', 'CR-05-05-04', 'CR-04-04-02', 'CR-04-02-02', 'CR-09-02-03',
  'CR-09-03-03', 'CR-09-05-03', 'CR-09-04-03', 'CR-10-05-04', 'CR-10-03-04', 'CR-10-02-04', 'CR-05-02-02', 'CR-05-03-02', 'CR-05-04-02', 'CR-05-05-02', 'CR-03-04-01', 'CR-07-03-02', 'CR-07-02-02',
  'CR-10-03-02', 'CR-08-02-03', 'CR-04-04-04', 'CR-04-05-04', 'CR-04-03-04', 'CR-09-02-02', 'CR-09-03-02', 'CR-09-05-02', 'CR-09-04-02',
]

describe('SKU-specific storefront media', () => {
  it('maps each approved product to an existing unique local image', () => {
    const paths = mappedSkus.map(sku => merchandiseImage(sku))

    expect(paths.every(Boolean)).toBe(true)
    expect(new Set(paths).size).toBe(paths.length)
    paths.forEach(path => expect(existsSync(resolve(process.cwd(), 'public', path!.slice(1)))).toBe(true))
  })

  it('does not invent an image mapping for unknown products', () => {
    expect(merchandiseImage('UNKNOWN-SKU')).toBeUndefined()
  })

  it('keeps only distinct local image views and rejects duplicate or remote gallery entries', () => {
    const primary = '/images/products/test/primary.webp'
    const second = '/images/products/test/side-view.webp'
    expect(distinctProductMediaViews({
      primary,
      gallery: [primary, second, second, 'https://images.example.invalid/other.webp', '/images/products/../private.webp'],
    })).toEqual([primary, second])
    expect(distinctProductMediaViews(undefined)).toEqual([])
  })

  it('records honest provenance and dimensions for each mapped SKU', () => {
    const manifest = productMediaManifest()
    expect(manifest.size).toBe(mappedSkus.length)
    for (const sku of mappedSkus) {
      const media = productMedia(sku)
      expect(media?.width).toBeGreaterThan(0)
      expect(media?.height).toBeGreaterThan(0)
      expect(media?.provenance).toBeTruthy()
      expect(media?.visualReview).toBe('reviewed')
      expect(media?.gallery).toEqual([])
      if (media?.srcSet) {
        for (const source of media.srcSet.split(',').map(candidate => candidate.trim().split(/\s+/)[0])) {
          expect(existsSync(resolve(process.cwd(), 'public', source.slice(1)))).toBe(true)
        }
      }
    }
    expect([...manifest.values()].some(media => media.status === 'generated-concept-photo')).toBe(true)
    expect([...manifest.values()].some(media => media.status === 'licensed-product-type-photo')).toBe(true)
  })

  it('keeps complete provenance in the source manifest and only display fields in the runtime projection', () => {
    const source = JSON.parse(readFileSync(resolve(process.cwd(), 'src/assets/mappedProductMedia.json'), 'utf8')) as Record<string, Record<string, unknown>>
    const runtime = JSON.parse(readFileSync(resolve(process.cwd(), 'src/assets/runtimeProductMedia.json'), 'utf8')) as Record<string, Record<string, unknown>>
    expect(Object.keys(source)).toHaveLength(mappedSkus.length)
    expect(Object.keys(runtime).sort()).toEqual(Object.keys(source).sort())
    for (const sku of mappedSkus) {
      expect(source[sku]?.sourceProvenance, sku).toBeTruthy()
      expect(source[sku]?.sourceVisualReview, sku).toBeTruthy()
      expect(runtime[sku]?.sourceProvenance, sku).toBeUndefined()
      expect(runtime[sku]?.sourceVisualReview, sku).toBeUndefined()
      expect(runtime[sku]?.primary, sku).toBe(source[sku]?.primary)
      expect(runtime[sku]?.approved, sku).toEqual(expect.any(Boolean))
    }
  })
})
