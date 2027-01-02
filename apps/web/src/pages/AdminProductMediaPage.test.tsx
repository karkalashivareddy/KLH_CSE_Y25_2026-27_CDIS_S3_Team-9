import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { getAdminProductMedia, getAdminProducts, replaceAdminProductMedia } from '../api'
import { AdminProductMediaPage } from './AdminProductMediaPage'

vi.mock('../api', () => ({
  getAdminProductMedia: vi.fn(),
  getAdminProducts: vi.fn(),
  replaceAdminProductMedia: vi.fn(),
}))

const product = { id: 'product-1', sku: 'CR-MEDIA-01', name: 'Studio lamp', slug: 'studio-lamp', price: 99, currency: 'USD', category_id: 'category-1', category_name: 'Desk', available_quantity: 4, status: 'ACTIVE' as const }

describe('AdminProductMediaPage', () => {
  afterEach(() => cleanup())
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getAdminProducts).mockResolvedValue({ content: [product], page: 0, size: 20, totalElements: 1, totalPages: 1 })
    vi.mocked(getAdminProductMedia).mockResolvedValue([])
    vi.mocked(replaceAdminProductMedia).mockImplementation(async (_id, assets) => assets.map((asset, position) => ({ ...asset, id: `media-${position}`, product_id: product.id, position })))
  })

  it('records provenance and accessible copy, then persists a distinct gallery view', async () => {
    render(<MemoryRouter><AdminProductMediaPage /></MemoryRouter>)
    await screen.findByRole('option', { name: /CR-MEDIA-01/ })
    await screen.findByText('No additional gallery views have been recorded for this product.')
    fireEvent.change(screen.getByLabelText(/HTTPS image URL or approved local gallery path/), { target: { value: 'https://assets.example.test/studio-lamp-side.webp' } })
    fireEvent.change(screen.getByLabelText('Alternative text'), { target: { value: 'Side view of the Studio lamp' } })
    fireEvent.change(screen.getByLabelText('Source'), { target: { value: 'Synthetic UI test fixture' } })
    fireEvent.change(screen.getByLabelText('License'), { target: { value: 'fixture-only-no-asset-license' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add view' }))

    expect(await screen.findByText('Side view of the Studio lamp')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Save gallery' }))
    await waitFor(() => expect(replaceAdminProductMedia).toHaveBeenCalledWith(product.id, [expect.objectContaining({
      src: 'https://assets.example.test/studio-lamp-side.webp',
      alt: 'Side view of the Studio lamp',
      source: 'Synthetic UI test fixture',
      license: 'fixture-only-no-asset-license',
      view: 'detail',
    })]))
    expect(await screen.findByRole('status')).toHaveTextContent('Gallery media and provenance saved.')
  })

  it('rejects a duplicate URL before it reaches persistence', async () => {
    vi.mocked(getAdminProductMedia).mockResolvedValue([{
      id: 'existing', product_id: product.id, src: 'https://assets.example.test/front.webp', alt: 'Front', width: 1200, height: 1200,
      view: 'front', source: 'Synthetic UI test fixture', license: 'fixture-only-no-asset-license', classification: 'original-generated', position: 0,
    }])
    render(<MemoryRouter><AdminProductMediaPage /></MemoryRouter>)
    await screen.findByText('front view')
    fireEvent.change(screen.getByLabelText(/HTTPS image URL or approved local gallery path/), { target: { value: 'https://assets.example.test/front.webp' } })
    fireEvent.change(screen.getByLabelText('Alternative text'), { target: { value: 'Duplicate front' } })
    fireEvent.change(screen.getByLabelText('Source'), { target: { value: 'Synthetic UI test fixture' } })
    fireEvent.change(screen.getByLabelText('License'), { target: { value: 'fixture-only-no-asset-license' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add view' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('already in the gallery')
    expect(replaceAdminProductMedia).not.toHaveBeenCalled()
  })

  it('accepts a same-origin WebP path only for the selected SKU', async () => {
    render(<MemoryRouter><AdminProductMediaPage /></MemoryRouter>)
    await screen.findByRole('option', { name: /CR-MEDIA-01/ })
    await screen.findByText('No additional gallery views have been recorded for this product.')
    fireEvent.change(screen.getByLabelText(/HTTPS image URL or approved local gallery path/), { target: { value: '/images/products/gallery/CR-MEDIA-01-side.webp' } })
    fireEvent.change(screen.getByLabelText('Alternative text'), { target: { value: 'Side view of the Studio lamp' } })
    fireEvent.change(screen.getByLabelText('Source'), { target: { value: 'Original generated concept view' } })
    fireEvent.change(screen.getByLabelText('License'), { target: { value: 'No third-party media license asserted' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add view' }))
    expect(await screen.findByText('Side view of the Studio lamp')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Save gallery' }))
    await waitFor(() => expect(replaceAdminProductMedia).toHaveBeenCalledWith(product.id, [expect.objectContaining({
      src: '/images/products/gallery/CR-MEDIA-01-side.webp', classification: 'original-generated',
    })]))
  })

  it('keeps an empty gallery ready when the already selected product is reselected', async () => {
    render(<MemoryRouter><AdminProductMediaPage /></MemoryRouter>)
    await screen.findByText('No additional gallery views have been recorded for this product.')
    const addView = screen.getByRole('button', { name: 'Add view' })
    expect(addView).toBeEnabled()

    fireEvent.change(screen.getByLabelText('Product'), { target: { value: product.id } })

    expect(addView).toBeEnabled()
    expect(getAdminProductMedia).toHaveBeenCalledTimes(1)
  })
})
