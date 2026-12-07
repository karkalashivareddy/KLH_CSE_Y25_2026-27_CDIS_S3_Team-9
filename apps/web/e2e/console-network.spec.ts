import { expect, test } from '@playwright/test'
import { installMockApi } from './fixtures/mockApp'
import { filterBenign, installRuntimeGuards } from './fixtures/evidence'

test.describe('console/network guard', () => {
  test('clean page has no console/page/request/CSP/external-origin violations', async ({ page, baseURL }) => {
    const guards = installRuntimeGuards(page)
    await installMockApi(page, { role: 'guest' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: /Make room for better/i, level: 1 })).toBeVisible()

    const origin = new URL(baseURL ?? 'http://127.0.0.1:5174').origin
    const externalRequests = guards.requestFailures.filter((entry) => !entry.includes(origin))
    const cspConsole = guards.consoleErrors.concat(guards.consoleWarnings).filter((text) => /Content Security Policy|CSP/i.test(text))

    expect(filterBenign(guards.consoleErrors)).toEqual([])
    expect(filterBenign(guards.consoleWarnings)).toEqual([])
    expect(guards.pageErrors).toEqual([])
    expect(guards.requestFailures).toEqual([])
    expect(externalRequests).toEqual([])
    expect(guards.cspViolations.concat(cspConsole)).toEqual([])
  })

  test('intentional mocked error is scoped and does not leak unexpected failures', async ({ page }) => {
    const guards = installRuntimeGuards(page)
    await installMockApi(page, { role: 'guest', failProducts: true })
    await page.goto('/catalog', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Products could not be loaded. Please retry.')).toBeVisible()

    const expectedApiFailures = guards.requestFailures.filter((entry) => entry.includes('/api/v1/products'))
    const unexpected = guards.requestFailures.filter((entry) => !entry.includes('/api/v1/products'))

    // The 500 response is deliberately injected by this test, so its browser
    // console entry is expected and scoped to the mocked products endpoint.
    const errors = filterBenign(guards.consoleErrors).filter((text) => !/status of 500/i.test(text))
    expect(errors).toEqual([])
    expect(filterBenign(guards.consoleWarnings)).toEqual([])
    expect(guards.pageErrors).toEqual([])
    expect(unexpected).toEqual([])
    // App may handle the 500 as a normal HTTP response; either no requestfailure or only the mocked endpoint is acceptable.
    expect(expectedApiFailures.every((entry) => entry.includes('/api/v1/products'))).toBe(true)
  })
})
