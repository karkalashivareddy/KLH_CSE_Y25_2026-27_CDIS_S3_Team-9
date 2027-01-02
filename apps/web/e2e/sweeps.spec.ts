import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { installMockApi, setMotion, setTheme, type MockApiOptions } from './fixtures/mockApp'
import { filterBenign, installRuntimeGuards, writeEvidence, type EvidenceEntry } from './fixtures/evidence'

interface SweepRoute {
  name: string
  path: string
  mock: MockApiOptions
  waitFor: RegExp | string
}

const allViewports = [
  { width: 320, height: 700 },
  { width: 360, height: 780 },
  { width: 390, height: 844 },
  { width: 414, height: 896 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
] as const

const defaultViewports = [
  { width: 390, height: 844 },
  { width: 1280, height: 720 },
] as const

const viewports = process.env.E2E_FULL_SWEEP === '1' ? allViewports : defaultViewports
const themes: Array<'dark' | 'light'> = process.env.E2E_FULL_SWEEP === '1' ? ['dark', 'light'] : ['dark']

const routes: SweepRoute[] = [
  { name: 'home', path: '/', mock: { role: 'guest' }, waitFor: /Make room for better/ },
  { name: 'catalog', path: '/catalog', mock: { role: 'guest', catalogPreloadProduct: true }, waitFor: /Explore products/ },
  { name: 'login', path: '/login', mock: { role: 'guest' }, waitFor: /Sign in/ },
  { name: 'cart-customer', path: '/cart', mock: { role: 'customer', cartEmpty: false }, waitFor: /Cart/ },
  { name: 'orders-customer', path: '/orders', mock: { role: 'customer' }, waitFor: /Your orders/ },
]

for (const route of routes) {
  for (const theme of themes) {
    for (const viewport of viewports) {
      test(`sweep ${route.name} ${theme} ${viewport.width}x${viewport.height}`, async ({ page }, testInfo) => {
        await setTheme(page, theme)
        // Stable a11y snapshots: disable theme transitions so axe never samples
        // intermediate colours. Reduced-motion is itself part of the WCAG sweep.
        await setMotion(page, 'off')
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        const guards = installRuntimeGuards(page)
        await installMockApi(page, route.mock)
        await page.goto(route.path, { waitUntil: 'load' })
        await page.evaluate(() => document.fonts.ready)
        await expect(page.getByRole('heading', { name: route.waitFor }).first()).toBeVisible()
        if (process.env.E2E_CAPTURE_SCREENSHOTS === '1') {
          await page.screenshot({ path: testInfo.outputPath('responsive-review.png'), animations: 'disabled' })
        }
        // The computed-style read below synchronously flushes committed styles.
        // Waiting for two animation frames here can stall for tens of seconds in
        // WebKit mobile under load without improving the accessibility snapshot.
        const contentStyle = await page.evaluate(() => {
          const content = document.querySelector('main .page-content') ?? document.body
          const style = getComputedStyle(content)
          return { color: style.color, opacity: style.opacity, visibility: style.visibility }
        })
        expect(contentStyle.color).not.toBe('rgba(0, 0, 0, 0)')
        expect(contentStyle.opacity).toBe('1')
        expect(contentStyle.visibility).toBe('visible')

        const overflow = await page.evaluate(() => {
          const doc = document.documentElement
          const overflowing = [...doc.querySelectorAll('body *')]
            .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 1)
            .slice(0, 8)
            .map((element) => `${element.tagName.toLowerCase()}.${element.className || '(no class)'}`.slice(0, 160))
          return {
            detected: doc.scrollWidth > window.innerWidth + 1,
            elements: overflowing,
            bodyOverflowX: getComputedStyle(document.body).overflowX,
          }
        })

        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22a', 'wcag22aa']).analyze()
        const evidence: EvidenceEntry = {
          route: route.path,
          theme,
          viewport,
          project: testInfo.project.name,
          timestamp: new Date().toISOString(),
          horizontalOverflow: overflow.detected,
          overflowElements: overflow.elements,
          bodyOverflowX: overflow.bodyOverflowX,
          consoleErrors: filterBenign(guards.consoleErrors),
          consoleWarnings: filterBenign(guards.consoleWarnings),
          pageErrors: guards.pageErrors,
          requestFailures: guards.requestFailures.filter((entry) => !/\/api\/v1\//.test(entry) || route.mock.offline === true),
          cspViolations: guards.cspViolations,
          axeViolations: axe.violations.map((violation) => ({
            id: violation.id,
            impact: violation.impact,
            help: violation.help,
            nodes: violation.nodes.map((node) => `${node.target.join(' ')} :: ${node.failureSummary ?? ''}`),
          })),
        }

        const fileName = `sweep-${route.name}-${theme}-${viewport.width}x${viewport.height}-${testInfo.project.name}.json`
        await writeEvidence(testInfo, fileName, evidence)

        expect(evidence.horizontalOverflow, 'horizontal overflow').toBe(false)
        expect(evidence.bodyOverflowX, 'body overflow-x masking').toBe('visible')
        expect(evidence.consoleErrors, 'console errors').toEqual([])
        expect(evidence.consoleWarnings, 'console warnings').toEqual([])
        expect(evidence.pageErrors, 'page errors').toEqual([])
        expect(evidence.requestFailures, 'request failures').toEqual([])
        expect(evidence.cspViolations, 'CSP violations').toEqual([])
        expect(evidence.axeViolations, 'axe violations').toEqual([])
      })
    }
  }
}
