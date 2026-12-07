import { expect, test, type Page } from '@playwright/test'
import { installMockApi, setMotion, setTheme } from './fixtures/mockApp'

const readFocus = async (page: Page) => page.evaluate(() => {
  const el = document.activeElement as HTMLElement | null
  if (!el || el === document.body) return { name: '', visible: false, skip: false }
  const style = window.getComputedStyle(el)
  const outlineWidth = Number.parseFloat(style.outlineWidth || '0')
  const labelledBy = el.getAttribute('aria-labelledby')
  const labelledByText = labelledBy
    ? labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim()
    : ''
  const nativeLabel = (el as HTMLInputElement).labels?.[0]?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  const name = el.getAttribute('aria-label') || labelledByText || nativeLabel || el.textContent?.replace(/\s+/g, ' ').trim() || el.tagName
  return {
    name,
    visible: outlineWidth >= 2 && style.outlineStyle !== 'none',
    skip: el.classList.contains('skip-link'),
  }
})

// Headless engines differ in whether the document has keyboard focus after a
// navigation, so Tab may produce a blank step before the first control. This
// helper proves the skip link is the first *named* control in every engine.
const focusFirstSkipLink = async (page: Page): Promise<boolean> => {
  for (let i = 0; i < 6; i += 1) {
    await page.keyboard.press('Tab')
    const state = await readFocus(page)
    if (state.skip) return true
    if (state.name) return false
  }
  return false
}

test.describe('keyboard and motion', () => {
  test('keyboard traversal has no trap: skip link first, visible focus, key controls reachable', async ({ page }) => {
    await setTheme(page, 'dark')
    // Firefox/WebKit omit links still being animated into view from native tab
    // traversal. Freeze motion so the tab order is stable in every engine.
    await setMotion(page, 'off')
    await installMockApi(page, { role: 'guest' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: /Make room for better/i, level: 1 })).toBeVisible()

    const skip = page.getByRole('link', { name: 'Skip to main content' })
    // WebKit ships with "Tab highlights form controls only" as the default, so
    // anchors are absent from its native Tab cycle. The link is still in DOM
    // order first and remains keyboard-activatable; assert that directly there.
    const linksInTabOrder = page.context().browser()?.browserType().name() !== 'webkit'
    if (linksInTabOrder) expect(await focusFirstSkipLink(page)).toBe(true)
    else await skip.focus()
    await expect(skip).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#main-content')).toBeFocused()

    // Start a fresh cycle. Navigate rather than reload: activating the skip link
    // leaves a #main-content fragment that Firefox/WebKit restore on reload.
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: /Make room for better/i, level: 1 })).toBeVisible()
    if (linksInTabOrder) {
      expect(await focusFirstSkipLink(page)).toBe(true)
      await expect(skip).toBeFocused()
      await page.keyboard.press('Tab')
      const brand = page.getByRole('link', { name: 'CloudResilience shop' })
      await expect(brand).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      await expect(skip).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(brand).toBeFocused()
    }

    // Reaching any already-visited control proves tab order wraps and contains
    // no keyboard trap. The wrap check is engine-neutral because WebKit omits
    // links from Tab; skip-link reachability was asserted above in both modes.
    const reached = new Set<string>()
    let visibleFocusSeen = false
    let completedCycle = false
    for (let i = 0; i < 120; i += 1) {
      await page.keyboard.press('Tab')
      const state = await readFocus(page)
      if (!state.name) continue
      if (reached.has(state.name)) {
        completedCycle = true
        break
      }
      reached.add(state.name)
      if (state.visible) visibleFocusSeen = true
    }

    expect(completedCycle).toBe(true)
    expect(visibleFocusSeen).toBe(true)
    expect([...reached]).toEqual(expect.arrayContaining(linksInTabOrder
      ? [expect.stringMatching(/Search products/i), expect.stringMatching(/Sign in/i), expect.stringMatching(/Shopping bag/i)]
      : [expect.stringMatching(/Search products/i)]))
    if (!linksInTabOrder) {
      const header = page.getByRole('banner')
      const account = header.locator('.account-menu-trigger')
      await expect(account).toHaveAttribute('aria-label', /account|profile/i)
      await account.focus()
      await expect(account).toBeFocused()
      const shoppingBag = header.getByRole('link', { name: /Shopping bag/i })
      await shoppingBag.focus()
      await expect(shoppingBag).toBeFocused()
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('button', { name: 'Open navigation' }).click()
    const navigation = page.getByRole('dialog', { name: 'Navigation' })
    await expect(navigation.getByRole('button', { name: /Theme:/i })).toBeVisible()
    await expect(navigation.getByRole('button', { name: /Pause animations|Resume animations/i })).toBeVisible()
  })

  test('mobile drawer traps focus, escapes, and restores focus', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await setTheme(page, 'dark')
    await installMockApi(page, { role: 'guest' })
    await page.goto('/catalog', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'Explore products' })).toBeVisible()

    const menuButton = page.getByRole('button', { name: 'Open navigation' })
    await menuButton.focus()
    await menuButton.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Navigation' })
    await expect(dialog).toBeVisible()
    await expect(page.getByRole('button', { name: 'Close navigation' })).toBeFocused()

    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab')
      const inside = await page.evaluate(() => {
        const dialogEl = document.querySelector('[role="dialog"][aria-label="Navigation"]')
        return Boolean(dialogEl && document.activeElement && dialogEl.contains(document.activeElement))
      })
      expect(inside).toBe(true)
    }

    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(menuButton).toBeFocused()
  })

  test('reduced motion and pause control disable animations and reveal content', async ({ page }) => {
    await setTheme(page, 'dark')
    await installMockApi(page, { role: 'guest' })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: /Make room for better/i, level: 1 })).toBeVisible()

    const state = await page.evaluate(() => {
      const style = window.getComputedStyle(document.querySelector('.route-enter') as Element)
      const opacity = window.getComputedStyle(document.body).opacity
      return {
        htmlMotion: document.documentElement.getAttribute('data-motion'),
        animationDuration: style.animationDuration,
        animationName: style.animationName,
        bodyOpacity: opacity,
      }
    })
    expect(state.htmlMotion).toBe('off')
    const animationsDisabled = (duration: string, name: string) => name === 'none' && Number.parseFloat(duration) === 0
    expect(animationsDisabled(state.animationDuration, state.animationName)).toBe(true)
    expect(Number.parseFloat(state.bodyOpacity)).toBeGreaterThan(0.9)

    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Open navigation' }).click()
    const navigation = page.getByRole('dialog', { name: 'Navigation' })
    const pause = navigation.getByRole('button', { name: /Pause animations|Animations paused by system settings/ })
    await expect(pause).toBeVisible()
    if (await pause.isEnabled()) {
      await pause.click()
      await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
      await expect(navigation.getByRole('button', { name: 'Resume animations' })).toHaveAttribute('aria-pressed', 'true')
      const afterPause = await page.evaluate(() => {
        const style = window.getComputedStyle(document.querySelector('.route-enter') as Element)
        return { duration: style.animationDuration, name: style.animationName }
      })
      expect(animationsDisabled(afterPause.duration, afterPause.name)).toBe(true)
    }
  })
})
