import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { CompareProduct, CompareTray } from './ProductComparison'
import { clearComparison, useComparison } from '../../lib/compare'
import { renderHook } from '@testing-library/react'

const product = { id: 'desk-lamp-1', name: 'Desk lamp', category_id: 'lighting' } as Parameters<typeof CompareProduct>[0]['product']

afterEach(() => {
  cleanup()
  clearComparison()
})

describe('product comparison controls', () => {
  it('selects a product, exposes a compare route, and removes the selection from the tray', () => {
    render(<MemoryRouter><CompareProduct product={product} /><CompareTray /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Add to comparison' }))
    expect(screen.getByRole('button', { name: 'Remove from comparison' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('link', { name: 'View comparison' })).toHaveAttribute('href', '/compare')
    expect(screen.getByText('1 of 3 selected')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Remove Desk lamp from comparison' }))
    expect(screen.queryByRole('link', { name: 'View comparison' })).not.toBeInTheDocument()
    expect(renderHook(useComparison).result.current).toEqual([])
  })

  it('clears every selected item from the tray', () => {
    render(<MemoryRouter><CompareProduct product={product} /><CompareTray /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Add to comparison' }))
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.queryByRole('complementary', { name: 'Product comparison' })).not.toBeInTheDocument()
    expect(renderHook(useComparison).result.current).toEqual([])
  })
})
