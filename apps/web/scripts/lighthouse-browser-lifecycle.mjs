import { access, rm } from 'node:fs/promises'

const isExited = (process) => !process || process.exitCode !== null || process.signalCode !== null

export async function waitForProcessClose(process, timeoutMs) {
  if (isExited(process)) return true
  return new Promise((resolve) => {
    let settled = false
    const finish = (exited) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      process.removeListener('close', onClose)
      resolve(exited)
    }
    const onClose = () => finish(true)
    const timer = setTimeout(() => finish(isExited(process)), timeoutMs)
    process.once('close', onClose)
    if (isExited(process)) finish(true)
  })
}

export async function requestBrowserClose(port, timeoutMs = 3000) {
  const response = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(timeoutMs) })
  if (!response.ok) throw new Error(`Chrome DevTools version endpoint returned ${response.status}`)
  const version = await response.json()
  if (!version.webSocketDebuggerUrl || typeof WebSocket !== 'function') throw new Error('Browser-level DevTools WebSocket is unavailable')
  const socket = new WebSocket(version.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(new Error('Timed out connecting to Chrome DevTools')), timeoutMs)
    let sent = false
    const finish = (error) => {
      clearTimeout(timer)
      socket.removeEventListener('open', onOpen)
      socket.removeEventListener('message', onMessage)
      socket.removeEventListener('error', onError)
      socket.removeEventListener('close', onClose)
      try { socket.close() } catch { /* The browser may close the socket as part of Browser.close. */ }
      if (error) reject(error)
      else resolve()
    }
    const onOpen = () => {
      sent = true
      socket.send(JSON.stringify({ id: 98173, method: 'Browser.close' }))
    }
    const onMessage = (event) => {
      try {
        const message = JSON.parse(String(event.data))
        if (message.id === 98173) finish(message.error ? new Error(message.error.message) : undefined)
      } catch (error) { finish(error) }
    }
    const onError = () => finish(new Error('Chrome DevTools WebSocket failed during browser shutdown'))
    const onClose = () => finish(sent ? undefined : new Error('Chrome DevTools closed before Browser.close was sent'))
    socket.addEventListener('open', onOpen, { once: true })
    socket.addEventListener('message', onMessage)
    socket.addEventListener('error', onError, { once: true })
    socket.addEventListener('close', onClose, { once: true })
  })
}

export async function closeOwnedBrowser({ chrome, profileDir, shutdownTimeoutMs = 5000, requestClose = requestBrowserClose, forceKill = () => chrome.kill() }) {
  const cleanupDiagnostics = []
  const process = chrome?.process
  let processExited = isExited(process)
  if (chrome && !processExited) {
    try { await requestClose(chrome.port, Math.min(shutdownTimeoutMs, 3000)) }
    catch (error) { cleanupDiagnostics.push(`Browser.close request: ${error.message}`) }
    processExited = await waitForProcessClose(process, shutdownTimeoutMs)
    if (!processExited) {
      cleanupDiagnostics.push('Graceful shutdown timed out; terminating only the chrome-launcher-owned process tree')
      try { await forceKill(chrome) }
      catch (error) { cleanupDiagnostics.push(`Owned browser termination: ${error.message}`) }
      processExited = await waitForProcessClose(process, shutdownTimeoutMs)
    }
  }

  let profileRemoved = !profileDir
  if (profileDir && processExited) {
    try {
      await rm(profileDir, { recursive: true, force: true, maxRetries: 2, retryDelay: 250 })
      try { await access(profileDir); profileRemoved = false }
      catch (error) { profileRemoved = error.code === 'ENOENT' }
    } catch (error) { cleanupDiagnostics.push(`Temporary profile removal: ${error.message}`) }
  }
  const cleanupFailure = !processExited
    ? `Chrome process ${chrome?.pid ?? 'unknown'} did not exit within the bounded shutdown window`
    : !profileRemoved ? `Temporary Chrome profile was not removed: ${profileDir}` : null
  return { processExited, profileRemoved, cleanupFailure, cleanupDiagnostics }
}

export async function runOwnedBrowserAttempt({ launch, run, close }) {
  let browser
  let result
  let executionError = null
  let cleanup = null
  try {
    browser = await launch()
    result = await run(browser)
  } catch (error) {
    executionError = error
  } finally {
    if (browser) {
      try { cleanup = await close(browser) }
      catch (error) { cleanup = { processExited: false, profileRemoved: false, cleanupFailure: error.message, cleanupDiagnostics: [] } }
    }
  }
  return { browser, result, executionError, cleanup }
}

export function isValidMeasurement({ lhr, cleanupFailure }) {
  return Boolean(lhr && !lhr.runtimeError && !cleanupFailure)
}
