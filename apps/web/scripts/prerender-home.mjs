import { createServer } from 'vite'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { catalogLeadImagePreload } from './catalog-lead-image-preload.mjs'

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const htmlPath = path.join(webRoot, 'dist', 'index.html')
const vite = await createServer({
  configFile: path.join(webRoot, 'vite.config.ts'),
  root: webRoot,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true },
})

try {
  const { renderHome, renderInitialRoute } = await vite.ssrLoadModule('/src/prerender-home.tsx')
  const html = await readFile(htmlPath, 'utf8')
  await writeFile(path.join(webRoot, 'dist', 'app-shell.html'), html, 'utf8')
  const marker = '<div id="root"></div>'
  if (!html.includes(marker)) throw new Error('Expected empty root element in built index.html')
  const homeMarkup = renderHome()
  await writeFile(htmlPath, html.replace(marker, `<div id="root" data-prerendered="true">${homeMarkup}</div>`), 'utf8')
  const routeShells = ['/catalog', '/cart', '/checkout']
  const builtAssets = await readdir(path.join(webRoot, 'dist', 'assets'))
  const catalogImagePreload = catalogLeadImagePreload({
    href: process.env.CATALOG_LEAD_IMAGE,
    srcSet: process.env.CATALOG_LEAD_SRCSET,
  })
  for (const route of routeShells) {
    const routeName = route.slice(1)
    const moduleAsset = builtAssets.find((asset) => asset.startsWith(`${routeName}-`) && asset.endsWith('.js'))
    const routePreload = moduleAsset ? `<link rel="modulepreload" href="/assets/${moduleAsset}" />` : ''
    // main.tsx starts the default catalog request and route module together.
    // Keeping the document free of a duplicate fetch preload avoids WebKit
    // treating that hint as unused and issuing a second credentialed request.
    const markup = renderInitialRoute(route)
    const imagePreload = route === '/catalog' ? catalogImagePreload : ''
    const output = html.replace(marker, `<div id="root" data-prerendered="true">${markup}</div>`).replace('</head>', `${routePreload}${imagePreload}</head>`)
    const filename = `${routeName}.html`
    await writeFile(path.join(webRoot, 'dist', filename), output, 'utf8')
  }
  console.log(`Pre-rendered home and ${routeShells.length} truthful route loading shells into dist/`)
} finally {
  await vite.close()
}
