import { act, cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '../ThemeProvider'
import { PlatformPage } from './Platform'

vi.mock('lenis', () => ({
  default: class MockLenis {
    raf(): void { /* no animation loop in jsdom */ }
    on(): void { /* no scroll listener side effects in jsdom */ }
    off(): void { /* no scroll listener side effects in jsdom */ }
    destroy(): void { /* no listeners in jsdom */ }
  },
}))

function renderPlatform() {
  return render(<ThemeProvider><MemoryRouter><PlatformPage /></MemoryRouter></ThemeProvider>)
}

describe('platform deep dive', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-motion')
  })

  it('renders every section with honest labels', async () => {
    renderPlatform()
    expect(await screen.findByRole('heading', { level: 1, name: /Design decisions/i }, { timeout: 5000 })).toBeInTheDocument()
    await screen.findByRole('heading', { level: 2, name: /Separate the boundary from the state/ }, { timeout: 5000 })

    const headings = [
      /Separate the boundary from the state/,
      /Every order has an auditable path/,
      /Recovery evidence must be earned/,
      /Show status only when it is real/,
      /Strict by default/,
      /Small, self-hosted and auditable/,
      /See the live catalog/,
    ]
    headings.forEach((name) => expect(screen.getByRole('heading', { name, level: 2 })).toBeInTheDocument())
    expect(screen.getByText('Illustrative simulation')).toBeInTheDocument()
    expect(screen.getByText('Sample data')).toBeInTheDocument()
    expect(screen.getAllByText('RTO not measured').length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'Decision ledger' })).toBeInTheDocument()
    expect(screen.getByText(/PostgreSQL is the authoritative persistence layer for commerce/)).toBeInTheDocument()
    expect(screen.getByText('Synchronous')).toBeInTheDocument()
    expect(screen.getByText('Asynchronous')).toBeInTheDocument()
  })

  it('has a labelled scrollspy for every section', async () => {
    renderPlatform()
    await screen.findByRole('navigation', { name: 'Platform sections' }, { timeout: 5000 })

    const nav = screen.getByRole('navigation', { name: 'Platform sections' })
    expect(nav.querySelectorAll('a')).toHaveLength(6)
    expect(nav.querySelector('a[href="#architecture"]')).toHaveAttribute('aria-current', 'location')
  })

  it('keeps section ids in order and exposes no inline styles', async () => {
    const { container } = renderPlatform()
    await screen.findByRole('heading', { level: 2, name: /Separate the boundary from the state/ }, { timeout: 5000 })

    expect(Array.from(container.querySelectorAll('[data-cr-section]')).map((node) => node.getAttribute('data-cr-section'))).toEqual([
      'architecture',
      'event-flow',
      'recovery',
      'observability',
      'security',
      'cost',
      'cta',
    ])
    expect(container.querySelectorAll('[style]')).toHaveLength(0)
  })

  it('moves the scrollspy with visible sections and disconnects the observer', async () => {
    const state: { callback: IntersectionObserverCallback | null; disconnected: number } = { callback: null, disconnected: 0 }
    class MockIntersectionObserver {
      constructor(callback: IntersectionObserverCallback) { state.callback = callback }
      observe(): void { /* no layout in jsdom */ }
      unobserve(): void { /* no layout in jsdom */ }
      disconnect(): void { state.disconnected += 1 }
      takeRecords(): IntersectionObserverEntry[] { return [] }
    }
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)

    const view = renderPlatform()
    await screen.findByRole('navigation', { name: 'Platform sections' }, { timeout: 5000 })
    const target = document.getElementById('security')

    act(() => {
      state.callback?.([{ isIntersecting: true, intersectionRatio: 0.8, target } as unknown as IntersectionObserverEntry], {} as IntersectionObserver)
    })
    expect(document.querySelector('a[href="#security"]')).toHaveAttribute('aria-current', 'location')

    view.unmount()
    expect(state.disconnected).toBe(1)
  })
})
