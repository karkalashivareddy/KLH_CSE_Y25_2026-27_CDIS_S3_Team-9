import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CartBadge } from './CartBadge'

describe('cart badge', () => {
  afterEach(cleanup)

  it('announces changes through a polite live region', () => {
    render(<CartBadge count={2} />)
    const live = screen.getByRole('status')
    expect(live).toHaveTextContent('2 items in cart')
    expect(live).toHaveAttribute('aria-live', 'polite')
  })

  it('uses the singular label for one item', () => {
    render(<CartBadge count={1} />)
    expect(screen.getByRole('status')).toHaveTextContent('1 item in cart')
  })
})
