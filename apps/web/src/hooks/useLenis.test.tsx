import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLenis } from './useLenis'

const state = vi.hoisted(() => ({
  allowed: true,
  created: 0,
  destroyed: 0,
  instances: 0,
}))

vi.mock('lenis', () => ({
  default: class MockLenis {
    constructor() {
      state.created += 1
      state.instances += 1
    }
    raf(): void { /* controlled by the harness */ }
    destroy(): void {
      state.destroyed += 1
      state.instances -= 1
    }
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

describe('useLenis route and motion gating', () => {
  beforeEach(() => {
    state.allowed = true
    state.created = 0
    state.destroyed = 0
    state.instances = 0
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => undefined)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('runs only on / and /platform and destroys on unmount', () => {
    const home = render(<MemoryRouter initialEntries={['/']}><Harness /></MemoryRouter>)
    expect(state.created).toBe(1)
    home.unmount()
    expect(state.destroyed).toBe(1)

    const platform = render(<MemoryRouter initialEntries={['/platform']}><Harness /></MemoryRouter>)
    expect(state.created).toBe(2)
    platform.unmount()
    expect(state.destroyed).toBe(2)

    const catalog = render(<MemoryRouter initialEntries={['/catalog']}><Harness /></MemoryRouter>)
    expect(state.created).toBe(2)
    catalog.unmount()
    expect(state.destroyed).toBe(2)
  })

  it('never starts when motion is paused', () => {
    state.allowed = false
    render(<MemoryRouter initialEntries={['/']}><Harness /></MemoryRouter>)
    expect(state.created).toBe(0)
    expect(state.destroyed).toBe(0)
  })

  it('leaves no active instance or animation after 20 route changes', () => {
    const animationsAtBaseline = typeof document.getAnimations === 'function' ? document.getAnimations().length : 0
    render(<MemoryRouter initialEntries={['/catalog']}><NavigationHarness /></MemoryRouter>)

    for (let index = 0; index < 20; index += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Toggle route' }))
    }

    expect(state.instances).toBe(0)
    expect(state.destroyed).toBe(state.created)
    const animationsAfter = typeof document.getAnimations === 'function' ? document.getAnimations().length : 0
    expect(animationsAfter).toBe(animationsAtBaseline)
  })
})
