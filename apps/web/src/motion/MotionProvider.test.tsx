import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ThemeContext } from '../theme-context'
import { makeThemeState } from '../test-utils'
import { MotionProvider } from './MotionProvider'
import { getMotionPolicy } from './motionPolicy'

function renderProvider(systemReducedMotion: boolean, motion: 'on' | 'off' = 'on') {
  return render(<ThemeContext.Provider value={makeThemeState({ systemReducedMotion, motion })}>
    <MotionProvider><span>content</span></MotionProvider>
  </ThemeContext.Provider>)
}

describe('MotionProvider', () => {
  afterEach(() => {
    cleanup()
    delete document.documentElement.dataset.motionPolicy
  })

  it('publishes the user preference when no system reduction is requested', async () => {
    renderProvider(false)
    expect(screen.getByText('content')).toBeInTheDocument()
    await waitFor(() => expect(document.documentElement.dataset.motionPolicy).toBe('user'))
  })

  it('forces reduced motion when the pause control is active', async () => {
    renderProvider(false, 'off')
    await waitFor(() => expect(document.documentElement.dataset.motionPolicy).toBe('always'))
  })

  it('forces reduced motion when the OS requests it', async () => {
    renderProvider(true)
    await waitFor(() => expect(document.documentElement.dataset.motionPolicy).toBe('always'))
  })

  it('derives the policy without loading vendor motion code', () => {
    expect(getMotionPolicy('on', false)).toBe('user')
    expect(getMotionPolicy('off', false)).toBe('always')
    expect(getMotionPolicy('on', true)).toBe('always')
  })
})
