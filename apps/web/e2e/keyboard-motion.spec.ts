import { expect, test, type Page } from '@playwright/test'
import { installMockApi, setTheme } from './fixtures/mockApp'

async function tabUntil(page: Page, predicate: () => Promise<boolean>, maxTabs = 20): Promise<void> {
  for (let i = 0; i < maxTabs; i += 1) {
    await page.keyboard.press('Tab')
    if (await predicate()) return
  }
  throw new Error(`Condition not reached after ${maxTabs} tabs`)
}

test.describe('keyboard and motion', () => {
  test('keyboard traversal reaches visible focus targets and skip link works', async ({ page }) => {
    await setTheme(page, 'dark')
    await installMockApi(page, { role: 'guest' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: /Build resilience/i })).toBeVisible()

    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Skip to main content' })
    await expect(skip).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#main-content')).toBeFocused()

    await tabUntil(page, async () => page.getByRole('link', { name: /CloudResilience overview/i }).evaluate((el) => el === document.activeElement))
    const focusedHasVisibleOutline = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null
      if (!el) return false
      const style = window.getComputedStyle(el)
      const outlineWidth = Number.parseFloat(style.outlineWidth || '0')
      return outlineWidth >= 2 && style.outlineStyle !== 'none'
    })
    expect(focusedHasVisibleOutline).toBe(true)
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
    const animationsDisabled = (duration: string, name: string) => name === 'none' || Number.parseFloat(duration) <= 0.001
    expect(animationsDisabled(state.animationDuration, state.animationName)).toBe(true)
    expect(Number.parseFloat(state.bodyOpacity)).toBeGreaterThan(0.9)

    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const pause = page.getByRole('button', { name: /Pause animations|Animations paused by system settings/ })
    await expect(pause).toBeVisible()
    if (await pause.isEnabled()) {
      await pause.click()
      await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
      const afterPause = await page.evaluate(() => {
        const style = window.getComputedStyle(document.querySelector('.route-enter') as Element)
        return { duration: style.animationDuration, name: style.animationName }
      })
      expect(animationsDisabled(afterPause.duration, afterPause.name)).toBe(true)
    }
  })
})