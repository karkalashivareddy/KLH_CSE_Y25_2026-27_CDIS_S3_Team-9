import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const checker = fileURLToPath(new URL('./check-evidence.mjs', import.meta.url))

function fixture(fingerprint = 'c'.repeat(64)) {
  const root = mkdtempSync(join(tmpdir(), 'cr-evidence-'))
  const phaseC = join(root, 'docs/qa/evidence/phase-c-shell')
  const phaseD = join(root, 'docs/qa/evidence/phase-d')
  const lighthouse = join(phaseD, 'lighthouse')
  const release = join(root, 'docs/release')
  for (const dir of [phaseC, phaseD, lighthouse, release]) mkdirSync(dir, { recursive: true })
  writeFileSync(join(phaseD, 'README.md'), 'Historical sweep\n')
  writeFileSync(join(phaseD, 'sweep-test.json'), '{}')
  writeFileSync(join(lighthouse, 'summary.json'), '{}')
  const names = ['lint', 'typecheck', 'test', 'contrast', 'build', 'audit']
  for (const name of names) writeFileSync(join(phaseC, `${name}.log`), 'historical output\n')
  const entries = names.map((name) => {
    const path = `docs/release/${name}.log`
    const content = `${name} succeeded\n`
    writeFileSync(join(root, path), content)
    return { name, path, exitCode: 0, command: `npm run ${name}`, toolVersion: 'test', createdAt: new Date().toISOString(), sha256: createHash('sha256').update(content).digest('hex') }
  })
  const manifest = { commit: 'fixture-head', sourceFingerprint: fingerprint, entries }
  const save = () => writeFileSync(join(release, 'evidence-manifest.json'), JSON.stringify(manifest))
  const run = () => spawnSync(process.execPath, [checker], { env: { ...process.env, EVIDENCE_ROOT: root, EVIDENCE_HEAD: 'fixture-head', EVIDENCE_FINGERPRINT: fingerprint }, encoding: 'utf8' })
  save()
  return { root, entries, manifest, save, run }
}

for (const [label, mutate] of [
  ['missing', (f) => rmSync(join(f.root, f.entries[0].path))],
  ['empty', (f) => writeFileSync(join(f.root, f.entries[0].path), '')],
  ['stale', (f) => { f.entries[0].createdAt = '2020-01-01T00:00:00.000Z'; f.save() }],
  ['unsuccessful', (f) => { f.entries[0].exitCode = 1; f.save() }],
]) {
  test(`rejects ${label} release evidence`, () => {
    const f = fixture()
    try { mutate(f); assert.notEqual(f.run().status, 0) } finally { rmSync(f.root, { recursive: true, force: true }) }
  })
}

test('accepts complete fresh evidence', () => {
  const f = fixture()
  try { assert.equal(f.run().status, 0) } finally { rmSync(f.root, { recursive: true, force: true }) }
})

test('reports missing Lighthouse acceptance evidence as blocked, not successful', () => {
  const f = fixture()
  try {
    rmSync(join(f.root, 'docs/qa/evidence/phase-d/lighthouse/summary.json'))
    const result = f.run()
    assert.equal(result.status, 2)
    assert.match(result.stderr, /EVIDENCE BLOCKED/)
    assert.doesNotMatch(result.stdout + result.stderr, /EVIDENCE OK/)
  } finally { rmSync(f.root, { recursive: true, force: true }) }
})

function createCurrentLighthouseDirectory(root, binding) {
  const directory = join(root, 'docs/release/evidence/lighthouse-current')
  mkdirSync(directory, { recursive: true })
  if (binding) writeFileSync(join(directory, 'candidate-binding.json'), JSON.stringify(binding))
}

const validCandidateBinding = {
  candidate: {
    sourceFingerprint: 'c'.repeat(64),
    webImage: `sha256:${'a'.repeat(64)}`,
    apiImage: `sha256:${'b'.repeat(64)}`,
  },
}

test('accepts current Lighthouse evidence with a matching source and image binding', () => {
  const f = fixture()
  try {
    createCurrentLighthouseDirectory(f.root, validCandidateBinding)
    assert.equal(f.run().status, 0)
  } finally { rmSync(f.root, { recursive: true, force: true }) }
})

test('rejects current Lighthouse evidence without a candidate binding', () => {
  const f = fixture()
  try {
    createCurrentLighthouseDirectory(f.root)
    const result = f.run()
    assert.equal(result.status, 1)
    assert.match(result.stderr, /candidate-binding\.json missing/)
    assert.doesNotMatch(result.stdout + result.stderr, /EVIDENCE OK/)
  } finally { rmSync(f.root, { recursive: true, force: true }) }
})

test('rejects a Lighthouse candidate binding with a stale worktree fingerprint', () => {
  const f = fixture()
  try {
    createCurrentLighthouseDirectory(f.root, {
      ...validCandidateBinding,
      candidate: { ...validCandidateBinding.candidate, sourceFingerprint: 'different-tree' },
    })
    const result = f.run()
    assert.equal(result.status, 1)
    assert.match(result.stderr, /source fingerprint differs from current worktree/)
    assert.doesNotMatch(result.stdout + result.stderr, /EVIDENCE OK/)
  } finally { rmSync(f.root, { recursive: true, force: true }) }
})

test('rejects a Lighthouse candidate binding without SHA-256 image identities', () => {
  const f = fixture()
  try {
    createCurrentLighthouseDirectory(f.root, {
      ...validCandidateBinding,
      candidate: { ...validCandidateBinding.candidate, webImage: 'web-image' },
    })
    const result = f.run()
    assert.equal(result.status, 1)
    assert.match(result.stderr, /invalid web image SHA-256/)
    assert.doesNotMatch(result.stdout + result.stderr, /EVIDENCE OK/)
  } finally { rmSync(f.root, { recursive: true, force: true }) }
})

test('accepts the real sanitized Lighthouse binding when its worktree fingerprint matches', () => {
  const repoRoot = join(fileURLToPath(new URL('.', import.meta.url)), '../../..')
  const bindingPath = join(repoRoot, 'docs/release/evidence/lighthouse-current/candidate-binding.json')
  const binding = JSON.parse(readFileSync(bindingPath, 'utf8'))
  const f = fixture(binding.candidate.sourceFingerprint)
  try {
    createCurrentLighthouseDirectory(f.root, binding)
    assert.equal(f.run().status, 0)
  } finally { rmSync(f.root, { recursive: true, force: true }) }
})
