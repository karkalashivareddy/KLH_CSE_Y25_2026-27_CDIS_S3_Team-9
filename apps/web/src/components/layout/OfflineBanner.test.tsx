import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OfflineBanner } from './OfflineBanner'

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value })
}

describe('offline banner', () => {
  afterEach(() => {
    cleanup()
    setOnline(true)
  })

  it('appears on offline, offers retry and dismisses', () => {
    const onRetry = vi.fn()
    setOnline(true)
    render(<OfflineBanner onRetry={onRetry} />)
    expect(screen.queryByText(/You are offline/)).not.toBeInTheDocument()

    setOnline(false)
    fireEvent(window, new Event('offline'))
    expect(screen.getByText(/You are offline/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss offline notice' }))
    expect(screen.queryByText(/You are offline/)).not.toBeInTheDocument()
  })

  it('hides automatically when the connection returns', () => {
    setOnline(true)
    render(<OfflineBanner onRetry={vi.fn()} />)
    fireEvent(window, new Event('offline'))
    expect(screen.getByText(/You are offline/)).toBeInTheDocument()

    setOnline(true)
    fireEvent(window, new Event('online'))
    expect(screen.queryByText(/You are offline/)).not.toBeInTheDocument()
  })
})
