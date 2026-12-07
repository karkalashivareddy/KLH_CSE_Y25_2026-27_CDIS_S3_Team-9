import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '../ThemeProvider'
import { useTheme } from '../theme-context'
import { useMotionGate } from './useMotionGate'

function Gate() {
  const allowed = useMotionGate()
  return <output data-testid="gate">{String(allowed)}</output>
}

function Controls() {
  const { setMotion } = useTheme()
  return <><Gate /><button onClick={() => setMotion('off')}>Pause animations</button></>
}

function stubMatchMedia(reducedMotion: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? reducedMotion : false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  } as unknown as MediaQueryList))
}

describe('useMotionGate', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-motion')
  })

  it('allows motion by default', () => {
    stubMatchMedia(false)
    render(<ThemeProvider><Gate /></ThemeProvider>)
    expect(screen.getByTestId('gate')).toHaveTextContent('true')
  })

  it('blocks motion for system reduced-motion preference', async () => {
    stubMatchMedia(true)
    render(<ThemeProvider><Gate /></ThemeProvider>)
    await waitFor(() => expect(screen.getByTestId('gate')).toHaveTextContent('false'))
    await waitFor(() => expect(document.documentElement.getAttribute('data-motion')).toBe('off'))
  })

  it('blocks motion for the persisted pause control and when toggled at runtime', async () => {
    stubMatchMedia(false)
    window.localStorage.setItem('cr-motion', 'off')
    const persisted = render(<ThemeProvider><Gate /></ThemeProvider>)
    expect(screen.getByTestId('gate')).toHaveTextContent('false')
    persisted.unmount()

    window.localStorage.clear()
    document.documentElement.removeAttribute('data-motion')
    render(<ThemeProvider><Controls /></ThemeProvider>)
    await waitFor(() => expect(screen.getByTestId('gate')).toHaveTextContent('true'))
    fireEvent.click(screen.getByRole('button', { name: 'Pause animations' }))
    expect(screen.getByTestId('gate')).toHaveTextContent('false')
    await waitFor(() => expect(document.documentElement.getAttribute('data-motion')).toBe('off'))
    expect(window.localStorage.getItem('cr-motion')).toBe('off')
  })
})
