import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const root = process.cwd()
const outDir = path.resolve(root, '../..', 'docs/qa/evidence/gate1/lighthouse-median')
const baseArg = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://127.0.0.1:4320'
const routesArg = process.argv.find((arg) => arg.startsWith('--routes='))
const routes = (routesArg ? routesArg.slice('--routes='.length) : '/,/platform,/catalog')
  .split(',').map((route) => route.trim()).filter(Boolean)
const runsArg = process.argv.find((arg) => arg.startsWith('--runs='))
const RUNS = runsArg ? Number(runsArg.slice('--runs='.length)) : 5

const TARGETS = {
  performance: { min: 90, unit: '' },
  'largest-contentful-paint': { max: 2500, unit: 'ms' },
  'total-blocking-time': { max: 200, unit: 'ms' },
  'cumulative-layout-shift': { max: 0.1, unit: '' },
}

async function resolveModule(name) {
  try {
    const mod = await import(name)
    return mod.default ?? mod
  } catch { /* continue */ }
  const { createRequire } = await import('node:module')
  try {
    const require = createRequire(pathToFileURL(path.join(root, 'package.json')))
    const resolved = require.resolve(name)
    const mod = await import(pathToFileURL(resolved).href)
    return mod.default ?? mod
  } catch { return null }
}

async function resolveLighthouse() {
  const local = await resolveModule('lighthouse')
  if (local) return { lighthouse: local, source: 'node_modules' }
  const candidates = [
    path.join(process.env.LOCALAPPDATA ?? '', 'npm-cache/_npx/0f94ee7615faf582/node_modules/lighthouse/core/index.js'),
  ]
  for (const candidate of candidates) {
    try {
      const mod = await import(pathToFileURL(candidate).href)
      return { lighthouse: mod.default ?? mod, source: candidate }
    } catch { /* continue */ }
  }
  return null
}

function metric(lhr, key) {
  if (key === 'performance') return (lhr.categories.performance?.score ?? 0) * 100
  return lhr.audits[key]?.numericValue ?? null
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

async function run() {
  const resolved = await resolveLighthouse()
  if (!resolved) throw new Error('Lighthouse could not be resolved from node_modules or npm cache')
  let chromeLauncher = await resolveModule('chrome-launcher')
  if (!chromeLauncher) {
    const candidate = path.join(process.env.LOCALAPPDATA ?? '', 'npm-cache/_npx/0f94ee7615faf582/node_modules/chrome-launcher/dist/index.js')
    try {
      const mod = await import(pathToFileURL(candidate).href)
      chromeLauncher = mod.default ?? mod
    } catch { /* continue */ }
  }
  if (!chromeLauncher) throw new Error('chrome-launcher could not be resolved')

  try {
    const response = await fetch(baseArg, { signal: AbortSignal.timeout(5000) })
    if (!response.ok) throw new Error(`base URL responded ${response.status}`)
  } catch (error) {
    console.error(`BLOCKED: target app unavailable at ${baseArg}: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(2)
  }

  await mkdir(outDir, { recursive: true })
  const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-sandbox'] })
  const results = []

  try {
    for (const route of routes) {
      const url = new URL(route, baseArg).toString()
      const config = {
        extends: 'lighthouse:default',
        settings: {
          formFactor: 'mobile',
          screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 3, disabled: false },
          throttlingMethod: 'simulate',
          onlyCategories: ['performance'],
        },
      }
      const perRun = []
      for (let i = 1; i <= RUNS; i += 1) {
        const result = await resolved.lighthouse(url, { port: chrome.port, output: 'json', logLevel: 'error' }, config)
        if (!result?.lhr || !result.report) throw new Error(`No Lighthouse report for ${url} run ${i}`)
        const lhr = result.lhr
        const safeRoute = route === '/' ? 'home' : route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')
        await writeFile(path.join(outDir, `${safeRoute}-run${i}.json`), result.report, 'utf8')
        const values = {}
        for (const key of Object.keys(TARGETS)) values[key] = metric(lhr, key)
        perRun.push({ run: i, values, fetchTime: lhr.fetchTime })
        console.log(`${url} run ${i}: performance=${values.performance?.toFixed(1)} LCP=${values['largest-contentful-paint']?.toFixed(0)}ms TBT=${values['total-blocking-time']?.toFixed(0)}ms CLS=${values['cumulative-layout-shift']?.toFixed(3)}`)
      }
      const stats = {}
      for (const key of Object.keys(TARGETS)) {
        const values = perRun.map((entry) => entry.values[key]).filter((value) => value != null)
        stats[key] = values.length
          ? { median: median(values), min: Math.min(...values), max: Math.max(...values), spread: Math.max(...values) - Math.min(...values), samples: values.length }
          : { median: null, min: null, max: null, spread: null, samples: 0 }
      }
      const verdict = {}
      for (const [key, target] of Object.entries(TARGETS)) {
        const value = stats[key].median
        verdict[key] = value == null ? 'BLOCKED (metric absent)'
          : target.min != null ? (value >= target.min ? 'PASS' : 'FAIL')
            : (value <= target.max ? 'PASS' : 'FAIL')
      }
      results.push({ url, runs: perRun, stats, verdict })
    }
  } finally {
    await chrome.kill()
  }

  const payload = {
    base: baseArg,
    routes,
    runsPerRoute: RUNS,
    preset: 'Lighthouse mobile: 390x844 @3x, simulate throttling, default mobile network/CPU',
    targets: TARGETS,
    source: resolved.source,
    results,
    note: 'INP is not measured by a lab-only Lighthouse run; it remains BLOCKED locally / CI required.',
  }
  await writeFile(path.join(outDir, 'median-summary.json'), JSON.stringify(payload, null, 2), 'utf8')

  const lines = [
    '# Lighthouse mobile verification — 5 runs per route',
    '',
    `Base: \`${baseArg}\` · preset: ${payload.preset} · generated ${new Date().toISOString()}`,
    '',
    '| Route | Metric | Median | Min | Max | Spread | Target | Verdict (median) |',
    '| --- | --- | ---: | ---: | ---: | ---: | --- | --- |',
  ]
  for (const result of results) {
    for (const [key, target] of Object.entries(TARGETS)) {
      const s = result.stats[key]
      const targetText = target.min != null ? `>= ${target.min}${target.unit}` : `<= ${target.max}${target.unit}`
      lines.push(`| ${result.url} | ${key} | ${s.median?.toFixed(3) ?? 'n/a'} | ${s.min?.toFixed(3) ?? 'n/a'} | ${s.max?.toFixed(3) ?? 'n/a'} | ${s.spread?.toFixed(3) ?? 'n/a'} | ${targetText} | ${result.verdict[key]} |`)
    }
  }
  lines.push('', 'Raw per-run LHR files: `docs/qa/evidence/gate1/lighthouse-median/`.', '')
  await writeFile(path.join(outDir, 'median-summary.md'), lines.join('\n'), 'utf8')
  console.log(`Wrote ${path.relative(root, outDir)}/median-summary.md and median-summary.json`)
}

await run()
