import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { closeOwnedBrowser, isValidMeasurement, runOwnedBrowserAttempt } from './lighthouse-browser-lifecycle.mjs'

function fakeChrome() {
  const process = new EventEmitter()
  process.exitCode = null
  process.signalCode = null
  const exit = (code = 0) => {
    process.exitCode = code
    process.emit('close', code, null)
  }
  const chrome = { pid: 7142, port: 49212, process, kill: () => exit(1) }
  return { chrome, exit }
}

async function tempProfile() {
  return mkdtemp(path.join(os.tmpdir(), 'cloudresilience-chrome-lifecycle-'))
}

test('successful startup and Browser.close await process and remove profile', async () => {
  const profileDir = await tempProfile()
  const { chrome, exit } = fakeChrome()
  const result = await runOwnedBrowserAttempt({
    launch: async () => chrome,
    run: async () => ({ lhr: { runtimeError: undefined } }),
    close: () => closeOwnedBrowser({ chrome, profileDir, requestClose: async () => exit() }),
  })
  assert.equal(result.executionError, null)
  assert.equal(result.cleanup.processExited, true)
  assert.equal(result.cleanup.profileRemoved, true)
  await assert.rejects(stat(profileDir), { code: 'ENOENT' })
})

test('startup failure is retained without claiming a browser was launched', async () => {
  const error = new Error('Chrome startup failed')
  const result = await runOwnedBrowserAttempt({ launch: async () => { throw error }, run: async () => assert.fail('run must not start'), close: assert.fail })
  assert.equal(result.executionError, error)
  assert.equal(result.browser, undefined)
  assert.equal(result.cleanup, null)
})

test('navigation failure still closes the owned browser', async () => {
  const profileDir = await tempProfile()
  const { chrome, exit } = fakeChrome()
  const result = await runOwnedBrowserAttempt({
    launch: async () => chrome,
    run: async () => { throw new Error('navigation failed') },
    close: () => closeOwnedBrowser({ chrome, profileDir, requestClose: async () => exit() }),
  })
  assert.match(result.executionError.message, /navigation failed/)
  assert.equal(result.cleanup.processExited, true)
})

test('Lighthouse failure still closes the owned browser', async () => {
  const profileDir = await tempProfile()
  const { chrome, exit } = fakeChrome()
  const result = await runOwnedBrowserAttempt({
    launch: async () => chrome,
    run: async () => { throw new Error('Lighthouse failed') },
    close: () => closeOwnedBrowser({ chrome, profileDir, requestClose: async () => exit() }),
  })
  assert.match(result.executionError.message, /Lighthouse failed/)
  assert.equal(result.cleanup.processExited, true)
})

test('crashed browser is observed as exited and its profile is removed', async () => {
  const profileDir = await tempProfile()
  const { chrome, exit } = fakeChrome()
  const result = await runOwnedBrowserAttempt({
    launch: async () => chrome,
    run: async () => { exit(1); throw new Error('browser crashed') },
    close: () => closeOwnedBrowser({ chrome, profileDir }),
  })
  assert.match(result.executionError.message, /browser crashed/)
  assert.equal(result.cleanup.processExited, true)
  assert.equal(result.cleanup.profileRemoved, true)
})

test('bounded shutdown timeout uses only the owned launcher process tree', async () => {
  const profileDir = await tempProfile()
  const { chrome, exit } = fakeChrome()
  let forceKills = 0
  const result = await closeOwnedBrowser({
    chrome,
    profileDir,
    shutdownTimeoutMs: 5,
    requestClose: async () => {},
    forceKill: async () => { forceKills += 1; exit(1) },
  })
  assert.equal(forceKills, 1)
  assert.equal(result.processExited, true)
  assert.equal(result.profileRemoved, true)
})

test('shutdown timeout remains invalid when owned Chrome refuses termination', async () => {
  const profileDir = await tempProfile()
  const { chrome } = fakeChrome()
  const result = await closeOwnedBrowser({ chrome, profileDir, shutdownTimeoutMs: 5, requestClose: async () => {}, forceKill: async () => {} })
  assert.equal(result.processExited, false)
  assert.match(result.cleanupFailure, /did not exit/)
  await rm(profileDir, { recursive: true, force: true })
})

test('invalid and cleanup-failed measurements cannot count as valid', () => {
  assert.equal(isValidMeasurement({ lhr: null, cleanupFailure: null }), false)
  assert.equal(isValidMeasurement({ lhr: { runtimeError: { code: 'NO_NAVSTART' } }, cleanupFailure: null }), false)
  assert.equal(isValidMeasurement({ lhr: {}, cleanupFailure: 'timeout' }), false)
  assert.equal(isValidMeasurement({ lhr: {}, cleanupFailure: null }), true)
})

test('multiple consecutive attempts each close and clean their own profile', async () => {
  const outcomes = []
  for (let index = 0; index < 3; index += 1) {
    const profileDir = await tempProfile()
    const { chrome, exit } = fakeChrome()
    outcomes.push(await runOwnedBrowserAttempt({
      launch: async () => chrome,
      run: async () => ({ lhr: {} }),
      close: () => closeOwnedBrowser({ chrome, profileDir, requestClose: async () => exit() }),
    }))
  }
  assert.equal(outcomes.length, 3)
  assert.ok(outcomes.every((outcome) => outcome.cleanup.processExited && outcome.cleanup.profileRemoved))
})
