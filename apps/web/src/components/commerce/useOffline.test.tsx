import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useOffline } from './useOffline'

function OfflineState() {
  const offline = useOffline()
  return <p>{offline ? 'offline' : 'online'}</p>
}

describe('useOffline', () => {
  afterEach(() => cleanup())

  it('uses the offline and online transition events when navigator.onLine is stale', () => {
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true })
    render(<OfflineState />)
    expect(screen.getByText('online')).toBeInTheDocument()

    act(() => window.dispatchEvent(new Event('offline')))
    expect(screen.getByText('offline')).toBeInTheDocument()

    act(() => window.dispatchEvent(new Event('online')))
    expect(screen.getByText('online')).toBeInTheDocument()
  })
})
