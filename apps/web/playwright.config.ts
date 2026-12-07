import { defineConfig, devices, type Project } from '@playwright/test'

const port = Number(process.env.E2E_WEB_PORT ?? 5174)
const baseURL = `http://127.0.0.1:${port}`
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
    reuseExistingServer: !isCI && !productionPreview,
    timeout: 60_000,
    env: productionPreview ? {
      PREVIEW_HOST: '127.0.0.1',
      PREVIEW_PORT: String(port),
      PREVIEW_API_TARGET: process.env.E2E_API_TARGET ?? 'http://127.0.0.1:8080',
    } : undefined,
  },
})
