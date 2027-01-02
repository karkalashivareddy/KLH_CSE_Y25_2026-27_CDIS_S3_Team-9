import { mkdir, writeFile, readFile } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { pathToFileURL } from 'node:url'
import { sourceFingerprint } from './evidence-source-fingerprint.mjs'
import { closeOwnedBrowser, isValidMeasurement, runOwnedBrowserAttempt } from './lighthouse-browser-lifecycle.mjs'

const root = process.cwd()
const execFileAsync = promisify(execFile)
const baseOutput = path.resolve(process.env.LIGHTHOUSE_OUT_DIR ?? path.resolve(root, '../..', 'docs/release/evidence/lighthouse'))
const invocationId = `${new Date().toISOString().replace(/[:.]/g, '-')}-pid${process.pid}`
const outDir = path.join(baseOutput, invocationId)
const baseArg = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://127.0.0.1:5174'
const arg = (name) => process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3)
const routes = (arg('routes') ?? '/,/catalog,/login,/register').split(',').map((route) => route.trim()).filter(Boolean)
const runCount = Number(arg('runs') ?? 1)
const maxRetries = Number(arg('retries') ?? 2)
const factorArg = arg('form-factor')
const formFactors = factorArg ? [factorArg] : ['mobile', 'desktop']
if (formFactors.some((factor) => !['mobile', 'desktop'].includes(factor))) throw new Error('--form-factor must be mobile or desktop')
if (!Number.isInteger(runCount) || runCount < 1 || runCount > 5) throw new Error('--runs must be an integer from 1 to 5')
if (!Number.isInteger(maxRetries) || maxRetries < 0 || maxRetries > 3) throw new Error('--retries must be an integer from 0 to 3')

const THRESHOLDS = { performance: 90, accessibility: 95, 'best-practices': 95, seo: 95, 'largest-contentful-paint': 2500, 'cumulative-layout-shift': 0.1, 'interaction-to-next-paint': 200 }
const DESKTOP_THROTTLING = { rttMs: 0, throughputKbps: 10240, cpuSlowdownMultiplier: 1, requestLatencyMs: 0, downloadThroughputKbps: 0, uploadThroughputKbps: 0 }
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function resolveModule(name, fromDir) {
  try { const mod = await import(name); return mod.default ?? mod } catch { /* Resolve from the caller's package root below. */ }
  try {
    const { createRequire } = await import('node:module')
    const resolved = createRequire(pathToFileURL(path.join(fromDir, 'package.json'))).resolve(name)
    const mod = await import(pathToFileURL(resolved).href)
    return mod.default ?? mod
  } catch { return null }
}

async function resolveCached(name, relativePath) {
  const candidates = [path.join(process.env.LOCALAPPDATA ?? '', 'npm-cache/_npx/0f94ee7615faf582/node_modules', relativePath)]
  for (const candidate of candidates) {
    try { const mod = await import(pathToFileURL(candidate).href); return { module: mod.default ?? mod, source: candidate } } catch { /* Try the project installation next. */ }
  }
  const local = await resolveModule(name, root)
  return local ? { module: local, source: 'node_modules' } : null
}

async function fingerprint() {
  const { stdout: head } = await execFileAsync('git', ['rev-parse', 'HEAD'], { cwd: root, windowsHide: true })
  const { stdout: status } = await execFileAsync('git', ['status', '--short'], { cwd: root, windowsHide: true })
  return { head: head.trim(), status: status.trim(), sha256: sourceFingerprint(path.resolve(root, '../..')) }
}

async function ensureReachable(base) {
  try { const response = await fetch(base, { signal: AbortSignal.timeout(5000) }); if (!response.ok) throw new Error(`HTTP ${response.status}`) }
  catch (error) { throw new Error(`target app unavailable at ${base}: ${error instanceof Error ? error.message : String(error)}`, { cause: error }) }
}

