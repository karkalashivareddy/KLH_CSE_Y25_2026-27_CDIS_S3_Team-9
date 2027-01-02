import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import type { Product } from '../../api'
import { ProductImage } from './ProductCard'

afterEach(cleanup)

it('keeps the generated media disclosure legible while exposing its full semantic class', () => {
  const product: Product = {
    id: 'product-bottle', sku: 'CR-11-04-02', name: 'Active Bottle carrier', slug: 'active-bottle-carrier',
    price: 1299, currency: 'INR', category_id: 'fitness', category_name: 'Fitness & Lifestyle', available_quantity: 8,
  }
  render(<ProductImage product={product} />)

  expect(screen.getByText('Generated concept')).toHaveAttribute('aria-label', 'Generated concept photo; fictional product visualization')
  expect(screen.getByRole('img', { name: /bottle carrier concept photograph/i })).toBeInTheDocument()
})
