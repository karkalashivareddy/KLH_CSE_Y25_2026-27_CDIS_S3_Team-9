import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export function sourceFingerprint(root) {
  const hash = createHash('sha256')
  const paths = [
    'apps', 'scripts', '.github', 'infrastructure', 'observability',
    'compose.yaml', '.env.example', 'observability.env.example',
    'docs/release/compose.isolated-ipam.yaml', 'docs/release/compose.mailpit.yaml',
    'docs/release/Invoke-IsolatedRelease.ps1', 'docs/release/Invoke-IsolatedRuntimeVerification.ps1',
  ]
  // Fingerprint current source contents instead of a diff from HEAD. That keeps
  // candidate identity stable when the reviewed tree is committed or pushed.
  const list = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', ...paths], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  const files = [...new Set(list.split(/\r?\n/).filter(Boolean))].sort()
  for (const name of files) {
    hash.update(name)
    hash.update('\0')
    hash.update(readFileSync(path.join(root, name)))
    hash.update('\0')
  }
  return hash.digest('hex')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(sourceFingerprint(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')))
}
