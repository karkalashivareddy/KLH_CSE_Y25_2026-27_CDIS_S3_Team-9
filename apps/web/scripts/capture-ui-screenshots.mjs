import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '../../..')
const outDir = path.join(repoRoot, 'docs/ui-redesign/screenshots/current')
const baseURL = process.env.SCREENSHOT_BASE_URL ?? 'http://127.0.0.1:4320/'

const viewports = [
  { name: 'desktop-1440x900', width: 1440, height: 900 },
  { name: 'tablet-820x1180', width: 820, height: 1180 },
  { name: 'mobile-390x844', width: 390, height: 844 },
]
const themes = ['dark', 'light']
const routes = [
  { name: 'home', path: '/' },
  { name: 'platform', path: '/platform' },
  { name: 'architecture', path: '/architecture' },
  { name: 'recovery', path: '/recovery' },
  { name: 'catalog', path: '/catalog' },
]

await mkdir(outDir, { recursive: true })
const browser = await chromium.launch()
const manifest = {
  generatedAt: new Date().toISOString(),
  baseURL,
  motion: 'off',
  note: 'Viewport screenshots of the current production build. Diagrams are labelled illustrative; PostgreSQL is current and MongoDB is planned.',
  captures: [],
}

try {
  for (const theme of themes) {
    for (const viewport of viewports) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
        colorScheme: theme,
        reducedMotion: 'reduce',
      })
      await context.addInitScript((value) => {
        localStorage.setItem('cr-theme', value)
        localStorage.setItem('cr-motion', 'off')
      }, theme)
      const page = await context.newPage()
      for (const route of routes) {
        await page.goto(new URL(route.path, baseURL).toString(), { waitUntil: 'domcontentloaded' })
        await page.evaluate(() => globalThis.document.fonts.ready)
        await page.waitForTimeout(150)
        const file = path.join(outDir, `${theme}-${viewport.name}-${route.name}.png`)
        await page.screenshot({ path: file })
        manifest.captures.push({
          theme,
          viewport: viewport.name,
          size: `${viewport.width}x${viewport.height}`,
          route: route.path,
          file: path.relative(repoRoot, file).replaceAll('\\', '/'),
        })
      }
      await context.close()
    }
  }
} finally {
  await browser.close()
}

await writeFile(path.join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
console.log(`Captured ${manifest.captures.length} screenshots into ${path.relative(repoRoot, outDir)}`)