function metric(lhr, key) {
  if (key === 'largest-contentful-paint') return lhr.audits[key]?.numericValue
  if (key === 'cumulative-layout-shift') return lhr.audits[key]?.numericValue
  if (key === 'interaction-to-next-paint') return lhr.audits[key]?.numericValue ?? lhr.audits['experimental-interaction-to-next-paint']?.numericValue
  return (lhr.categories[key]?.score ?? 0) * 100
}

function checkThresholds(lhr) {
  const failures = []; const blocked = []
  for (const [key, threshold] of Object.entries(THRESHOLDS)) {
    const value = metric(lhr, key)
    if (value == null) {
      if (key === 'interaction-to-next-paint') blocked.push('INP requires a real interaction/field trace; not measured by navigation-only Lighthouse')
      else failures.push(`${key}: missing`)
    } else if (key === 'cumulative-layout-shift' ? value >= threshold : value >= threshold && ['largest-contentful-paint', 'interaction-to-next-paint'].includes(key) || !['cumulative-layout-shift', 'largest-contentful-paint', 'interaction-to-next-paint'].includes(key) && value < threshold) {
      failures.push(`${key}: ${value}${key.includes('paint') ? 'ms' : ''} breaches ${threshold}`)
    }
  }
  return { failures, blocked }
}

async function resourceSnapshot() {
  const snapshot = { at: new Date().toISOString(), loadAverage: os.loadavg(), freeMemoryBytes: os.freemem(), totalMemoryBytes: os.totalmem() }
  if (process.platform === 'win32') {
    try {
      const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-Command', "Get-Process chrome -ErrorAction SilentlyContinue | Select-Object Id,CPU,WorkingSet64,StartTime | ConvertTo-Json -Compress"], { windowsHide: true, timeout: 10000, maxBuffer: 1024 * 1024 })
      snapshot.chromeProcesses = stdout.trim() ? JSON.parse(stdout) : []
    } catch (error) { snapshot.chromeProcessQueryError = error instanceof Error ? error.message : String(error) }
  }
  return snapshot
}

