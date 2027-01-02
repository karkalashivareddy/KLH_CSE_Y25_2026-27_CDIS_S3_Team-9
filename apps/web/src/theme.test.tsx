import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from './ThemeProvider'
import { useTheme } from './theme-context'
import { useMotionAllowed } from './motion/useMotionAllowed'

function mockMatchMedia(prefersLight: boolean, prefersReduced: boolean) {
  const matchMedia = vi.fn((query: string) => ({
    matches: query.includes('prefers-color-scheme: light') ? prefersLight : query.includes('prefers-reduced-motion: reduce') ? prefersReduced : false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia
  Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: matchMedia })
}

function Probe() {
  const theme = useTheme()
  const motionAllowed = useMotionAllowed()
  return <div>
    <span data-testid="setting">{theme.theme}</span>
    <span data-testid="resolved">{theme.resolvedTheme}</span>
    <span data-testid="motion">{theme.motion}</span>
    <span data-testid="allowed">{motionAllowed ? 'yes' : 'no'}</span>
    <button onClick={theme.toggleTheme}>Toggle theme</button>
    <button onClick={theme.toggleMotion}>Toggle motion</button>
  </div>
}

function renderProbe() {
  return render(<ThemeProvider><Probe /></ThemeProvider>)
}

describe('theme and motion provider', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.removeAttribute('data-theme-setting')
    document.documentElement.removeAttribute('data-motion')
    document.documentElement.removeAttribute('data-theme-transition')
    mockMatchMedia(false, false)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('defaults to dark with motion allowed', async () => {
    renderProbe()
    expect(screen.getByTestId('setting')).toHaveTextContent('dark')
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark')
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-theme', 'dark'))
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-motion', 'on'))
    expect(screen.getByTestId('allowed')).toHaveTextContent('yes')
  })

  it('does not rerender consumers when delayed settings already match the defaults', async () => {
    const renderSpy = vi.fn()
    function RenderCounter() {
      renderSpy()
      return <span>Storefront</span>
    }

    render(<ThemeProvider><RenderCounter /></ThemeProvider>)
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-theme', 'dark'))
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-motion', 'on'))
    expect(renderSpy).toHaveBeenCalledTimes(1)
  })

  it('cycles dark, light and system while persisting the setting', async () => {
    renderProbe()
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-theme', 'dark'))
    fireEvent.click(screen.getByRole('button', { name: 'Toggle theme' }))
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-theme', 'light'))
    expect(window.localStorage.getItem('cr-theme')).toBe('light')

    fireEvent.click(screen.getByRole('button', { name: 'Toggle theme' }))
    expect(screen.getByTestId('setting')).toHaveTextContent('system')
    expect(window.localStorage.getItem('cr-theme')).toBe('system')

    fireEvent.click(screen.getByRole('button', { name: 'Toggle theme' }))
    expect(screen.getByTestId('setting')).toHaveTextContent('dark')
  })

  it('resolves the saved system setting from the colour-scheme query', async () => {
    window.localStorage.setItem('cr-theme', 'system')
    mockMatchMedia(true, false)
    renderProbe()
    await waitFor(() => expect(screen.getByTestId('resolved')).toHaveTextContent('light'))
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-theme', 'light'))
  })

  it('persists the pause control and disables motion', async () => {
    renderProbe()
    fireEvent.click(screen.getByRole('button', { name: 'Toggle motion' }))
    expect(window.localStorage.getItem('cr-motion')).toBe('off')
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-motion', 'off'))
    expect(screen.getByTestId('allowed')).toHaveTextContent('no')
  })

  it('disables motion when the OS requests reduced motion', async () => {
    mockMatchMedia(false, true)
    renderProbe()
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-motion', 'off'))
    expect(screen.getByTestId('allowed')).toHaveTextContent('no')
  })
})
