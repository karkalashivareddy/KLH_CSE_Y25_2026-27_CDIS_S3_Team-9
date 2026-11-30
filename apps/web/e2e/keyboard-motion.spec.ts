import { expect, test, type Page } from '@playwright/test'
import { installMockApi, setTheme } from './fixtures/mockApp'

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

test.describe('keyboard and motion', () => {
  test('keyboard traversal has no trap: skip link first, visible focus, key controls reachable', async ({ page }) => {
    await setTheme(page, 'dark')
    await installMockApi(page, { role: 'guest' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: /Build resilience/i })).toBeVisible()

    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Skip to main content' })
    await expect(skip).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#main-content')).toBeFocused()

    // Start a fresh cycle. The brand link is the first control after the skip link,
    // so Shift+Tab from it must return to the skip link and Tab must return to brand.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: /Build resilience/i })).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(skip).toBeFocused()
    await page.keyboard.press('Tab')
    const brand = page.getByRole('link', { name: 'CloudResilience overview' })
    await expect(brand).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(skip).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(brand).toBeFocused()

    // Continue forward from the brand link. Reaching the skip link again proves
    // the whole cycle is traversable and contains no keyboard trap.
    const reached = new Set<string>(['CloudResilience overview'])
    let visibleFocusSeen = false
    let completedCycle = false
    for (let i = 0; i < 80; i += 1) {
      await page.keyboard.press('Tab')
      const state = await readFocus(page)
      if (state.skip && reached.size > 0) {
        completedCycle = true
        break
      }
      if (!state.name) continue
      reached.add(state.name)
      if (state.visible) visibleFocusSeen = true
    }

    expect(completedCycle).toBe(true)
    expect(visibleFocusSeen).toBe(true)
    expect([...reached]).toEqual(expect.arrayContaining([
      expect.stringMatching(/CloudResilience overview/i),
      expect.stringMatching(/Search products/i),
      expect.stringMatching(/Theme:/i),
      expect.stringMatching(/Pause animations|Resume animations|Animations paused/i),
    ]))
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
    await expect(page.getByRole('heading', { name: /Build resilience/i })).toBeVisible()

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
    await expect(page.getByText('Motion paused by system setting', { exact: true })).toBeVisible()
    const animationsDisabled = (duration: string, name: string) => name === 'none' && Number.parseFloat(duration) === 0
    expect(animationsDisabled(state.animationDuration, state.animationName)).toBe(true)
    expect(Number.parseFloat(state.bodyOpacity)).toBeGreaterThan(0.9)

    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const pause = page.getByRole('button', { name: /Pause animations|Animations paused by system settings/ })
    await expect(pause).toBeVisible()
    if (await pause.isEnabled()) {
      await pause.click()
      await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
      await expect(page.getByText('Motion paused', { exact: true })).toBeVisible()
      const afterPause = await page.evaluate(() => {
        const style = window.getComputedStyle(document.querySelector('.route-enter') as Element)
        return { duration: style.animationDuration, name: style.animationName }
      })
      expect(animationsDisabled(afterPause.duration, afterPause.name)).toBe(true)
    }
  })
})