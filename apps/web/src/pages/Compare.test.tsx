import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { ComparePage } from './Compare'
import { addComparison, clearComparison } from '../lib/compare'

const products = [
  { id: 'audio-one', sku: 'A-01', name: 'Contour Headphones', slug: 'contour-headphones', price: 120, currency: 'INR', category_id: 'audio', category_name: 'Audio', available_quantity: 5 },
  { id: 'audio-two', sku: 'A-02', name: 'Studio Headphones', slug: 'studio-headphones', price: 150, currency: 'INR', category_id: 'audio', category_name: 'Audio', available_quantity: 5 },
]

function json(body: unknown) { return new Response(JSON.stringify(body), { status: 200 }) }

afterEach(() => {
  cleanup()
  clearComparison()
  vi.unstubAllGlobals()
})

describe('comparison page', () => {
  it('loads live product values, filters identical rows, supports removal and clear, and links to products', async () => {
    addComparison({ id: products[0].id, name: products[0].name, categoryId: 'audio' })
    addComparison({ id: products[1].id, name: products[1].name, categoryId: 'audio' })
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => {
      const id = String(input).split('/').pop()
      const product = products.find((entry) => entry.id === id)
      return product ? json(product) : new Response('{}', { status: 404 })
    }))
    render(<MemoryRouter initialEntries={['/compare']}><ComparePage /></MemoryRouter>)

    expect(await screen.findByRole('link', { name: 'Contour Headphones' })).toHaveAttribute('href', '/products/audio-one')
    expect(screen.getByRole('link', { name: 'Back to the catalog' })).toHaveAttribute('href', '/catalog')
    expect(screen.getByRole('rowheader', { name: 'Availability' })).toBeInTheDocument()
    const comparisonRegion = screen.getByRole('region', { name: 'Product comparison table' })
    expect(comparisonRegion).toHaveAttribute('tabindex', '0')
    const scrollTo = vi.fn()
    Object.defineProperty(comparisonRegion, 'scrollTo', { configurable: true, value: scrollTo })
    comparisonRegion.focus()
    fireEvent.keyDown(comparisonRegion, { key: 'ArrowRight' })
    expect(comparisonRegion).toHaveFocus()
    expect(scrollTo).toHaveBeenCalledWith({ left: 180, behavior: 'smooth' })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show differences only' }))
    expect(screen.queryByRole('rowheader', { name: 'Availability' })).not.toBeInTheDocument()
    expect(screen.getByRole('rowheader', { name: 'Price' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Remove Contour Headphones from comparison' }))
    expect(await screen.findByText(/select another product from the same department/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear comparison' }))
    expect(screen.getByText(/open a product and add it to your comparison/i)).toBeInTheDocument()
  })
})
