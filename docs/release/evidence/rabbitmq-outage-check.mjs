import { chromium, expect } from '../../../apps/web/node_modules/@playwright/test/index.mjs'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { sourceFingerprint } from '../../../apps/web/scripts/evidence-source-fingerprint.mjs'
import { writeUniqueRecoveryEvidence } from './write-unique-recovery-evidence.mjs'

const base = 'http://127.0.0.1:15180'
const postgresContainer = 'cloudresilience-release-20261230-postgres-1'
const rabbitContainer = 'cloudresilience-release-20261230-rabbitmq-1'
const db = 'cloudresilience_release_20261230'
const dbUser = 'cloudresilience'
const configuredEmail = process.env.E2E_RABBIT_EMAIL
const configuredPassword = process.env.E2E_RABBIT_PASSWORD
if (Boolean(configuredEmail) !== Boolean(configuredPassword)) throw new Error('Provide both E2E_RABBIT_EMAIL and E2E_RABBIT_PASSWORD, or leave both unset for one-shot isolated provisioning.')

function docker(args, label) {
  const result = spawnSync('docker', args, { cwd: process.cwd(), encoding: 'utf8', timeout: 20_000, windowsHide: true })
  if (result.error || result.status !== 0) throw new Error(`${label} failed with exit ${result.status ?? 'unavailable'}`)
  return result.stdout.trim()
}

function query(sql) {
  return docker(['exec', postgresContainer, 'psql', '-U', dbUser, '-d', db, '-Atc', sql], 'Reading isolated order/outbox state')
}

function customerOrderCount(email) {
  // Email is either owner-provided or generated from a UUID. Quote escaping
  // keeps the SQL read-only lookup safe without exposing credentials.
  const normalized = email.toLowerCase().replaceAll("'", "''")
  return Number(query(`SELECT count(*) FROM customer_orders o JOIN users u ON u.id=o.customer_id WHERE u.email='${normalized}';`))
}

function inspectJson(args, label) {
  const raw = docker(args, label)
  try { return JSON.parse(raw) } catch { throw new Error(`${label} returned invalid JSON`) }
}

function verifyIsolatedRuntime() {
  const expectedProject = 'cloudresilience-release-20261230'
  const containers = {
    rabbitmq: rabbitContainer,
    api: `${expectedProject}-api-1`,
    postgres: postgresContainer,
  }

  for (const [service, container] of Object.entries(containers)) {
    const labels = inspectJson(['inspect', '--format', '{{json .Config.Labels}}', container], `Inspecting isolated ${service} identity`)
    if (labels['com.docker.compose.project'] !== expectedProject || labels['com.docker.compose.service'] !== service) {
      throw new Error(`Recovery target identity mismatch for isolated ${service}; no service was stopped.`)
    }
    const health = docker(['inspect', '--format', '{{if .State.Health}}{{.State.Health.Status}}{{else}}missing{{end}}', container], `Checking isolated ${service} health`)
    if (health !== 'healthy') throw new Error(`Isolated ${service} must be healthy before the drill; observed ${health}.`)
  }

  // Inspect the API datasource in memory only; never print its environment.
  const apiEnv = inspectJson(['inspect', '--format', '{{json .Config.Env}}', containers.api], 'Inspecting isolated API datasource')
  const datasource = apiEnv.find((value) => value.startsWith('SPRING_DATASOURCE_URL='))?.slice('SPRING_DATASOURCE_URL='.length) ?? ''
  if (!new RegExp(`^jdbc:postgresql:\/\/postgres:5432\/${db}(?:\\?|$)`).test(datasource)) {
    throw new Error('API datasource does not target the approved isolated recovery database; no service was stopped.')
  }

  return {
    project: expectedProject,
    database: db,
    services: Object.fromEntries(Object.entries(containers).map(([service, container]) => [service, { container, projectLabelVerified: true, serviceLabelVerified: true, health: 'healthy' }])),
  }
}

