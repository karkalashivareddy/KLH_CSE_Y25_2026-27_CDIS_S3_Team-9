import { defineConfig, devices, type Project } from '@playwright/test'

const port = Number(process.env.E2E_WEB_PORT ?? 5174)
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${port}`
const isCI = Boolean(process.env.CI)
const productionPreview = process.env.E2E_PRODUCTION_PREVIEW === '1'
const browserFilter = (process.env.E2E_BROWSERS ?? 'chromium,firefox,webkit')
  .split(',')
  .map((value) => value.trim().toLowerCase())
  .filter(Boolean)
const shouldRunProject = (name: string) => browserFilter.includes(name)

const commonUse = {
  baseURL,
  trace: 'retain-on-failure' as const,
  screenshot: 'only-on-failure' as const,
  video: 'retain-on-failure' as const,
  launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
    : undefined,
}

const projects: Project[] = [
  shouldRunProject('chromium') && {
    name: 'chromium-desktop',
    use: { ...devices['Desktop Chrome'], ...commonUse },
  },
  shouldRunProject('chromium') && {
    name: 'chromium-mobile',
    use: { ...devices['Pixel 7'], ...commonUse },
  },
  shouldRunProject('firefox') && {
    name: 'firefox-desktop',
    use: { ...devices['Desktop Firefox'], ...commonUse, launchOptions: undefined },
  },
  shouldRunProject('firefox') && {
    name: 'firefox-mobile',
    // Playwright's Pixel 7 descriptor is Chromium-only. Firefox does not
    // provide native mobile-device emulation, so exercise its responsive
    // layout at a phone-sized viewport while keeping the real Firefox engine.
    use: {
      ...devices['Desktop Firefox'],
      ...commonUse,
      browserName: 'firefox',
      viewport: { width: 412, height: 839 },
      screen: { width: 412, height: 915 },
      isMobile: false,
      hasTouch: false,
      launchOptions: undefined,
    },
  },
  shouldRunProject('webkit') && {
    name: 'webkit-desktop',
    use: { ...devices['Desktop Safari'], ...commonUse, launchOptions: undefined },
  },
  shouldRunProject('webkit') && {
    name: 'webkit-mobile',
    use: { ...devices['iPhone 14'], ...commonUse, launchOptions: undefined },
  },
].filter((project): project is Project => Boolean(project))

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : undefined,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  outputDir: 'test-results/artifacts',
  use: {
    ...commonUse,
  },
  projects: projects.length > 0 ? projects : [{
    name: 'chromium-desktop',
    use: { ...devices['Desktop Chrome'], ...commonUse },
  }],
  webServer: {
    // The built index contains prerendered home markup. Vite's generic SPA
    // fallback serves that index for every route, which produces React
    // hydration mismatches on non-home routes. Use the repository's integrated
    // preview server, which serves the blank app-shell fallback and proxies the
    // isolated API target used by release-candidate E2E runs.
    command: productionPreview
      ? 'node ./scripts/serve-integrated-preview.mjs'
      : `node ./node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    // Reuse an explicitly started production preview locally. Playwright-managed
    // Node HTTP servers can outlive the worker teardown on Windows after all
    // browser projects have completed; CI still owns its clean service process.
    reuseExistingServer: !isCI,
    timeout: 60_000,
    env: productionPreview ? {
      PREVIEW_HOST: '127.0.0.1',
      PREVIEW_PORT: String(port),
      ...(process.env.E2E_API_TARGET ? { PREVIEW_API_TARGET: process.env.E2E_API_TARGET } : {}),
    } : undefined,
  },
})
