import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ToastViewport, type ToastMessage } from './Toast'

const toasts: ToastMessage[] = [{ id: 1, message: 'Added to cart.', tone: 'success' }]

function Harness({ onDismiss }: { onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false)
  return <ToastViewport toasts={toasts} paused={paused} onPauseChange={setPaused} onDismiss={onDismiss} />
}

describe('toast viewport', () => {
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('announces politely and auto-dismisses after five seconds', () => {
    vi.useFakeTimers()
    const onDismiss = vi.fn()
    render(<Harness onDismiss={onDismiss} />)
    const viewport = document.querySelector('.toast-viewport')
    expect(viewport).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByRole('status')).toHaveTextContent('Added to cart.')

    act(() => { vi.advanceTimersByTime(5_000) })
    expect(onDismiss).toHaveBeenCalledWith(1)
  })

  it('pauses the timer on hover and resumes on leave', () => {
    vi.useFakeTimers()
    const onDismiss = vi.fn()
    render(<Harness onDismiss={onDismiss} />)
    const viewport = document.querySelector('.toast-viewport') as HTMLElement

    fireEvent.mouseEnter(viewport)
    act(() => { vi.advanceTimersByTime(6_000) })
    expect(onDismiss).not.toHaveBeenCalled()

    fireEvent.mouseLeave(viewport)
    act(() => { vi.advanceTimersByTime(5_000) })
    expect(onDismiss).toHaveBeenCalledWith(1)
  })

  it('exposes a labelled close control', () => {
    const onDismiss = vi.fn()
    render(<Harness onDismiss={onDismiss} />)
    fireEvent.click(screen.getByRole('button', { name: 'Close notification: Added to cart.' }))
    expect(onDismiss).toHaveBeenCalledWith(1)
  })
})
