import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAnimatedCount } from './useAnimatedCount'

const state = vi.hoisted(() => ({ allowed: true }))

vi.mock('./useMotionGate', () => ({ useMotionGate: () => state.allowed }))

function Counter() {
  const value = useAnimatedCount(8, 100)
  return <output data-testid="count">{value}</output>
}

describe('useAnimatedCount', () => {
  let callbacks: FrameRequestCallback[]
  let cancel: ReturnType<typeof vi.fn>

  beforeEach(() => {
    state.allowed = true
    callbacks = []
    cancel = vi.fn()
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      callbacks.push(callback)
      return callbacks.length
    })
    vi.stubGlobal('cancelAnimationFrame', cancel)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('animates to the evidence-based value and cancels its frame on unmount', () => {
    const view = render(<Counter />)
    expect(screen.getByTestId('count')).toHaveTextContent('0')

    act(() => callbacks[0](0))
    act(() => callbacks[1](100))
    expect(screen.getByTestId('count')).toHaveTextContent('8')

    view.unmount()
    expect(cancel).toHaveBeenCalled()
  })

  it('shows the final value immediately when motion is paused', () => {
    state.allowed = false
    render(<Counter />)
    expect(screen.getByTestId('count')).toHaveTextContent('8')
    expect(callbacks).toHaveLength(0)
  })
})
