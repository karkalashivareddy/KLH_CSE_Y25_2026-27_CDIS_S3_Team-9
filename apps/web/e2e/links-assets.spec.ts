import { expect, test } from '@playwright/test'
import { installMockApi } from './fixtures/mockApp'

test.describe('links and assets', () => {
  test('internal links/assets resolve same-origin and critical assets have metadata', async ({ page, baseURL }) => {
    await installMockApi(page, { role: 'customer' })
    await page.goto('/catalog', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'Explore products' })).toBeVisible()

    const origin = new URL(baseURL ?? 'http://127.0.0.1:5174').origin
    const hrefs = await page.evaluate(() => Array.from(document.querySelectorAll('a[href]')).map((a) => (a as HTMLAnchorElement).href))
    const internal = [...new Set(hrefs.filter((href) => href.startsWith(origin) && !href.includes('#')))]

    for (const href of internal.slice(0, 25)) {
      const response = await page.request.get(href)
      expect(response.status(), `link ${href}`).toBeLessThan(400)
    }

    const assetChecks = await page.evaluate(() => {
      const imgs = Array.from(document.images).map((img) => ({
        src: img.currentSrc || img.src,
        alt: img.getAttribute('alt'),
        width: img.getAttribute('width') ?? img.naturalWidth,
        height: img.getAttribute('height') ?? img.naturalHeight,
      }))
      const manifest = document.querySelector('link[rel="manifest"]')?.getAttribute('href')
      const icon = document.querySelector('link[rel="icon"]')?.getAttribute('href')
      const og = document.querySelector('meta[property="og:image"]')?.getAttribute('content')
      const fonts = Array.from(document.fonts.values()).map((font) => font.family)
      return { imgs, manifest, icon, og, fonts }
    })

    for (const img of assetChecks.imgs) {
      expect(img.alt, `img alt for ${img.src}`).not.toBeNull()
      expect(String(img.width), `img width for ${img.src}`).not.toBe('0')
      expect(String(img.height), `img height for ${img.src}`).not.toBe('0')
      if (img.src.startsWith(origin) || img.src.startsWith('data:')) {
        if (img.src.startsWith(origin)) {
          const response = await page.request.get(img.src)
          expect(response.status(), `image ${img.src}`).toBeLessThan(400)
        }
      } else {
        throw new Error(`Unexpected external image origin: ${img.src}`)
      }
    }

    for (const path of [assetChecks.manifest, assetChecks.icon, assetChecks.og]) {
      expect(path).toBeTruthy()
      const url = new URL(path as string, origin).toString()
      expect(url.startsWith(origin) || url.startsWith('data:')).toBe(true)
      if (url.startsWith(origin)) {
        const response = await page.request.get(url)
        expect(response.status(), `asset ${url}`).toBeLessThan(400)
      }
    }

    expect(assetChecks.fonts.length).toBeGreaterThan(0)
  })
})