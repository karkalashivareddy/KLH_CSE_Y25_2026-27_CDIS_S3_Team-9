import { gzipSync } from 'node:zlib'
import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const distDir = path.resolve(root, process.argv[2] ?? 'dist')
const assetsDir = path.join(distDir, 'assets')
const maxInitialGzipBytes = 180 * 1024

function isInitialJs(name) {
  return /^index-.*\.js$/.test(name)
}

async function main() {
  let entries
  try {
    entries = await readdir(assetsDir, { withFileTypes: true })
  } catch (error) {
    console.error(`BLOCKED locally / CI required: dist assets not found at ${assetsDir}: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(2)
  }

  const jsFiles = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
  if (jsFiles.length === 0) {
    console.error(`BLOCKED locally / CI required: no JS assets found in ${assetsDir}`)
    process.exit(2)
  }

  const report = []
  let initialTotal = 0
  for (const file of jsFiles) {
    const fullPath = path.join(assetsDir, file.name)
    const content = await readFile(fullPath)
    const gzipBytes = gzipSync(content, { level: 9 }).length
    const info = await stat(fullPath)
    const initial = isInitialJs(file.name)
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