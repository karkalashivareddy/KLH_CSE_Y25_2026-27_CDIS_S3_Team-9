import { expect, test } from '@playwright/test'
import { buildOrder, installMockApi } from './fixtures/mockApp'

const orderId = 'order-aaaaaaaa-0000-4000-8000-000000000001'
const returnRequest = {
  id: 'return-1', orderId, orderNumber: 'CR-2026-0001', currency: 'USD', status: 'REQUESTED', reason: 'Changed my mind',
  resolutionReason: null, requestedAt: '2026-12-01T12:00:00Z',
  items: [{ orderItemId: 'oi-1', sku: 'CR-KIT-001', productName: 'Resilience Starter Kit', quantity: 1, refundAmount: 0 }],
  refundAmount: 0, history: [],
}

test('customer can request a return for a delivered paid order', async ({ page }) => {
  await installMockApi(page, { role: 'customer' })
  const order = buildOrder({ status: 'DELIVERED' })
  const requests: Array<{ key: string | null; body: unknown }> = []
  await page.route(`**/api/v1/orders/${orderId}`, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(order) }))
  await page.route('**/api/v1/account/returns**', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
    requests.push({ key: route.request().headers()['idempotency-key'] ?? null, body: route.request().postDataJSON() })
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(returnRequest) })
  })

  await page.goto(`/orders/${orderId}`)
  await expect(page.getByRole('heading', { name: 'Returns' })).toBeVisible()
  await page.getByLabel('Return quantity for Resilience Starter Kit').fill('1')
  await page.getByLabel('Reason for return').fill('Changed my mind')
  await page.getByRole('button', { name: 'Request return' }).click()
  await expect(page.getByRole('status')).toContainText('Your return request was sent')
  expect(requests).toHaveLength(1)
  expect(requests[0].key).toBeTruthy()
  expect(requests[0].body).toEqual({ reason: 'Changed my mind', items: [{ orderItemId: 'oi-1', quantity: 1 }] })
  await expect(page.getByText('requested', { exact: true })).toBeVisible()
})

test('ambiguous return failure retries the same idempotent request', async ({ page }) => {
  await installMockApi(page, { role: 'customer' })
  const order = buildOrder({ status: 'DELIVERED' })
  const keys: string[] = []
  let posts = 0
  await page.route(`**/api/v1/orders/${orderId}`, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(order) }))
  await page.route('**/api/v1/account/returns**', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
    keys.push(route.request().headers()['idempotency-key'] ?? '')
    posts += 1
    if (posts === 1) return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Temporary service interruption.' }) })
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(returnRequest) })
  })

  await page.goto(`/orders/${orderId}`)
  await page.getByLabel('Return quantity for Resilience Starter Kit').fill('1')
  await page.getByLabel('Reason for return').fill('Changed my mind')
  await page.getByRole('button', { name: 'Request return' }).click()
  await expect(page.getByRole('alert')).toContainText('Retry this same request')
  await expect(page.getByLabel('Reason for return')).toBeDisabled()
  await page.getByRole('button', { name: 'Retry return request' }).click()
  await expect(page.getByRole('status')).toContainText('Your return request was sent')
  expect(keys).toHaveLength(2)
  expect(keys[0]).toBeTruthy()
  expect(keys[1]).toBe(keys[0])
})

test('administrator records return review transitions through the API', async ({ page }) => {
  await installMockApi(page, { role: 'admin' })
  const transitions: Array<{ status: string; reason?: string }> = []
  await page.route('**/api/v1/admin/returns**', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([returnRequest]) })
    const body = route.request().postDataJSON() as { status: string; reason?: string }
    transitions.push(body)
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...returnRequest, status: body.status }) })
  })

  await page.goto('/admin/returns')
  await expect(page.getByRole('heading', { name: 'Returns & refunds' })).toBeVisible()
  await expect(page.getByText('Changed my mind')).toBeVisible()
  await page.getByRole('button', { name: 'Mark approved' }).click()
  await expect(page.getByRole('region', { name: 'Return requests' }).locator('.order-status')).toHaveText('approved')
  expect(transitions).toEqual([{ status: 'APPROVED' }])
})
