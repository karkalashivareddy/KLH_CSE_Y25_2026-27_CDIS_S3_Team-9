import { firefox } from '@playwright/test'

let browser
let context
try {
  browser = await firefox.launch({ headless: true, timeout: 15_000 })
  context = await browser.newContext()
  const page = await context.newPage()
  await page.setContent('<!doctype html><title>Firefox startup probe</title><main>ready</main>', { timeout: 10_000 })
  if (await page.title() !== 'Firefox startup probe') throw new Error('Firefox page content did not become ready')
  console.log(JSON.stringify({ result: 'PASS', browser: browser.version(), title: await page.title() }))
} catch (error) {
  console.error(JSON.stringify({ result: 'FAIL', error: error instanceof Error ? error.stack ?? error.message : String(error) }, null, 2))
  process.exitCode = 1
} finally {
  try { await context?.close() } catch (error) { console.error(`context cleanup: ${error instanceof Error ? error.message : String(error)}`) }
  try { await browser?.close() } catch (error) { console.error(`browser cleanup: ${error instanceof Error ? error.message : String(error)}`) }
}