async function writeJson(file, value) { await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8') }
function sanitizeTrace(value, property = '', replacements = new Map()) {
  const sensitiveProperty = /^(?:authorization|cookie|set-cookie|api[_-]?key|navigation[_-]?api[_-]?key|navigation[_-]?token|frame[_-]?token|embedding[_-]?token|access[_-]?token|refresh[_-]?token|session[_-]?token|frame[_-]?seq[_-]?id|layer[_-]?tree[_-]?id|token|secret|password|credential)$/i.test(property)
  const replacementFor = (text) => {
    if (!replacements.has(text)) replacements.set(text, `r${replacements.size + 1}`)
    return replacements.get(text)
  }
  if (sensitiveProperty) return replacementFor(typeof value === 'string' ? value : JSON.stringify(value))
  if (typeof value === 'string') {
    return value
      .replace(/([?&](?:api[_-]?key|access[_-]?token|refresh[_-]?token|session[_-]?token|token|secret|password)=)([^&#\s]+)/gi, (_match, prefix, raw) => `${prefix}${replacementFor(raw)}`)
      .replace(/((?:frame[_-]?token|embedding[_-]?token|navigation[_-]?token|navigation[_-]?api[_-]?key|frame[_-]?seq[_-]?id|layer[_-]?tree[_-]?id|api[_-]?key|access[_-]?token|refresh[_-]?token|session[_-]?token|authorization|cookie|secret|password)\s*[=:]\s*["']?)([^"'\s,}\]]+)/gi, (_match, prefix, raw) => `${prefix}${replacementFor(raw)}`)
  }
  if (Array.isArray(value)) return value.map((item) => sanitizeTrace(item, '', replacements))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, sanitizeTrace(item, key, replacements)]))
  return value
}
async function safeChromeVersion(chrome) {
  try { const response = await fetch(`http://127.0.0.1:${chrome.port}/json/version`, { signal: AbortSignal.timeout(3000) }); return await response.json() }
  catch (error) { return { error: error instanceof Error ? error.message : String(error) } }
}

async function runAttempt({ lighthouse, chromeLauncher, url, route, factor, validIndex, attemptIndex, config, versions, candidate }) {
  const safeRoute = route === '/' ? 'home' : route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')
  const attemptId = `${safeRoute}-${factor}-valid${String(validIndex).padStart(2, '0')}-attempt${String(attemptIndex).padStart(2, '0')}`
  const attemptDir = path.join(outDir, attemptId)
  await mkdir(attemptDir, { recursive: true })
  const startedAt = new Date().toISOString()
  const before = await resourceSnapshot()
  let chrome
  let result
  let startupError
  let chromeInfo
  let chromeStartupAt
  let navigationStartedAt
  let navigationFinishedAt
  let stderr = ''
  const cleanupDiagnostics = []
  const profileDir = path.join(attemptDir, 'chrome-profile')
  const chromeLog = path.join(attemptDir, 'chrome.log')
  const execution = await runOwnedBrowserAttempt({
    launch: () => chromeLauncher.launch({
      chromeFlags: ['--headless=new', '--no-sandbox', '--disable-background-networking', '--enable-logging=stderr', '--v=0', `--log-file=${chromeLog}`, `--user-data-dir=${profileDir}`],
      logLevel: 'error',
    }),
    run: async (ownedChrome) => {
      chromeStartupAt = new Date().toISOString()
      chromeInfo = await safeChromeVersion(ownedChrome)
      let ready = false
      for (let retry = 0; retry < 20; retry += 1) {
        try { const response = await fetch(`http://127.0.0.1:${ownedChrome.port}/json/version`, { signal: AbortSignal.timeout(500) }); ready = response.ok; if (ready) break } catch { /* Retry the bounded DevTools readiness check. */ }
        await delay(250)
      }
      if (!ready) throw new Error('Chrome DevTools endpoint did not become ready within 5 seconds')
      navigationStartedAt = new Date().toISOString()
      try { return await lighthouse(url, { port: ownedChrome.port, output: ['json', 'html'], logLevel: 'error', disableDeviceEmulation: false }, config) }
      finally { navigationFinishedAt = new Date().toISOString() }
    },
    close: (ownedChrome) => closeOwnedBrowser({ chrome: ownedChrome, profileDir }),
  })
  chrome = execution.browser
  result = execution.result
  if (execution.executionError) {
    startupError = { name: execution.executionError?.name ?? 'Error', message: execution.executionError instanceof Error ? execution.executionError.message : String(execution.executionError), code: execution.executionError?.code }
    navigationFinishedAt ??= new Date().toISOString()
  }
  const cleanupFailure = execution.cleanup?.cleanupFailure ?? null
  cleanupDiagnostics.push(...(execution.cleanup?.cleanupDiagnostics ?? []))
  try { stderr = chrome?.process?.stderr ? await new Promise((resolve) => { let data = ''; chrome.process.stderr.on('data', (chunk) => { data += chunk.toString() }); setTimeout(() => resolve(data), 50) }) : '' } catch { /* Chrome log file remains the primary diagnostic source. */ }
  const after = await resourceSnapshot()
  if (stderr) await writeFile(chromeLog, stderr, 'utf8')
  let chromeLogCaptured = Boolean(stderr)
  if (!chromeLogCaptured) {
    try { chromeLogCaptured = (await readFile(chromeLog)).length > 0 }
    catch { /* Chrome may not write a log when it reports no browser diagnostics. */ }
  }
  let lhr = result?.lhr
  if (lhr) await writeFile(path.join(attemptDir, 'lighthouse.json'), JSON.stringify(lhr), 'utf8')
  const artifacts = result?.artifacts
  if (artifacts) {
    const artifactManifest = []
    for (const key of ['Trace', 'DevtoolsLog', 'NetworkRecords', 'CSSUsage', 'ConsoleMessages', 'InspectorIssues', 'PageLoadError']) {
      const value = artifacts[key]
      if (value === undefined) continue
      const safeName = key.replace(/[^a-z0-9-]/gi, '-')
      await writeFile(path.join(attemptDir, `${safeName}.json`), JSON.stringify(key === 'Trace' ? sanitizeTrace(value) : value), 'utf8')
      artifactManifest.push(`${safeName}.json`)
    }
    await writeJson(path.join(attemptDir, 'artifact-manifest.json'), { keys: Object.keys(artifacts), preserved: artifactManifest })
  }
  if (result?.report) {
    const reports = Array.isArray(result.report) ? result.report : [result.report]
    if (reports[0]) await writeFile(path.join(attemptDir, 'report.html'), reports[1] ?? '', 'utf8')
  }
  const runtimeError = lhr?.runtimeError
  const invalid = Boolean(startupError || !isValidMeasurement({ lhr, cleanupFailure }) || runtimeError?.code === 'NO_NAVSTART')
  const checks = lhr && !runtimeError ? checkThresholds(lhr) : { failures: [startupError?.message ?? `Lighthouse runtime error ${runtimeError?.code ?? 'NO_REPORT'}: ${runtimeError?.message ?? 'no LHR produced'}`], blocked: [] }
  const diagnostics = {
    invocationId, attemptId, url, route, factor, validIndex, attemptIndex,
    startedAt, chromeStartupAt: chromeStartupAt ?? null,
    navigationStartedAt, navigationFinishedAt, finishedAt: new Date().toISOString(),
    browserPid: chrome?.pid ?? null, devtoolsPort: chrome?.port ?? null, chrome: chromeInfo,
    versions, candidate, config, startupError, cleanupFailure, cleanupDiagnostics,
    processExited: execution.cleanup?.processExited ?? null, profileRemoved: execution.cleanup?.profileRemoved ?? null,
    runtimeError: runtimeError ? { code: runtimeError.code, message: runtimeError.message } : null,
    valid: !invalid, retryable: invalid, failures: checks.failures, blocked: checks.blocked,
    metrics: lhr && !runtimeError ? { performance: metric(lhr, 'performance'), lcpMs: metric(lhr, 'largest-contentful-paint'), cls: metric(lhr, 'cumulative-layout-shift'), tbtMs: lhr.audits['total-blocking-time']?.numericValue, fcpMs: lhr.audits['first-contentful-paint']?.numericValue } : null,
    resourceBefore: before, resourceAfter: after, chromeLogPath: chromeLogCaptured ? 'chrome.log' : null,
    tracePreserved: Boolean(artifacts?.Trace), devtoolsLogPreserved: Boolean(artifacts?.DevtoolsLog),
  }
  diagnostics.lighthouseWarnings = artifacts?.LighthouseRunWarnings ?? []
  await writeJson(path.join(attemptDir, 'diagnostics.json'), diagnostics)
  return diagnostics
}

async function run() {
  const lighthouseResolved = await resolveCached('lighthouse', 'lighthouse/core/index.js')
  if (!lighthouseResolved) throw new Error('Lighthouse could not be resolved from node_modules or the configured npm cache')
  const launcherResolved = await resolveCached('chrome-launcher', 'chrome-launcher/dist/index.js')
  if (!launcherResolved) throw new Error('chrome-launcher could not be resolved')
  await ensureReachable(baseArg)
  await mkdir(outDir, { recursive: true })
  const candidate = await fingerprint()
  const versions = { node: process.version, lighthouse: lighthouseResolved.module.version ?? lighthouseResolved.module.default?.version ?? 'version embedded in package', lighthouseSource: lighthouseResolved.source, chromeLauncherSource: launcherResolved.source }
  try {
    versions.lighthouse = JSON.parse(await readFile(path.join(path.dirname(lighthouseResolved.source), '..', 'package.json'), 'utf8')).version
  } catch { /* The exact version is retained by the Lighthouse result. */ }
  const configCapture = { extends: 'lighthouse:default', throttlingMethod: 'simulate', runCount, maxRetries, formFactors, routes, thresholds: THRESHOLDS }
  await writeJson(path.join(outDir, 'run-metadata.json'), { invocationId, createdAt: new Date().toISOString(), base: baseArg, config: configCapture, versions, candidate, hostname: os.hostname(), platform: process.platform, arch: process.arch })
  const summary = []; const failures = []; const blocked = []
  for (const route of routes) for (const factor of formFactors) {
    const url = new URL(route, baseArg).toString()
    const config = { extends: 'lighthouse:default', settings: { formFactor: factor, screenEmulation: factor === 'mobile' ? { mobile: true, width: 390, height: 844, deviceScaleFactor: 3, disabled: false } : { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }, throttlingMethod: 'simulate', ...(factor === 'desktop' ? { throttling: DESKTOP_THROTTLING } : {}), onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'], saveAssets: true } }
    let valid = 0; let attempt = 0
    while (valid < runCount && attempt < runCount + maxRetries) {
      attempt += 1
      const diagnostics = await runAttempt({ lighthouse: lighthouseResolved.module, chromeLauncher: launcherResolved.module, url, route, factor, validIndex: valid + 1, attemptIndex: attempt, config, versions, candidate })
      summary.push(diagnostics)
      if (diagnostics.valid) {
        valid += 1
        failures.push(...diagnostics.failures.map((item) => `${url} ${factor} valid run ${valid}: ${item}`))
        blocked.push(...diagnostics.blocked.map((item) => `${url} ${factor}: ${item}`))
      } else if (attempt < runCount + maxRetries) {
        console.warn(`${diagnostics.attemptId}: invalid infrastructure attempt; retained for review; ${runCount + maxRetries - attempt} total attempt(s) remain in this route batch`)
      }
      await delay(750)
    }
    if (valid < runCount) failures.push(`${url} ${factor}: only ${valid}/${runCount} valid runs after ${attempt} attempts`)
  }
  const statistics = []
  for (const route of routes) for (const factor of formFactors) {
    const rows = summary.filter((row) => row.route === route && row.factor === factor && row.valid)
    const median = (values) => { const ordered = values.filter(Number.isFinite).sort((a, b) => a - b); if (!ordered.length) return null; const middle = Math.floor(ordered.length / 2); return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2 }
    const variability = (values) => { const finite = values.filter(Number.isFinite); return finite.length < 2 ? null : Math.max(...finite) - Math.min(...finite) }
    statistics.push({ url: new URL(route, baseArg).toString(), factor, validRuns: rows.length, attemptedRuns: summary.filter((row) => row.route === route && row.factor === factor).length, median: Object.fromEntries(['performance', 'lcpMs', 'cls', 'tbtMs', 'fcpMs'].map((key) => [key, median(rows.map((row) => row.metrics?.[key] ?? null))])), range: Object.fromEntries(['performance', 'lcpMs', 'cls', 'tbtMs', 'fcpMs'].map((key) => [key, variability(rows.map((row) => row.metrics?.[key] ?? null))])) })
  }
  await writeJson(path.join(outDir, 'summary.json'), { invocationId, base: baseArg, routes, runCount, maxRetries, thresholds: THRESHOLDS, summary, statistics, failures, blocked, candidate, versions })
  console.log(`Lighthouse artifacts: ${outDir}`)
  if (blocked.length) { console.error('BLOCKED checks:'); for (const item of blocked) console.error(`- ${item}`) }
  if (failures.length) { console.error('Lighthouse gates failed:'); for (const item of failures) console.error(`- ${item}`); process.exitCode = 1 }
  else if (blocked.length) process.exitCode = 2
}

await run().catch((error) => { console.error(error); process.exitCode = 2 })
