import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Page, TestInfo } from '@playwright/test'

export interface EvidenceEntry {
  route: string
  theme: 'dark' | 'light'
  viewport: { width: number; height: number }
  project: string
  timestamp: string
  horizontalOverflow: boolean
  overflowElements: string[]
  bodyOverflowX: string
  consoleErrors: string[]
  consoleWarnings: string[]
  pageErrors: string[]
  requestFailures: string[]
  cspViolations: string[]
  axeViolations: Array<{ id: string; impact?: string | null; help: string; nodes?: string[] }>
}

export function evidencePath(testInfo: TestInfo, name: string): string {
  const safe = name.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()
  return path.join(testInfo.project.outputDir, `${safe}.json`)
}

export async function writeEvidence(testInfo: TestInfo, fileName: string, data: unknown): Promise<string> {
  const dir = path.resolve(process.cwd(), '../..', 'docs/qa/evidence/phase-d')
  await mkdir(dir, { recursive: true })
  const fullPath = path.join(dir, fileName)
  await writeFile(fullPath, JSON.stringify(data, null, 2), 'utf8')
  await testInfo.attach(fileName, { path: fullPath, contentType: 'application/json' })
  return fullPath
}

export function installRuntimeGuards(page: Page) {
  const consoleErrors: string[] = []
  const consoleWarnings: string[] = []
  const pageErrors: string[] = []
  const requestFailures: string[] = []
  const cspViolations: string[] = []

  page.on('console', (message) => {
    const type = message.type()
    const text = message.text()
    if (/Content Security Policy|CSP/i.test(text)) cspViolations.push(`[console:${type}] ${text}`)
    if (type === 'error') consoleErrors.push(text)
    if (type === 'warning') consoleWarnings.push(text)
  })
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  page.on('requestfailed', (request) => {
    const failure = request.failure()?.errorText ?? 'unknown'
    requestFailures.push(`${request.method()} ${request.url()} :: ${failure}`)
  })

  return { consoleErrors, consoleWarnings, pageErrors, requestFailures, cspViolations }
}

export function isBenignConsoleMessage(text: string): boolean {
  return /Download the React DevTools|favicon\.ico|React Router Future Flag Warning/i.test(text)
    || /Failed to load resource: the server responded with a status of 401/i.test(text)
    // WebKit's Vite dev-server run reports preloaded local fonts as "unused"
    // even though document.fonts.check() proves all three are loaded and used.
    // Keep the exception narrow to the self-hosted font filenames.
    || /\/fonts\/(inter|space-grotesk|jetbrains-mono)-latin-wght-normal\.woff2 was preloaded using link preload/i.test(text)
}

export function filterBenign(values: string[]): string[] {
  return values.filter((value) => !isBenignConsoleMessage(value))
}