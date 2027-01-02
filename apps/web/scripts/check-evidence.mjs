import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { sourceFingerprint } from './evidence-source-fingerprint.mjs'

const root = process.env.EVIDENCE_ROOT || path.resolve(process.cwd(), '../..')
const phaseC = path.join(root, 'docs/qa/evidence/phase-c-shell')
const phaseD = path.join(root, 'docs/qa/evidence/phase-d')
const missing = []
const blocked = []
const manifestFile = path.join(root, 'docs/release/evidence-manifest.json')
const lighthouseCurrent = path.join(root, 'docs/release/evidence/lighthouse-current')
let currentFingerprint = null
const requiredChecks = ['lint', 'typecheck', 'test', 'contrast', 'build', 'audit']

if (!existsSync(manifestFile)) {
  missing.push('docs/release/evidence-manifest.json (fresh command evidence)')
} else {
  try {
    const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'))
    const head = process.env.EVIDENCE_HEAD || execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()
    if (manifest.commit !== head) missing.push('manifest source commit differs from HEAD')
    currentFingerprint = process.env.EVIDENCE_FINGERPRINT || sourceFingerprint(root)
    if (manifest.sourceFingerprint !== currentFingerprint) missing.push('manifest source fingerprint differs from current worktree')
    for (const name of requiredChecks) {
      const entry = manifest.entries?.find((item) => item.name === name)
      if (!entry) { missing.push(`${name}: missing manifest entry`); continue }
      if (entry.exitCode !== 0 || !entry.command || !entry.toolVersion) missing.push(`${name}: command metadata incomplete or failed`)
      const file = path.resolve(root, entry.path || '')
      if (!file.startsWith(root + path.sep) || !existsSync(file)) { missing.push(`${name}: log missing or outside repository`); continue }
      const stat = statSync(file)
      if (!stat.isFile() || stat.size === 0) missing.push(`${name}: log empty`)
      const recorded = Date.parse(entry.createdAt)
      if (!Number.isFinite(recorded) || Math.abs(recorded - stat.mtimeMs) > 60_000 || Date.now() - recorded > 24 * 60 * 60 * 1000) missing.push(`${name}: log stale or timestamp invalid`)
      const sha = createHash('sha256').update(readFileSync(file)).digest('hex')
      if (entry.sha256 !== sha) missing.push(`${name}: log hash mismatch`)
    }
  } catch {
    missing.push('evidence manifest invalid')
  }
}

if (existsSync(lighthouseCurrent)) {
  const bindingFile = path.join(lighthouseCurrent, 'candidate-binding.json')
  if (!existsSync(bindingFile)) {
    missing.push('docs/release/evidence/lighthouse-current/candidate-binding.json missing')
  } else {
    try {
      const binding = JSON.parse(readFileSync(bindingFile, 'utf8'))
      const fingerprint = currentFingerprint ?? (process.env.EVIDENCE_FINGERPRINT || sourceFingerprint(root))
      const candidate = binding.candidate
      const validDigest = (value) => typeof value === 'string' && /^sha256:[a-f0-9]{64}$/i.test(value)
      if (!validDigest(candidate?.webImage)) missing.push('Lighthouse candidate binding has invalid web image SHA-256')
      if (!validDigest(candidate?.apiImage)) missing.push('Lighthouse candidate binding has invalid API image SHA-256')
      if (!/^[a-f0-9]{64}$/i.test(candidate?.sourceFingerprint ?? '') || candidate.sourceFingerprint !== fingerprint) {
        missing.push('Lighthouse candidate binding source fingerprint differs from current worktree')
      }
    } catch {
      missing.push('Lighthouse candidate binding invalid')
    }
  }
}

const requiredFiles = [
  ...['lint.log', 'typecheck.log', 'test.log', 'contrast.log', 'build.log', 'audit.log'].map((name) => path.join(phaseC, name)),
  path.join(phaseD, 'README.md'),
]
for (const file of requiredFiles) {
  if (!existsSync(file) || statSync(file).size === 0) missing.push(path.relative(root, file))
}

if (!existsSync(phaseD)) {
  missing.push('docs/qa/evidence/phase-d/')
} else {
  const sweeps = readdirSync(phaseD).filter((name) => /^sweep-.*\.json$/.test(name))
  if (sweeps.length === 0 || !sweeps.some((name) => statSync(path.join(phaseD, name)).size > 0)) missing.push('docs/qa/evidence/phase-d/sweep-*.json')
  if (!existsSync(path.join(phaseD, 'lighthouse/summary.json'))) {
    blocked.push('BLOCKED locally / CI required: docs/qa/evidence/phase-d/lighthouse/summary.json missing')
  }
}

if (missing.length) {
  console.error('EVIDENCE FAIL — required artifacts missing:')
  for (const file of missing) console.error(`  - ${file}`)
  process.exit(1)
} else if (blocked.length) {
  console.error('EVIDENCE BLOCKED — required acceptance evidence is unavailable:')
  for (const item of blocked) console.error(`  - ${item}`)
  process.exit(2)
}
if (!missing.length && !blocked.length) console.log('EVIDENCE OK — current command manifest and historical Phase C/D artifacts verified')
