import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const root = process.cwd()
const outDir = path.resolve(process.env.LIGHTHOUSE_OUT_DIR ?? path.resolve(root, '../..', 'docs/qa/evidence/phase-d/lighthouse'))
const baseArg = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://127.0.0.1:5174'
const routesArg = process.argv.find((arg) => arg.startsWith('--routes='))
const routes = (routesArg ? routesArg.slice('--routes='.length) : '/,/catalog,/login,/register')
  .split(',')
  .map((route) => route.trim())
  .filter(Boolean)

const THRESHOLDS = {
  performance: 90,
  accessibility: 95,
  'best-practices': 95,
  seo: 95,
  'largest-contentful-paint': 2500,
  'cumulative-layout-shift': 0.1,
  'interaction-to-next-paint': 200,
}

function blocked(reason) {
  console.error(`BLOCKED locally / CI required: ${reason}`)
  process.exit(2)
}

async function resolveModule(name, fromDir) {
  try {
    const mod = await import(name)
    return mod.default ?? mod
  } catch {
    // continue
  }
  try {
    const { createRequire } = await import('node:module')
    const require = createRequire(pathToFileURL(path.join(fromDir, 'package.json')))
    const resolved = require.resolve(name)
    const mod = await import(pathToFileURL(resolved).href)
    return mod.default ?? mod
  } catch {
    return null
  }
}

async function resolveLighthouse() {
  const local = await resolveModule('lighthouse', root)
  if (local) return { lighthouse: local, source: 'node_modules' }

  const cacheCandidates = [
    path.join(process.env.LOCALAPPDATA ?? '', 'npm-cache/_npx/0f94ee7615faf582/node_modules/lighthouse/core/index.js'),
  ]
  for (const candidate of cacheCandidates) {
    try {
      const mod = await import(pathToFileURL(candidate).href)
      const lighthouse = mod.default ?? mod
      return { lighthouse, source: candidate }
    } catch {
      // continue
    }
  }
  return null
}

async function resolveChromeLauncher() {
  const local = await resolveModule('chrome-launcher', root)
  if (local) return local
  const cacheCandidates = [
    path.join(process.env.LOCALAPPDATA ?? '', 'npm-cache/_npx/0f94ee7615faf582/node_modules/chrome-launcher/dist/index.js'),
  ]
  for (const candidate of cacheCandidates) {
    try {
      const mod = await import(pathToFileURL(candidate).href)
      return mod.default ?? mod
    } catch {
      // continue
    }
  }
  return null
}

async function ensureTargetReachable(base) {
  try {
    const response = await fetch(base, { signal: AbortSignal.timeout(5000) })
    if (!response.ok) blocked(`base URL responded ${response.status}: ${base}`)
  } catch (error) {
    blocked(`target app unavailable at ${base}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function scoreValue(lhr, key) {
  if (key === 'largest-contentful-paint') return lhr.audits['largest-contentful-paint']?.numericValue
  if (key === 'cumulative-layout-shift') return lhr.audits['cumulative-layout-shift']?.numericValue
  if (key === 'interaction-to-next-paint') return lhr.audits['interaction-to-next-paint']?.numericValue ?? lhr.audits['experimental-interaction-to-next-paint']?.numericValue
  return (lhr.categories[key]?.score ?? 0) * 100
}

const DESKTOP_THROTTLING = {
  rttMs: 0,
  throughputKbps: 10240,
  cpuSlowdownMultiplier: 1,
  requestLatencyMs: 0,
  downloadThroughputKbps: 0,
  uploadThroughputKbps: 0,
}

function checkThresholds(lhr) {
  const failures = []
  const blocked = []
  for (const [key, threshold] of Object.entries(THRESHOLDS)) {
    const value = scoreValue(lhr, key)
    if (value == null) {
      if (key === 'interaction-to-next-paint') {
        blocked.push(`${key}: BLOCKED locally / CI required (lab run has no user-interaction trace; measure INP in CI/field)`)
      } else {
        failures.push(`${key}: missing`)
      }
      continue
    }
    if (key === 'cumulative-layout-shift') {
      if (value >= threshold) failures.push(`${key}: ${value} >= ${threshold}`)
    } else if (key === 'largest-contentful-paint' || key === 'interaction-to-next-paint') {
      if (value >= threshold) failures.push(`${key}: ${value}ms >= ${threshold}ms`)
    } else if (value < threshold) {
      failures.push(`${key}: ${value} < ${threshold}`)
    }
  }
  return { failures, blocked }
}

async function run() {
  const resolved = await resolveLighthouse()
  if (!resolved) blocked('Lighthouse 13.6.0 could not be resolved from node_modules or npm cache')
  const chromeLauncher = await resolveChromeLauncher()
  if (!chromeLauncher) blocked('chrome-launcher could not be resolved; required to run Lighthouse programmatically')
  await ensureTargetReachable(baseArg)
  await mkdir(outDir, { recursive: true })

  const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-sandbox'] })
  const failures = []
  const blocked = []
  const summary = []

  try {
    for (const route of routes) {
      for (const formFactor of ['mobile', 'desktop']) {
        const url = new URL(route, baseArg).toString()
        const config = {
          extends: 'lighthouse:default',
          settings: {
            formFactor,
            screenEmulation: formFactor === 'mobile'
              ? { mobile: true, width: 390, height: 844, deviceScaleFactor: 3, disabled: false }
              : { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false },
            throttlingMethod: 'simulate',
            ...(formFactor === 'desktop' ? { throttling: DESKTOP_THROTTLING } : {}),
            onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
          },
        }
        const result = await resolved.lighthouse(url, { port: chrome.port, output: ['json', 'html'], logLevel: 'error' }, config)
        if (!result?.lhr || !result.report) blocked(`Lighthouse returned no report for ${url} ${formFactor}`)
        const [jsonReport, htmlReport] = Array.isArray(result.report) ? result.report : [result.report, '']
        const safeRoute = route === '/' ? 'home' : route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')
        const baseName = `${safeRoute}-${formFactor}`
        await writeFile(path.join(outDir, `${baseName}.json`), jsonReport, 'utf8')
        if (htmlReport) await writeFile(path.join(outDir, `${baseName}.html`), htmlReport, 'utf8')
        const resultChecks = checkThresholds(result.lhr)
        const routeFailures = resultChecks.failures.map((message) => `${url} ${formFactor}: ${message}`)
        const routeBlocked = resultChecks.blocked.map((message) => `${url} ${formFactor}: ${message}`)
        failures.push(...routeFailures)
        blocked.push(...routeBlocked)
        summary.push({ url, formFactor, failures: routeFailures, blocked: routeBlocked })
      }
    }
  } finally {
    await chrome.kill()
  }

  await writeFile(path.join(outDir, 'summary.json'), JSON.stringify({ base: baseArg, routes, thresholds: THRESHOLDS, summary, blocked, source: resolved.source }, null, 2), 'utf8')

  if (blocked.length > 0) {
    console.error('BLOCKED locally / CI required checks:')
    for (const item of blocked) console.error(`- ${item}`)
  }
  if (failures.length > 0) {
    console.error('Lighthouse thresholds breached:')
    for (const failure of failures) console.error(`- ${failure}`)
    process.exit(1)
  }

  console.log(`Local measurable Lighthouse gates passed for ${routes.length} routes x mobile/desktop; ${blocked.length} checks remain BLOCKED locally / CI required. Reports: ${path.relative(root, outDir)}`)
}

await run()
