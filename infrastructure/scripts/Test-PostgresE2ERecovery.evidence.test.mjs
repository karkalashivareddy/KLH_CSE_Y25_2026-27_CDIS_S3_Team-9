import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const scriptUrl = new URL('./Test-PostgresE2ERecovery.sh', import.meta.url)
const script = await readFile(scriptUrl, 'utf8')

test('recovery evidence measures restore RTO and a labeled recovery-point age upper bound', () => {
  const backupStart = script.indexOf('backup_started_epoch=')
  const snapshotTimestamp = script.indexOf('source_snapshot_epoch=')
  const dump = script.indexOf('pg_dump --format=custom')
  const catalogValidation = script.indexOf("jq -e '.totalElements > 0")
  const validatedTimestamp = script.indexOf('recovery_validated_epoch=')

  assert.ok(backupStart >= 0 && backupStart < dump, 'RTO clock starts before pg_dump')
  assert.ok(snapshotTimestamp >= 0 && snapshotTimestamp < dump, 'source snapshot timestamp precedes pg_dump')
  assert.ok(catalogValidation >= 0 && catalogValidation < validatedTimestamp, 'validation clock stops after API/catalog smoke')
  assert.match(script, /restoreRto:\{seconds:\$restoreRtoSeconds,method:/)
  assert.match(script, /recoveryPointAgeUpperBound:\{seconds:\$recoveryPointAgeUpperBoundSeconds/)
  assert.match(script, /not exact RPO or a data-loss measurement/)
  assert.match(script, /actualRpo:null/)
})

test('recovery snapshot explicitly captures the installed Flyway version', () => {
  assert.match(script, /'flywayVersion', \(SELECT version FROM flyway_schema_history WHERE success AND version IS NOT NULL/)
})