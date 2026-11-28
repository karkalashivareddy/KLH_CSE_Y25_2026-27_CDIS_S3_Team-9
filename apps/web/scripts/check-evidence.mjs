import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'

const root = path.resolve(process.cwd(), '../..')
const phaseC = path.join(root, 'docs/qa/evidence/phase-c-shell')
const phaseD = path.join(root, 'docs/qa/evidence/phase-d')
const missing = []

const requiredFiles = [
  path.join(phaseC, 'lint.log'),
  path.join(phaseC, 'typecheck.log'),
  path.join(phaseC, 'test.log'),
  path.join(phaseC, 'contrast.log'),
  path.join(phaseC, 'build.log'),
  path.join(phaseC, 'audit.log'),
  path.join(phaseD, 'README.md'),
]
for (const file of requiredFiles) if (!existsSync(file)) missing.push(path.relative(root, file))

if (!existsSync(phaseD)) {
  missing.push('docs/qa/evidence/phase-d/')
} else {
  const sweeps = readdirSync(phaseD).filter((name) => /^sweep-.*\.json$/.test(name))
  if (sweeps.length === 0) missing.push('docs/qa/evidence/phase-d/sweep-*.json')
  if (!existsSync(path.join(phaseD, 'lighthouse/summary.json'))) {
    console.log('BLOCKED locally / CI required: docs/qa/evidence/phase-d/lighthouse/summary.json missing')
  }
}

if (missing.length) {
  console.error('EVIDENCE FAIL — required artifacts missing:')
  for (const file of missing) console.error(`  - ${file}`)
  process.exit(1)
}
console.log('EVIDENCE OK — phase C gate logs and phase D sweep evidence present')
