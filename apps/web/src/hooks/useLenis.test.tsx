import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLenis } from './useLenis'

const state = vi.hoisted(() => ({
  allowed: true,
  created: 0,
  destroyed: 0,
  instances: 0,
  tickerAdded: 0,
  tickerRemoved: 0,
  tickerCallbacks: [] as Array<(time: number) => void>,
  rafTimes: [] as number[],
  scrollListeners: 0,
  scrollCallbacks: [] as Array<() => void>,
  scrollUpdates: 0,
}))

vi.mock('lenis', () => ({
  default: class MockLenis {
    constructor() {
      state.created += 1
      state.instances += 1
    }

    raf(time: number): void {
      state.rafTimes.push(time)
    }

    on(_event: string, callback: () => void): void {
      state.scrollListeners += 1
      state.scrollCallbacks.push(callback)
    }

    off(_event: string, callback: () => void): void {
      state.scrollListeners -= 1
      const index = state.scrollCallbacks.indexOf(callback)
      if (index >= 0) state.scrollCallbacks.splice(index, 1)
    }

    destroy(): void {
      state.destroyed += 1
      state.instances -= 1
    }
  },
}))

vi.mock('gsap', () => ({
  default: {
    ticker: {
      add(callback: (time: number) => void): void {
        state.tickerAdded += 1
        state.tickerCallbacks.push(callback)
      },
      remove(callback: (time: number) => void): void {
        state.tickerRemoved += 1
        const index = state.tickerCallbacks.indexOf(callback)
        if (index >= 0) state.tickerCallbacks.splice(index, 1)
      },
    },
  },
}))

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    update(): void {
      state.scrollUpdates += 1
    },
  },
}))

vi.mock('./useMotionGate', () => ({ useMotionGate: () => state.allowed }))

function Harness() {
  useLenis()
  return <output data-testid="harness">ready</output>
}

function NavigationHarness() {
  useLenis()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return <>
    <output data-testid="path">{pathname}</output>
    <button onClick={() => navigate(pathname === '/' ? '/catalog' : '/')}>Toggle route</button>
  </>
}

describe('useLenis route, motion and global ticker gating', () => {
  beforeEach(() => {
    state.allowed = true
    state.created = 0
    state.destroyed = 0
    state.instances = 0
    state.tickerAdded = 0
    state.tickerRemoved = 0
    state.tickerCallbacks.splice(0)
    state.rafTimes.splice(0)
    state.scrollListeners = 0
    state.scrollCallbacks.splice(0)
    state.scrollUpdates = 0
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('runs only on / and /platform and destroys on unmount', async () => {
    const home = render(<MemoryRouter initialEntries={['/']}><Harness /></MemoryRouter>)
    await waitFor(() => expect(state.created).toBe(1))
    expect(state.tickerCallbacks).toHaveLength(1)
    expect(state.scrollListeners).toBe(1)
    home.unmount()
    expect(state.destroyed).toBe(1)
    expect(state.tickerCallbacks).toHaveLength(0)
    expect(state.scrollListeners).toBe(0)

    const platform = render(<MemoryRouter initialEntries={['/platform']}><Harness /></MemoryRouter>)
    await waitFor(() => expect(state.created).toBe(2))
    expect(state.tickerCallbacks).toHaveLength(1)
    platform.unmount()
    expect(state.destroyed).toBe(2)
    expect(state.tickerCallbacks).toHaveLength(0)

    const catalog = render(<MemoryRouter initialEntries={['/catalog']}><Harness /></MemoryRouter>)
    await waitFor(() => expect(state.created).toBe(2))
    expect(state.tickerCallbacks).toHaveLength(0)
    catalog.unmount()
    expect(state.destroyed).toBe(2)
  })

  it('never starts when motion is paused', async () => {
    state.allowed = false
    render(<MemoryRouter initialEntries={['/']}><Harness /></MemoryRouter>)
    await waitFor(() => expect(state.created).toBe(0))
    expect(state.destroyed).toBe(0)
    expect(state.tickerAdded).toBe(0)
    expect(state.scrollListeners).toBe(0)
  })

  it('uses the shared GSAP ticker instead of a private animation frame loop', async () => {
    const rafSpy = vi.fn(() => 1)
    vi.stubGlobal('requestAnimationFrame', rafSpy)
    const view = render(<MemoryRouter initialEntries={['/']}><Harness /></MemoryRouter>)

    await waitFor(() => expect(state.tickerCallbacks).toHaveLength(1))
    expect(rafSpy).not.toHaveBeenCalled()
    state.tickerCallbacks[0](1.5)
    expect(state.rafTimes.at(-1)).toBe(1500)

    state.scrollCallbacks[0]()
    expect(state.scrollUpdates).toBe(1)

    view.unmount()
    expect(state.tickerRemoved).toBe(1)
    expect(rafSpy).not.toHaveBeenCalled()
  })

  it('leaves no active instance, ticker callback or listener after 20 route changes', async () => {
    const animationsAtBaseline = typeof document.getAnimations === 'function' ? document.getAnimations().length : 0
    render(<MemoryRouter initialEntries={['/catalog']}><NavigationHarness /></MemoryRouter>)

    for (let index = 0; index < 20; index += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Toggle route' }))
      const expectedInstances = index % 2 === 0 ? 1 : 0
      await waitFor(() => expect(state.instances).toBe(expectedInstances))
    }

    expect(state.instances).toBe(0)
    expect(state.destroyed).toBe(state.created)
    expect(state.tickerCallbacks).toHaveLength(0)
    expect(state.tickerAdded).toBe(state.tickerRemoved)
    expect(state.scrollListeners).toBe(0)
    expect(state.scrollCallbacks).toHaveLength(0)
    const animationsAfter = typeof document.getAnimations === 'function' ? document.getAnimations().length : 0
    expect(animationsAfter).toBe(animationsAtBaseline)
  })
})
