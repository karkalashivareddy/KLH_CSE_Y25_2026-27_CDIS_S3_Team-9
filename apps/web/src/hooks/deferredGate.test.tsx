import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useDeferredGate } from './useDeferredGate'

function Probe({ onState }: { onState: (state: { activated: boolean; visible: boolean }) => void }) {
  const [sentinelRef, activated, visible] = useDeferredGate<HTMLDivElement>()
  onState({ activated, visible })
  return <div ref={sentinelRef}>gate</div>
}

describe('useDeferredGate', () => {
  afterEach(cleanup)

  it('activates immediately without IntersectionObserver so the content stays available', () => {
    let state = { activated: false, visible: false }
    render(<Probe onState={(next) => { state = next }} />)
    expect(state).toEqual({ activated: true, visible: true })
  })
})
