import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthActionsContext, AuthContext, AuthUserContext } from '../auth-context'
import { CartProvider } from '../cart'
import { ProductDetailPage } from './ProductDetailPage'

const product = {
  id: 'p-1', sku: 'CR-DESK-MAT', name: 'Arc desk mat', slug: 'arc-desk-mat',
  price: 29.5, currency: 'USD', category_id: 'c-1', category_name: 'Workspace', available_quantity: 2,
}
const emptyCart = { cartId: null, itemCount: 0, totalQuantity: 0, subtotal: 0, currency: 'USD', items: [] }
const auth = { user: null, loading: false, login: vi.fn(), register: vi.fn(), rename: vi.fn(), changePassword: vi.fn(), logout: vi.fn() }
const authActions = { logout: vi.fn() }

function json(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

function renderProductDetail() {
  return render(
    <AuthContext.Provider value={auth}>
      <AuthUserContext.Provider value={null}>
        <AuthActionsContext.Provider value={authActions}>
          <CartProvider>
            <MemoryRouter initialEntries={['/products/p-1']}>
              <Routes><Route path="/products/:id" element={<ProductDetailPage />} /></Routes>
            </MemoryRouter>
          </CartProvider>
        </AuthActionsContext.Provider>
      </AuthUserContext.Provider>
    </AuthContext.Provider>,
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('product detail gallery acceptance', () => {
  it('returns focus to the zoom trigger after Escape closes the lightbox', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/products/p-1/media')) return json([])
      if (url.endsWith('/products/p-1/variants')) return json({ groupProductId: 'p-1', configured: false, variants: [] })
      if (url.endsWith('/products/p-1')) return json(product)
      if (url.endsWith('/cart') || url.endsWith('/guest-cart')) return json(emptyCart)
      return json({ content: [], page: 0, size: 5, totalElements: 0, totalPages: 0 })
    }))
    renderProductDetail()

    await screen.findByRole('button', { name: 'View larger image of Arc desk mat' })
    expect(screen.queryByRole('group', { name: 'Product image views' })).not.toBeInTheDocument()
    expect(await screen.findByRole('img', { name: 'Desk mat concept photograph' })).toBeVisible()
    const zoomTrigger = await screen.findByRole('button', { name: 'View larger image of Arc desk mat' })
    zoomTrigger.focus()
    fireEvent.click(zoomTrigger)
    expect(await screen.findByRole('dialog', { name: 'Product image: Arc desk mat' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Close product image' })).toHaveFocus()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Product image: Arc desk mat' })).not.toBeInTheDocument()
    expect(zoomTrigger).toHaveFocus()
  })

  it('returns to the mapped primary image when an additional view fails to load', async () => {
    const additionalView = {
      id: 'media-side', product_id: 'p-1', src: '/images/products/gallery/CR-DESK-MAT-side.webp',
      alt: 'Side view of the desk mat', width: 1254, height: 1254, view: 'side',
      source: 'Synthetic fixture', license: 'fixture-only', classification: 'original-generated', position: 0,
    }
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/products/p-1/media')) return json([additionalView])
      if (url.endsWith('/products/p-1/variants')) return json({ groupProductId: 'p-1', configured: false, variants: [] })
      if (url.endsWith('/products/p-1')) return json(product)
      if (url.endsWith('/cart') || url.endsWith('/guest-cart')) return json(emptyCart)
      return json({ content: [], page: 0, size: 5, totalElements: 0, totalPages: 0 })
    }))
    renderProductDetail()

    fireEvent.click(await screen.findByRole('button', { name: 'Show product image 2 of 2' }))
    const additionalImage = await screen.findByRole('img', { name: 'Side view of the desk mat' })
    fireEvent.error(additionalImage)

    expect(await screen.findByRole('button', { name: 'Show product image 1 of 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('img', { name: 'Desk mat concept photograph' })).toBeVisible()
  })
})