const evidence = { startedAtUtc: new Date().toISOString(), environment: 'isolated synthetic CloudResilience release Compose project', candidateFingerprint: sourceFingerprint(process.cwd()), brokerContainer: rabbitContainer }
// Verify project/service labels, healthy state, and the API database target
// before signing in, creating an order, or stopping RabbitMQ.
evidence.preflight = verifyIsolatedRuntime()
const browser = await chromium.launch({ headless: true })
let stopAttempted = false
let email
try {
  const page = await browser.newPage()
  const provisioned = !configuredEmail
  email = configuredEmail ?? `rabbit-drill-${randomUUID()}@example.test`
  const password = configuredPassword ?? `Cr-${randomUUID()}-aA9!`
  if (provisioned) {
    await page.goto(`${base}/register`)
    await page.getByLabel('First name').fill('RabbitMQ')
    await page.getByLabel('Last name').fill('Recovery')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('status')).toHaveText('Account created. Sign in to continue.')
  }
  await page.goto(`${base}/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByTestId('account-page')).toBeVisible()
  if (provisioned) {
    await page.goto(`${base}/account/addresses`)
    await page.getByRole('button', { name: 'Add address' }).click()
    await page.getByLabel('Address label').fill('Home')
    await page.getByLabel('Recipient name').fill('RabbitMQ Recovery')
    await page.getByLabel('Street address').fill('17 Synthetic Lane')
    await page.getByLabel('City').fill('Hyderabad')
    await page.getByLabel('Postal code').fill('500001')
    await page.getByLabel('Two-letter country code').fill('IN')
    await page.getByLabel('Make this my default address').check()
    await page.getByRole('button', { name: 'Save address' }).click()
    await expect(page.getByRole('status')).toHaveText('Address saved.')
    await page.goto(`${base}/catalog?availableOnly=true`)
    await expect(page.getByTestId('catalog-results')).toBeVisible()
    const addButton = page.locator('[data-testid="product-card"] button.button-secondary:not([disabled])').first()
    await expect(addButton, 'The isolated catalog must contain an active, stocked product for the one-shot order').toBeEnabled()
    await addButton.click()
    await expect(page.getByRole('status')).toContainText('Added to cart.')
  }
  await page.goto(`${base}/cart`)
  await expect(page.getByRole('heading', { name: /^Cart/ })).toBeVisible()
  const cartItem = page.getByRole('spinbutton', { name: /Quantity for/ }).first()
  await expect(cartItem, 'The isolated synthetic customer must have a known cart item before the broker drill').toBeVisible()
  evidence.cartBefore = await cartItem.getAttribute('value')
  evidence.syntheticCustomer = provisioned
  evidence.ordersBefore = customerOrderCount(email)
  if (evidence.ordersBefore !== 0) throw new Error('The selected synthetic customer already has persisted orders; refusing to create an outage order.')

  await page.getByRole('link', { name: 'Continue to checkout' }).click()
  await expect(page.getByRole('heading', { name: 'Review and place order' })).toBeVisible()
  await page.getByLabel('Use a saved address').selectOption({ label: 'Home (Default)' })
  await page.getByRole('radio', { name: /Standard delivery \(demo\)/ }).check()
  evidence.brokerStopRequestedAtUtc = new Date().toISOString()
  stopAttempted = true
  docker(['stop', rabbitContainer], 'Stopping only the isolated RabbitMQ container')
  evidence.brokerStoppedAtUtc = new Date().toISOString()

  // This is the only order-submit action. If its response is ambiguous, stop
  // and reconcile the persisted row; never click again or auto-retry.
  try {
    await page.getByRole('button', { name: /Place order/ }).click({ timeout: 15_000 })
    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/i)
  } catch (error) {
    evidence.ordersAfterAmbiguousSubmit = customerOrderCount(email)
    evidence.ambiguousSubmitRequiresManualReconciliation = true
    throw new Error(`Order submission did not reach a confirmed page; persisted customer order count is ${evidence.ordersAfterAmbiguousSubmit}. The script will not retry the submit. ${error instanceof Error ? error.message : 'Browser operation failed.'}`)
  }
  await expect(page.getByRole('heading', { name: 'Order details' })).toBeVisible()
  evidence.orderId = new URL(page.url()).pathname.split('/').at(-1)
  const orderRow = query(`SELECT order_number||'|'||id FROM customer_orders WHERE id='${evidence.orderId}';`)
  if (!orderRow) throw new Error('The checkout confirmation had no matching persisted order.')
  evidence.orderNumber = orderRow.split('|')[0]
  const pendingState = query(`SELECT count(*)||'|'||coalesce(string_agg(status,',' ORDER BY occurred_at),'') FROM outbox_events WHERE aggregate_id='${evidence.orderId}';`)
  const [outboxCount, pendingStatuses] = pendingState.split('|')
  evidence.outboxRowsBeforeRestart = Number(outboxCount)
  evidence.outboxStatusesBeforeRestart = pendingStatuses
  if (evidence.outboxRowsBeforeRestart < 1) throw new Error('The synthetic order committed without its durable outbox event.')
  evidence.databaseOrderPersistedWhileBrokerDown = true
} catch (error) {
  await browser.close()
  throw error
} finally {
  if (stopAttempted) {
    evidence.brokerRestartRequestedAtUtc = new Date().toISOString()
    try {
      docker(['start', rabbitContainer], 'Restarting only the isolated RabbitMQ container')
    } catch (error) {
      await browser.close()
      throw error
    }
    evidence.brokerStartCommandCompletedAtUtc = new Date().toISOString()
  }
}

try {
  const healthDeadline = Date.now() + 120_000
  while (Date.now() < healthDeadline) {
    evidence.brokerHealth = docker(['inspect', '--format', '{{.State.Health.Status}}', rabbitContainer], 'Checking isolated RabbitMQ health')
    if (evidence.brokerHealth === 'healthy') { evidence.brokerHealthyAtUtc = new Date().toISOString(); break }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }

  const drainDeadline = Date.now() + 120_000
  while (Date.now() < drainDeadline) {
    const state = query(`SELECT o.status||'|'||(SELECT count(*) FROM processed_events p WHERE p.event_id=o.id)||'|'||(SELECT count(*) FROM outbox_events x WHERE x.aggregate_id=o.aggregate_id) FROM outbox_events o WHERE o.aggregate_id='${evidence.orderId}' ORDER BY o.occurred_at DESC LIMIT 1;`)
    const [status, processedCount, eventCount] = state.split('|')
    evidence.outboxStatus = status
    evidence.processedConsumerCount = Number(processedCount)
    evidence.outboxRowsAfterRestart = Number(eventCount)
    if (status === 'PUBLISHED' && evidence.processedConsumerCount >= 2) { evidence.outboxDrainedAtUtc = new Date().toISOString(); break }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }

  evidence.ordersAfter = customerOrderCount(email)
  evidence.orderCountDelta = evidence.ordersAfter - evidence.ordersBefore
  evidence.rabbitBusinessRecoveryMs = evidence.outboxDrainedAtUtc ? Date.parse(evidence.outboxDrainedAtUtc) - Date.parse(evidence.brokerRestartRequestedAtUtc) : null
  evidence.noDuplicateBusinessOrder = evidence.orderCountDelta === 1 && evidence.outboxRowsAfterRestart === 1
  evidence.durableOutboxAndConsumerRecovery = evidence.databaseOrderPersistedWhileBrokerDown && evidence.outboxStatus === 'PUBLISHED' && evidence.processedConsumerCount >= 2
  evidence.rpoObservation = evidence.databaseOrderPersistedWhileBrokerDown ? 'The acknowledged synthetic order and its outbox event remained in PostgreSQL while RabbitMQ was unavailable; this is observed drill behavior, not an RPO guarantee.' : 'The required durable order/outbox observation was not established.'
  evidence.finishedAtUtc = new Date().toISOString()
  const evidencePath = await writeUniqueRecoveryEvidence(
    path.join(process.cwd(), 'docs/release/evidence'),
    'rabbitmq',
    evidence,
  )
  console.log(JSON.stringify({ ...evidence, evidencePath }))
  if (evidence.brokerHealth !== 'healthy' || !evidence.durableOutboxAndConsumerRecovery || !evidence.noDuplicateBusinessOrder) process.exitCode = 1
} finally {
  await browser.close()
}
