import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'rabbitmq-outage-check.mjs')

test('RabbitMQ drill provisions one isolated customer and refuses duplicate order submission', async () => {
  const source = await readFile(scriptPath, 'utf8')

  assert.match(source, /if \(Boolean\(configuredEmail\) !== Boolean\(configuredPassword\)\)/)
  assert.match(source, /const provisioned = !configuredEmail/)
  assert.match(source, /randomUUID\(\).*@example\.test/s)
  assert.match(source, /verifyIsolatedRuntime\(\)[\s\S]*?chromium\.launch/)
  assert.match(source, /getByRole\('button', \{ name: 'Create account' \}\)\.click\(\)/)
  assert.match(source, /getByLabel\('Make this my default address'\)\.check\(\)/)
  assert.match(source, /getByRole\('button', \{ name: \/Place order\/ \}\)\.click\(\{ timeout: 15_000 \}\)/)
  assert.match(source, /ordersBefore = customerOrderCount\(email\)[\s\S]*?ordersBefore !== 0/)
  assert.match(source, /will not retry the submit/)
  assert.doesNotMatch(source, /console\.log\([^\n]*(?:email|password)/i)
  assert.doesNotMatch(source, /writeFile\([^\n]*(?:password|email)/i)
  assert.match(source, /writeUniqueRecoveryEvidence\([\s\S]*?'rabbitmq'/)
  assert.doesNotMatch(source, /rabbitmq-recovery-2027-01-01\.json/)
  assert.match(source, /let email\s+try \{[\s\S]*?email = configuredEmail \?\? /)
  assert.match(source, /evidence\.ordersAfter = customerOrderCount\(email\)/)
})
