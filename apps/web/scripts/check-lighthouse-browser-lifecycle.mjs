import { mkdtemp } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { closeOwnedBrowser } from './lighthouse-browser-lifecycle.mjs'

const launcherPath = path.join(process.env.LOCALAPPDATA ?? '', 'npm-cache/_npx/0f94ee7615faf582/node_modules/chrome-launcher/dist/index.js')
const launcherModule = await import(pathToFileURL(launcherPath).href)
const chromeLauncher = launcherModule.default ?? launcherModule

for (let attempt = 1; attempt <= 3; attempt += 1) {
  const profileDir = await mkdtemp(path.join(os.tmpdir(), `cloudresilience-lh-profile-${process.pid}-${attempt}-`))
  let chrome
  try {
    chrome = await chromeLauncher.launch({
      chromeFlags: ['--headless=new', '--no-sandbox', '--disable-background-networking', `--user-data-dir=${profileDir}`],
      logLevel: 'error',
    })
    const response = await fetch(`http://127.0.0.1:${chrome.port}/json/version`, { signal: AbortSignal.timeout(3000) })
    if (!response.ok) throw new Error(`DevTools readiness returned ${response.status}`)
    const result = await closeOwnedBrowser({ chrome, profileDir })
    if (!result.processExited || !result.profileRemoved) throw new Error(result.cleanupFailure ?? 'Chrome lifecycle cleanup did not verify')
    console.log(`attempt ${attempt}/3: pid=${chrome.pid}, port=${chrome.port}, process exited, profile removed`)
  } catch (error) {
    if (chrome) await closeOwnedBrowser({ chrome, profileDir })
    throw error
  }
}
