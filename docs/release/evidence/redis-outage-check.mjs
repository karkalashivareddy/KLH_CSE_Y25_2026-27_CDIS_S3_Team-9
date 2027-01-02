import { chromium, expect } from '../../../apps/web/node_modules/@playwright/test/index.mjs'
import { spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import path from 'node:path'
import { sourceFingerprint } from '../../../apps/web/scripts/evidence-source-fingerprint.mjs'
import { writeUniqueRecoveryEvidence } from './write-unique-recovery-evidence.mjs'

const base = 'http://127.0.0.1:15180'
const redisContainer = 'cloudresilience-release-20261230-redis-1'
const run = (args) => spawnSync('docker', args, { cwd: process.cwd(), encoding: 'utf8', timeout: 20_000, windowsHide: true })
const checkedRun = (args, operation) => {
  const result = run(args)
  if (result.error || result.status !== 0) throw new Error(`${operation} failed with exit ${result.status ?? 'unavailable'}`)
  return result
}

function inspectJson(args, operation) {
  const raw = checkedRun(args, operation).stdout.trim()
  try { return JSON.parse(raw) } catch { throw new Error(`${operation} returned invalid JSON`) }
}

function verifyIsolatedRuntime() {
  const expectedProject = 'cloudresilience-release-20261230'
  const expectedDatabase = 'cloudresilience_release_20261230'
  const containers = {
    redis: `${expectedProject}-redis-1`,
    api: `${expectedProject}-api-1`,
    postgres: `${expectedProject}-postgres-1`,
  }

  for (const [service, container] of Object.entries(containers)) {
    const labels = inspectJson(['inspect', '--format', '{{json .Config.Labels}}', container], `Inspecting isolated ${service} identity`)
    if (labels['com.docker.compose.project'] !== expectedProject || labels['com.docker.compose.service'] !== service) {
      throw new Error(`Recovery target identity mismatch for isolated ${service}; no service was stopped.`)
    }
    const health = checkedRun(['inspect', '--format', '{{if .State.Health}}{{.State.Health.Status}}{{else}}missing{{end}}', container], `Checking isolated ${service} health`).stdout.trim()
    if (health !== 'healthy') throw new Error(`Isolated ${service} must be healthy before the drill; observed ${health}.`)
  }

  // Inspect the API datasource in memory only; never print its environment.
  const apiEnv = inspectJson(['inspect', '--format', '{{json .Config.Env}}', containers.api], 'Inspecting isolated API datasource')
  const datasource = apiEnv.find((value) => value.startsWith('SPRING_DATASOURCE_URL='))?.slice('SPRING_DATASOURCE_URL='.length) ?? ''
  if (!new RegExp(`^jdbc:postgresql:\/\/postgres:5432\/${expectedDatabase}(?:\\?|$)`).test(datasource)) {
    throw new Error('API datasource does not target the approved isolated recovery database; no service was stopped.')
  }

  return {
    project: expectedProject,
    database: expectedDatabase,
    redisContainer: containers.redis,
    services: Object.fromEntries(Object.entries(containers).map(([service, container]) => [service, { container, projectLabelVerified: true, serviceLabelVerified: true, health: 'healthy' }])),
  }
}

const result = { startedAt: new Date().toISOString() }
// Verify all three exact project services and the API's database target before
// opening a browser, registering a synthetic user, or stopping Redis.
result.preflight = verifyIsolatedRuntime()
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  const email = process.env.E2E_REDIS_EMAIL ?? `redis-drill-${Date.now()}-${crypto.randomBytes(3).toString('hex')}@example.test`
  const password = process.env.E2E_REDIS_PASSWORD ?? `${crypto.randomBytes(18).toString('base64url')}Aa1!`
  if (!process.env.E2E_REDIS_EMAIL) {
    await page.goto(`${base}/register`)
    await page.getByLabel('First name').fill('Redis')
    await page.getByLabel('Last name').fill('Recovery')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('status')).toHaveText('Account created. Sign in to continue.')
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  }
  await page.goto(`${base}/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByTestId('account-page')).toBeVisible()
  const auth = () => page.evaluate(async () => {
    try {
      const response = await fetch('/api/v1/auth/me', { signal: AbortSignal.timeout(5000) })
      return { status: response.status }
    } catch {
      return { status: null, requestFailed: true }
    }
  })
  const cart = () => page.evaluate(async () => {
    try {
      const response = await fetch('/api/v1/cart', { signal: AbortSignal.timeout(5000) })
      const body = response.ok ? await response.json() : null
      const items = (body?.items ?? []).map((item) => ({ productId: item.productId, quantity: item.quantity, sku: item.sku }))
        .sort((left, right) => String(left.productId).localeCompare(String(right.productId)))
      return { status: response.status, itemCount: body?.itemCount ?? null, totalQuantity: body?.totalQuantity ?? null, items }
    } catch {
      return { status: null, requestFailed: true, items: [] }
    }
  })
  result.before = await auth()
  result.cartBefore = await cart()
  if (result.before.status !== 200 || result.cartBefore.status !== 200) {
    throw new Error('Could not establish an authenticated session and cart before the Redis drill.')
  }
  if (result.cartBefore.totalQuantity === 0) {
    await page.goto(`${base}/catalog?availableOnly=true`)
    await expect(page.getByTestId('catalog-results')).toBeVisible()
    const addButton = page.locator('[data-testid="product-card"] button.button-secondary:not([disabled])').first()
    await expect(addButton, 'The isolated catalog must contain an active, stocked product for the synthetic cart').toBeEnabled()
    await addButton.click()
    await expect(page.getByRole('status')).toContainText('Added to cart.')
  }
  result.cartBefore = await cart()
  if (result.cartBefore.status !== 200 || result.cartBefore.totalQuantity < 1) {
    throw new Error('Could not establish a non-empty synthetic cart before the Redis drill.')
  }
  result.fixtureCreated = !process.env.E2E_REDIS_EMAIL
  result.outageStartedAt = new Date().toISOString()
  let redisStopAttempted = false
  try {
    redisStopAttempted = true
    checkedRun(['stop', redisContainer], 'Stopping the isolated Redis container')
    result.redisStoppedAt = new Date().toISOString()
    result.during = await auth()
    result.cartDuring = await cart()
    result.authenticatedAccessDeniedOrFailedDuringOutage = result.during.status !== 200
  } finally {
    if (redisStopAttempted) {
      result.redisStartRequestedAt = new Date().toISOString()
      checkedRun(['start', redisContainer], 'Restarting the isolated Redis container')
      result.redisStartCommandCompletedAt = new Date().toISOString()
    }
  }
  const deadline = Date.now() + 120_000
  while (Date.now() < deadline) {
    const health = checkedRun(['inspect', '--format', '{{.State.Health.Status}}', redisContainer], 'Checking isolated Redis health')
    result.redisHealth = health.stdout.trim()
    if (result.redisHealth === 'healthy') { result.redisHealthyAt = new Date().toISOString(); break }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  const businessDeadline = Date.now() + 30_000
  while (Date.now() < businessDeadline) {
    result.after = await auth()
    result.cartAfter = await cart()
    if (result.after.status === 200 && result.cartAfter.status === 200) {
      result.firstSuccessfulBusinessOperationAt = new Date().toISOString()
      break
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  result.redisHealthRecoveryMs = result.redisHealthyAt ? Date.parse(result.redisHealthyAt) - Date.parse(result.redisStartRequestedAt) : null
  result.redisBusinessRecoveryMs = result.firstSuccessfulBusinessOperationAt ? Date.parse(result.firstSuccessfulBusinessOperationAt) - Date.parse(result.redisStartRequestedAt) : null
  result.cartConsistent = JSON.stringify(result.cartBefore.items) === JSON.stringify(result.cartAfter?.items) && result.cartBefore.itemCount === result.cartAfter?.itemCount && result.cartBefore.totalQuantity === result.cartAfter?.totalQuantity
  result.rpoObservation = result.cartConsistent ? 'Known acknowledged synthetic cart items and quantities were unchanged across the interruption.' : 'Synthetic cart state changed or was not recovered; investigate before claiming an RPO result.'
  result.candidateFingerprint = sourceFingerprint(process.cwd())
  result.finishedAt = new Date().toISOString()
  const evidencePath = await writeUniqueRecoveryEvidence(
    path.join(process.cwd(), 'docs/release/evidence'),
    'redis',
    result,
  )
  console.log(JSON.stringify({ ...result, evidencePath }))
  if (result.before.status !== 200 || !result.authenticatedAccessDeniedOrFailedDuringOutage || result.after.status !== 200 || result.redisHealth !== 'healthy' || !result.cartConsistent) process.exitCode = 1
} catch (error) {
  console.error('Redis recovery test failed:', error instanceof Error ? error.message : String(error))
  process.exitCode = 1
} finally {
  await browser.close()
}
