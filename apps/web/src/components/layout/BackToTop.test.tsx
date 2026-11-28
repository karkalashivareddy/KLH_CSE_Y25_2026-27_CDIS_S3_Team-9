import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeContext } from '../../theme-context'
import { makeThemeState } from '../../test-utils'
import { BackToTop } from './BackToTop'

function renderControl() {
  return render(<ThemeContext.Provider value={makeThemeState()}><BackToTop /></ThemeContext.Provider>)
}

function setScroll(scrollY: number, innerHeight: number) {
  Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: scrollY })
  Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: innerHeight })
}

describe('back to top', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    setScroll(0, 768)
  })

  it('appears after 1.5 viewports and scrolls to the top', () => {
    const scrollTo = vi.fn()
    vi.stubGlobal('scrollTo', scrollTo)
    setScroll(0, 800)
    renderControl()
    expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument()

    setScroll(1_200, 800)
    fireEvent.scroll(window)
    fireEvent.click(screen.getByRole('button', { name: 'Back to top' }))
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
  })

  it('uses instant scrolling when motion is paused', () => {
    const scrollTo = vi.fn()
    vi.stubGlobal('scrollTo', scrollTo)
    setScroll(1_200, 800)
    render(<ThemeContext.Provider value={makeThemeState({ motion: 'off' })}><BackToTop /></ThemeContext.Provider>)
    fireEvent.click(screen.getByRole('button', { name: 'Back to top' }))
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' })
  })
})
