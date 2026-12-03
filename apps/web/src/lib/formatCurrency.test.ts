import { describe, expect, it } from 'vitest'
import { formatCurrency } from './formatCurrency'

describe('formatCurrency', () => {
  it('formats storefront amounts as Indian rupees', () => {
    expect(formatCurrency(123456.5, 'INR')).toBe('₹1,23,456.50')
  })

  it('keeps historical order currencies readable', () => {
    expect(formatCurrency(24.7, 'USD')).toBe('$24.70')
  })
})
