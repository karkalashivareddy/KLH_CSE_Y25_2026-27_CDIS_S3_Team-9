import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLenis } from './useLenis'

const state = vi.hoisted(() => ({
  allowed: true,
  created: 0,
  destroyed: 0,
  instances: 0,
  autoRaf: [] as Array<boolean | undefined>,
  scrollListeners: 0,
  scrollCallbacks: [] as Array<() => void>,
  scrollUpdates: 0,
  gsapImports: 0,
}))

vi.mock('lenis', () => ({
  default: class MockLenis {
    constructor(options?: { autoRaf?: boolean }) {
      state.created += 1
      state.instances += 1
      state.autoRaf.push(options?.autoRaf)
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
    registerPlugin: () => { state.gsapImports += 1 },
    ticker: { add: () => undefined, remove: () => undefined },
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

function Harness({ ready = false }: { ready?: boolean }) {
  useLenis(ready)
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

describe('useLenis route, motion and deferred GSAP gating', () => {
  beforeEach(() => {
    state.allowed = true
    state.created = 0
    state.destroyed = 0
    state.instances = 0
    state.autoRaf.splice(0)
    state.scrollListeners = 0
    state.scrollCallbacks.splice(0)
    state.scrollUpdates = 0
    state.gsapImports = 0
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('runs only on / and /platform and destroys on unmount', async () => {
    const home = render(<MemoryRouter initialEntries={['/']}><Harness /></MemoryRouter>)
    await waitFor(() => expect(state.created).toBe(1))
    expect(state.autoRaf).toEqual([true])
    expect(state.scrollListeners).toBe(0)
    home.unmount()
    expect(state.destroyed).toBe(1)
    expect(state.scrollListeners).toBe(0)

    const platform = render(<MemoryRouter initialEntries={['/platform']}><Harness /></MemoryRouter>)
    await waitFor(() => expect(state.created).toBe(2))
    platform.unmount()
    expect(state.destroyed).toBe(2)

    const catalog = render(<MemoryRouter initialEntries={['/catalog']}><Harness /></MemoryRouter>)
    await waitFor(() => expect(state.created).toBe(2))
    catalog.unmount()
    expect(state.destroyed).toBe(2)
  })

  it('never starts when motion is paused', async () => {
    state.allowed = false
    render(<MemoryRouter initialEntries={['/']}><Harness ready /></MemoryRouter>)
    await waitFor(() => expect(state.created).toBe(0))
    expect(state.destroyed).toBe(0)
    expect(state.scrollListeners).toBe(0)
    expect(state.gsapImports).toBe(0)
  })

  it('imports GSAP only when the pinned story is near, then updates ScrollTrigger on scroll', async () => {
    const rafSpy = vi.fn(() => 1)
    vi.stubGlobal('requestAnimationFrame', rafSpy)
    const view = render(<MemoryRouter initialEntries={['/']}><Harness /></MemoryRouter>)

    await waitFor(() => expect(state.created).toBe(1))
    expect(state.gsapImports).toBe(0)
    expect(state.scrollListeners).toBe(0)
    expect(rafSpy).not.toHaveBeenCalled()

    view.rerender(<MemoryRouter initialEntries={['/']}><Harness ready /></MemoryRouter>)
    await waitFor(() => expect(state.gsapImports).toBe(1))
    expect(state.scrollListeners).toBe(1)

    state.scrollCallbacks[0]()
    expect(state.scrollUpdates).toBe(1)
    expect(rafSpy).not.toHaveBeenCalled()

    view.unmount()
    expect(state.scrollListeners).toBe(0)
    expect(state.destroyed).toBe(1)
  })

  it('leaves no active instance or listener after 20 route changes', async () => {
    const animationsAtBaseline = typeof document.getAnimations === 'function' ? document.getAnimations().length : 0
    render(<MemoryRouter initialEntries={['/catalog']}><NavigationHarness /></MemoryRouter>)

    for (let index = 0; index < 20; index += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Toggle route' }))
      const expectedInstances = index % 2 === 0 ? 1 : 0
      await waitFor(() => expect(state.instances).toBe(expectedInstances))
    }

    expect(state.instances).toBe(0)
    expect(state.destroyed).toBe(state.created)
    expect(state.scrollListeners).toBe(0)
    expect(state.scrollCallbacks).toHaveLength(0)
    expect(state.gsapImports).toBe(0)
    const animationsAfter = typeof document.getAnimations === 'function' ? document.getAnimations().length : 0
    expect(animationsAfter).toBe(animationsAtBaseline)
  })
})
