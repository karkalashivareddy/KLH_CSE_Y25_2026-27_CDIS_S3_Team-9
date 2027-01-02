import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:15181'
const route = process.argv[3] ?? '/catalog'
const browser = await chromium.launch({ headless: true })
let context
try {
  context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  const styleSheets = new Map()
  cdp.on('CSS.styleSheetAdded', ({ header }) => styleSheets.set(header.styleSheetId, header))
  await cdp.send('DOM.enable')
  await cdp.send('CSS.enable')
  await cdp.send('CSS.startRuleUsageTracking')
  await page.goto(new URL(route, baseUrl).toString(), { waitUntil: 'domcontentloaded' })
  await page.locator('h1').first().waitFor({ state: 'visible' })
  await page.evaluate(() => globalThis.document.fonts.ready)
  const { ruleUsage } = await cdp.send('CSS.stopRuleUsageTracking')
  const unused = new Map()
  for (const rule of ruleUsage.filter((item) => !item.used)) {
    const header = styleSheets.get(rule.styleSheetId)
    const usage = unused.get(rule.styleSheetId) ?? { url: header?.sourceURL ?? 'unknown', bytes: 0, selectors: [] }
    usage.bytes += rule.endOffset - rule.startOffset
    usage.selectors.push(rule)
    unused.set(rule.styleSheetId, usage)
  }
  const report = []
  for (const [styleSheetId, usage] of unused) {
    try {
      const { text } = await cdp.send('CSS.getStyleSheetText', { styleSheetId })
      report.push({
        url: usage.url,
        unusedBytes: usage.bytes,
        selectors: usage.selectors.slice(0, 20).map((rule) => text.slice(rule.startOffset, rule.endOffset).split('{')[0].trim()),
      })
    } catch { report.push({ url: usage.url, unusedBytes: usage.bytes, selectors: ['stylesheet text unavailable'] }) }
  }
  report.sort((a, b) => b.unusedBytes - a.unusedBytes)
  console.log(JSON.stringify({ url: new URL(route, baseUrl).toString(), styleSheets: styleSheets.size, rulesTracked: ruleUsage.length, rulesUsed: ruleUsage.filter((item) => item.used).length, rulesUnused: ruleUsage.filter((item) => !item.used).length, totalUnusedBytes: report.reduce((sum, item) => sum + item.unusedBytes, 0), stylesheets: report }))
} finally {
  await context?.close()
  await browser.close()
}
