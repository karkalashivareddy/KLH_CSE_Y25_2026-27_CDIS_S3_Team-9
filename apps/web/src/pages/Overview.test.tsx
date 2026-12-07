import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '../ThemeProvider'
import { OverviewPage } from './Overview'

vi.mock('lenis', () => ({
  default: class MockLenis {
    raf(): void { /* no animation loop in jsdom */ }
    on(): void { /* no scroll listener side effects in jsdom */ }
    off(): void { /* no scroll listener side effects in jsdom */ }
    destroy(): void { /* no listeners in jsdom */ }
  },
}))

function renderOverview() {
  return render(<ThemeProvider><MemoryRouter><OverviewPage /></MemoryRouter></ThemeProvider>)
}

function healthResponse(status: string) {
  return { ok: true, status: 200, json: async () => ({ status, application: 'cloudresilience' }) }
}

describe('landing showcase', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-motion')
  })

  it('renders the documented sections in DOM order with the exact required strings', async () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(() => undefined)))
    class ImmediateIntersectionObserver {
      constructor(private readonly callback: IntersectionObserverCallback) {}
      observe(target: Element): void {
        if (target.classList.contains('cr-visual-sentinel')) {
          this.callback([{ isIntersecting: true, intersectionRatio: 1, target } as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver)
        }
      }
      unobserve(): void {}
      disconnect(): void {}
      takeRecords(): IntersectionObserverEntry[] { return [] }
    }
    vi.stubGlobal('IntersectionObserver', ImmediateIntersectionObserver)
    const { container } = renderOverview()

    // The below-fold experience is intentionally code-split; wait for that
    // browser chunk to resolve even when the full suite is under load.
    await waitFor(() => expect(container.querySelectorAll('[data-cr-section]')).toHaveLength(10), { timeout: 10000 })
    expect(Array.from(container.querySelectorAll('[data-cr-section]')).map((node) => node.getAttribute('data-cr-section'))).toEqual([
      'hero',
      'tech-marquee',
      'capabilities',
      'architecture-drill',
      'order-story',
      'stats',
      'observability',
      'ci-timeline',
      'team',
      'final-cta',
    ])
    expect(screen.getByRole('heading', { level: 1, name: /Build resilience by design/i })).toBeInTheDocument()
    expect(screen.getByText('ENGINEERING WORKSPACE')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Shop the demo' })).toHaveLength(1)
    expect(screen.getByText('Checking local API…')).toBeInTheDocument()
    expect(screen.getByText(/Real application connectivity only; no cloud telemetry is shown\./)).toBeInTheDocument()
    expect(screen.getByText(/Phases 1–7 implemented\. Phases 9–10 in progress\. Cloud provisioning is out of scope\. Payments are simulated\. RTO\/RPO not measured\./)).toBeInTheDocument()
    expect(screen.getAllByText('CloudResilience · Team 9').length).toBeGreaterThan(0)
    expect(screen.getByText('Not connected')).toBeInTheDocument()
    for (const name of ['Karkala Shiva Reddy', 'Harivikash Katta', 'Kari Prudhi Sai']) {
      expect(screen.getByText(name)).toBeInTheDocument()
    }
  })

  it('shows real health only from the local API and allows a retry', async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(healthResponse('UP'))
    vi.stubGlobal('fetch', fetchMock)
    renderOverview()

    expect(await screen.findByText('API is not reachable')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Retry health check' })).toBeInTheDocument())
    screen.getByRole('button', { name: 'Retry health check' }).click()

    expect(await screen.findByText('Health endpoint: UP')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[0][0]).toContain('/api/v1/health')
  })

  it('labels every illustrative visual and emits no inline styles', async () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(() => undefined)))
    const { container } = renderOverview()

    await waitFor(() => expect(container.querySelectorAll('[data-cr-illustrative]').length).toBeGreaterThan(0))
    const visuals = Array.from(container.querySelectorAll('[data-cr-illustrative]'))
    visuals.forEach((visual) => {
      expect(['Illustrative simulation', 'Sample data']).toContain(visual.getAttribute('data-cr-illustrative'))
      expect(visual.textContent).toMatch(/Illustrative simulation|Sample data/)
    })
    expect(container.querySelectorAll('[style]')).toHaveLength(0)
  })

  it('shows evidence-based final counts immediately when motion is paused', async () => {
    window.localStorage.setItem('cr-motion', 'off')
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(() => undefined)))
    const { container } = renderOverview()

    for (const [key, expected] of [['phases', '7'], ['cloud', '0'], ['team', '3'], ['recovery', '2']] as const) {
      await waitFor(() => expect(container.querySelector(`[data-cr-stat="${key}"] strong`)).toHaveTextContent(expected))
    }
    await waitFor(() => expect(document.documentElement.getAttribute('data-motion')).toBe('off'))
  })
})
