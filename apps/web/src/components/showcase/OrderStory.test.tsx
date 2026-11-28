import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { OrderStory } from './OrderStory'

const mock = vi.hoisted(() => ({
  motionAllowed: true,
  matchMediaCalls: 0,
  queries: [] as string[],
  reverts: 0,
  activeTriggers: [] as Array<{ killed: boolean }>,
  activeTimelines: [] as Array<{ killed: boolean }>,
}))

vi.mock('../../hooks/useMotionGate', () => ({ useMotionGate: () => mock.motionAllowed }))

vi.mock('@gsap/react', async () => {
  const { useEffect } = await import('react')
  return {
    useGSAP: (callback: () => (() => void) | void, config?: { dependencies?: unknown[] }) => {
      useEffect(() => {
        const cleanup = callback()
        return () => {
          if (typeof cleanup === 'function') cleanup()
        }
      // Test shim for useGSAP: dependencies are supplied by the component under test.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      }, config?.dependencies ?? [])
    },
  }
})

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    create: () => {
      const trigger = { killed: false }
      mock.activeTriggers.push(trigger)
      return {
        kill: () => { trigger.killed = true },
      }
    },
    getAll: () => mock.activeTriggers,
  },
}))

vi.mock('gsap', () => ({
  default: {
    registerPlugin: () => undefined,
    matchMedia: () => {
      mock.matchMediaCalls += 1
      const cleanups: Array<() => void> = []
      return {
        add: (query: string, callback: () => (() => void) | void) => {
          mock.queries.push(query)
          const cleanup = callback()
          if (typeof cleanup === 'function') cleanups.push(cleanup)
          return { revert: () => undefined }
        },
        revert: () => {
          mock.reverts += 1
          cleanups.forEach((cleanup) => cleanup())
          mock.activeTriggers.forEach((trigger) => { trigger.killed = true })
          mock.activeTriggers.length = 0
          mock.activeTimelines.forEach((timeline) => { timeline.killed = true })
          mock.activeTimelines.length = 0
        },
      }
    },
    timeline: () => {
      const timeline = { killed: false }
      mock.activeTimelines.push(timeline)
      return {
        to: () => ({ to: () => undefined }),
        kill: () => { timeline.killed = true },
      }
    },
  },
}))

describe('pinned order story', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    } as unknown as MediaQueryList))
    mock.motionAllowed = true
    mock.matchMediaCalls = 0
    mock.queries.length = 0
    mock.reverts = 0
    mock.activeTriggers.length = 0
    mock.activeTimelines.length = 0
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('creates a desktop-only ScrollTrigger and reverts it on unmount', () => {
    const view = render(<OrderStory />)

    expect(mock.matchMediaCalls).toBe(1)
    expect(mock.queries).toEqual(['(min-width: 900px)'])
    expect(ScrollTrigger.getAll()).toHaveLength(1)
    expect(mock.activeTimelines).toHaveLength(1)

    view.unmount()
    expect(ScrollTrigger.getAll()).toHaveLength(0)
    expect(mock.activeTimelines).toHaveLength(0)
    expect(mock.reverts).toBe(1)
  })

  it('does not start GSAP when motion is paused', () => {
    mock.motionAllowed = false
    render(<OrderStory />)

    expect(mock.matchMediaCalls).toBe(0)
    expect(ScrollTrigger.getAll()).toHaveLength(0)
    expect(mock.activeTimelines).toHaveLength(0)
  })

  it('leaves no ScrollTrigger after 20 mount/unmount cycles', () => {
    const animationsAtBaseline = typeof document.getAnimations === 'function' ? document.getAnimations().length : 0

    for (let index = 0; index < 20; index += 1) {
      const view = render(<OrderStory />)
      view.unmount()
    }

    expect(mock.matchMediaCalls).toBe(20)
    expect(mock.reverts).toBe(20)
    expect(ScrollTrigger.getAll()).toHaveLength(0)
    expect(mock.activeTimelines).toHaveLength(0)
    const animationsAfter = typeof document.getAnimations === 'function' ? document.getAnimations().length : 0
    expect(animationsAfter).toBe(animationsAtBaseline)
  })
})
