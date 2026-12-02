import { gzipSync } from 'node:zlib'
import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const distDir = path.resolve(root, process.argv[2] ?? 'dist')
const assetsDir = path.join(distDir, 'assets')
const maxInitialGzipBytes = 180 * 1024

function initialScriptNames(html) {
  const names = new Set()
  for (const tag of html.match(/<script[^>]*>/g) ?? []) {
    const match = tag.match(/src="([^"]+\.js)"/)
    if (match) names.add(path.basename(match[1]))
  }
  for (const tag of html.match(/<link[^>]*>/g) ?? []) {
    if (!/rel="modulepreload"/.test(tag)) continue
    const match = tag.match(/href="([^"]+\.js)"/)
    if (match) names.add(path.basename(match[1]))
  }
  return names
}

async function main() {
  let entries
  try {
    entries = await readdir(assetsDir, { withFileTypes: true })
  } catch (error) {
    console.error(`BLOCKED locally / CI required: dist assets not found at ${assetsDir}: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(2)
  }

  const html = await readFile(path.join(distDir, 'index.html'), 'utf8')
  const initialNames = initialScriptNames(html)
  const jsFiles = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
  if (jsFiles.length === 0) {
    console.error('BLOCKED locally / CI required: no JS assets found in dist/assets')
    process.exit(2)
  }

  const report = []
  let initialTotal = 0
  for (const file of jsFiles) {
    const fullPath = path.join(assetsDir, file.name)
    const content = await readFile(fullPath)
    const gzipBytes = gzipSync(content, { level: 9 }).length
    const info = await stat(fullPath)
    const initial = initialNames.has(file.name)
    if (initial) initialTotal += gzipBytes
    report.push({ name: file.name, bytes: info.size, gzipBytes, initial })
  }

  report.sort((a, b) => b.gzipBytes - a.gzipBytes)
  console.log('Bundle report (gzip bytes):')
  for (const item of report) {
    console.log(`${item.initial ? 'INITIAL' : 'lazy   '} ${item.name}  raw=${item.bytes} gzip=${item.gzipBytes}`)
  }
  console.log(`Initial route JS gzip total: ${initialTotal} bytes (budget ${maxInitialGzipBytes})`)

  if (initialTotal > maxInitialGzipBytes) {
    console.error(`Bundle budget breached: initial route JS gzip ${initialTotal} > ${maxInitialGzipBytes}`)
    process.exit(1)
  }

  console.log('Bundle budget check passed.')
}

await main()
