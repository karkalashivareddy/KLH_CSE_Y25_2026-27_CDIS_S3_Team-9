import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const launcherPath = path.join(repo, 'docs/release/Invoke-AuthenticatedAdminReview.ps1')
const capturePath = path.join(repo, 'apps/web/scripts/capture-authenticated-review.mjs')

test('authenticated review keeps credentials in inherited process environment only', async () => {
  const launcher = await readFile(launcherPath, 'utf8')
  const capture = await readFile(capturePath, 'utf8')

  assert.match(launcher, /& node \$checks\[\$name\]/)
  assert.doesNotMatch(launcher, /&\s+node[^\r\n]*(?:E2E_ADMIN_PASSWORD|E2E_CUSTOMER_PASSWORD|plainPassword|customerPlainPassword)/i)
  assert.match(launcher, /\$env:E2E_ADMIN_PASSWORD\s*=\s*\$plainPassword/)
  assert.match(launcher, /\$env:E2E_CUSTOMER_PASSWORD\s*=\s*\$customerPlainPassword/)
  assert.match(launcher, /\$env:E2E_ADMIN_PASSWORD\s*=\s*\$previousPassword/)
  assert.match(launcher, /ZeroFreeBSTR\(\$passwordPointer\)/)
  assert.match(launcher, /ZeroFreeBSTR\(\$customerPasswordPointer\)/)
  assert.match(launcher, /Write-Host\s+"Running authenticated \$name verification against \$BaseUrl"/)
  assert.doesNotMatch(launcher, /Write-(?:Host|Output|Error|Verbose|Debug).*?(?:plainPassword|customerPlainPassword|E2E_.*PASSWORD)/i)

  assert.match(capture, /password:\s*process\.env\.E2E_ADMIN_PASSWORD/)
  assert.match(capture, /password:\s*process\.env\.E2E_CUSTOMER_PASSWORD/)
  assert.doesNotMatch(capture, /process\.argv|console\.(?:log|error|warn)\([^\r\n]*(?:credentials|password)/i)
  assert.match(capture, /process\.stdout\.write\(JSON\.stringify\(\{ captured: captures\.length, failures \}/)
  assert.doesNotMatch(capture, /process\.stdout\.write\([^\r\n]*(?:credentials|password|process\.env)/i)
})
