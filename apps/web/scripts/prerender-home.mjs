import { createServer } from 'vite'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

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
  for (const route of routeShells) {
    const markup = renderInitialRoute(route)
    const output = html.replace(marker, `<div id="root" data-prerendered="true">${markup}</div>`)
    const filename = `${route.slice(1)}.html`
    await writeFile(path.join(webRoot, 'dist', filename), output, 'utf8')
  }
  console.log(`Pre-rendered home and ${routeShells.length} truthful route loading shells into dist/`)
} finally {
  await vite.close()
}
