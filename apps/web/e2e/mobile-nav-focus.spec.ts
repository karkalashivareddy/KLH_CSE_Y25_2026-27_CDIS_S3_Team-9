import { expect, test } from '@playwright/test'
import { installMockApi, setMotion } from './fixtures/mockApp'

test('collapsed department routes do not enter the mobile dialog focus trap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await setMotion(page, 'off')
  await installMockApi(page, { role: 'guest' })
  await page.goto('/catalog', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Explore products' })).toBeVisible()

  await page.getByRole('button', { name: 'Open navigation' }).click()
  const dialog = page.getByRole('dialog', { name: 'Navigation' })
  await expect(dialog).toBeVisible()
  const disclosure = dialog.getByText('Shop departments')
  const departments = dialog.getByRole('navigation', { name: 'Shop departments' })
  await expect(departments).toHaveCount(0)

  await disclosure.click()
  await expect(departments.getByRole('link', { name: 'Core Kits' })).toBeVisible()
  await disclosure.click()
  await expect(departments).toHaveCount(0)

  const firstControl = dialog.getByRole('button', { name: 'Close navigation' })
  await firstControl.focus()
  await page.keyboard.press('Shift+Tab')
  const focusedInsideDialog = await page.evaluate(() => {
    const currentDialog = document.querySelector('[role="dialog"][aria-label="Navigation"]')
    return Boolean(currentDialog && document.activeElement && currentDialog.contains(document.activeElement))
  })
  expect(focusedInsideDialog).toBe(true)
  await expect(departments).toHaveCount(0)
})
