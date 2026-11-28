import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeContext } from '../theme-context'
import { makeThemeState } from '../test-utils'
import { MotionProvider } from './MotionProvider'

vi.mock('motion/react', () => ({
  MotionConfig: ({ children, reducedMotion }: { children: ReactNode; reducedMotion: string }) => (
    <div data-testid="motion-config" data-reduced={reducedMotion}>{children}</div>
  ),
}))

function renderProvider(systemReducedMotion: boolean, motion: 'on' | 'off' = 'on') {
  return render(<ThemeContext.Provider value={makeThemeState({ systemReducedMotion, motion })}>
    <MotionProvider><span>content</span></MotionProvider>
  </ThemeContext.Provider>)
}

describe('MotionProvider', () => {
  afterEach(cleanup)

  it('follows user motion preferences when no system reduction is requested', () => {
    renderProvider(false)
    expect(screen.getByTestId('motion-config')).toHaveAttribute('data-reduced', 'user')
    expect(screen.getByText('content')).toBeInTheDocument()
  })

  it('forces reduced motion when the pause control is active', () => {
    renderProvider(false, 'off')
    expect(screen.getByTestId('motion-config')).toHaveAttribute('data-reduced', 'always')
  })

  it('forces reduced motion when the OS requests it', () => {
    renderProvider(true)
    expect(screen.getByTestId('motion-config')).toHaveAttribute('data-reduced', 'always')
  })
})
