import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { writeUniqueRecoveryEvidence } from './write-unique-recovery-evidence.mjs'

const evidenceDirectory = path.dirname(fileURLToPath(import.meta.url))

test('recovery evidence uses unique timestamped files and preserves prior evidence', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'cloudresilience-evidence-'))
  const timestamp = new Date('2027-01-02T10:11:12.345Z')
  try {
    const historicalPath = path.join(directory, 'redis-recovery-2027-01-01.json')
    const { writeFile } = await import('node:fs/promises')
    await writeFile(historicalPath, 'historical evidence\n', 'utf8')

    const first = await writeUniqueRecoveryEvidence(directory, 'redis', { run: 1 }, timestamp)
    const second = await writeUniqueRecoveryEvidence(directory, 'redis', { run: 2 }, timestamp)

    assert.equal(path.basename(first), 'redis-recovery-20270102T101112Z.json')
    assert.equal(path.basename(second), 'redis-recovery-20270102T101112Z-1.json')
    assert.equal(await readFile(historicalPath, 'utf8'), 'historical evidence\n')
    assert.deepEqual(JSON.parse(await readFile(first, 'utf8')), { run: 1 })
    assert.deepEqual(JSON.parse(await readFile(second, 'utf8')), { run: 2 })
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

test('Redis and RabbitMQ drill scripts use the unique evidence writer', async () => {
  const redis = await readFile(path.join(evidenceDirectory, 'redis-outage-check.mjs'), 'utf8')
  const rabbit = await readFile(path.join(evidenceDirectory, 'rabbitmq-outage-check.mjs'), 'utf8')

  assert.match(redis, /writeUniqueRecoveryEvidence\([\s\S]*?'redis'/)
  assert.match(rabbit, /writeUniqueRecoveryEvidence\([\s\S]*?'rabbitmq'/)
  assert.doesNotMatch(redis, /redis-recovery-2027-01-01\.json/)
  assert.doesNotMatch(rabbit, /rabbitmq-recovery-2027-01-01\.json/)
})
