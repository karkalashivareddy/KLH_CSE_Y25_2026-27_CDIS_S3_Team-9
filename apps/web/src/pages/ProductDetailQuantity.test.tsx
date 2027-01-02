import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthActionsContext, AuthContext, AuthUserContext } from '../auth-context'
import { CartProvider } from '../cart'
import { ProductDetailPage } from './ProductDetailPage'

const product = { id: 'p-1', sku: 'LAMP-1', name: 'Desk lamp', slug: 'desk-lamp', price: 29.5, currency: 'USD', category_id: 'c-1', category_name: 'Lighting', available_quantity: 2 }
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
const auth = { user: null, loading: false, login: vi.fn(), register: vi.fn(), rename: vi.fn(), changePassword: vi.fn(), logout: vi.fn() }
const authActions = { logout: vi.fn() }

function renderProductDetail() {
  render(<AuthContext.Provider value={auth}><AuthUserContext.Provider value={null}><AuthActionsContext.Provider value={authActions}><CartProvider><MemoryRouter initialEntries={['/products/p-1']}><Routes><Route path="/products/:id" element={<ProductDetailPage />} /></Routes></MemoryRouter></CartProvider></AuthActionsContext.Provider></AuthUserContext.Provider></AuthContext.Provider>)
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); localStorage.clear() })

describe('product detail quantity bounds', () => {
  it('keeps typed values within purchase eligibility bounds before cart mutation', async () => {
    const mutations: unknown[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/products/p-1/variants')) return json({ groupProductId: 'p-1', configured: false, variants: [] })
      if (url.endsWith('/products/p-1')) return json(product)
      if ((url.endsWith('/cart/items') || url.endsWith('/guest-cart/items')) && init?.method === 'POST') {
        mutations.push(JSON.parse(String(init.body)))
        return json({ cartId: 'guest-1', itemCount: 1, totalQuantity: 1, subtotal: product.price, currency: 'USD', items: [] })
      }
      if (url.endsWith('/cart') || url.endsWith('/guest-cart')) return json({ cartId: null, itemCount: 0, totalQuantity: 0, subtotal: 0, currency: 'USD', items: [] })
      return json({ content: [], page: 0, size: 5, totalElements: 0, totalPages: 0 })
    }))
    renderProductDetail()

    const quantity = await screen.findByRole('spinbutton', { name: 'Quantity' })
    expect(quantity).toHaveAttribute('type', 'number')
    expect(quantity).toHaveAttribute('inputmode', 'numeric')
    expect(quantity).toHaveAttribute('min', '1')
    expect(quantity).toHaveAttribute('max', String(product.available_quantity))
    expect(quantity).toHaveAttribute('step', '1')
    const comparison = screen.getByRole('button', { name: 'Add to comparison' })
    expect(comparison.closest('.rc-detail-compare')).toBeInTheDocument()
    expect(comparison).toHaveClass('button-secondary')
    const add = screen.getByRole('button', { name: 'Add to bag' })
    const decrease = screen.getByRole('button', { name: 'Decrease quantity' })
    const increase = screen.getByRole('button', { name: 'Increase quantity' })
    expect(quantity).toHaveValue(1)
    expect(decrease).toBeDisabled()
    fireEvent.click(increase)
    expect(quantity).toHaveValue(2)
    expect(increase).toBeDisabled()
    expect(decrease).toBeEnabled()
    fireEvent.click(decrease)
    expect(quantity).toHaveValue(1)
    expect(decrease).toBeDisabled()
    fireEvent.change(quantity, { target: { value: '3' } })
    expect(add).toBeDisabled()
    expect(increase).toBeDisabled()
    fireEvent.change(quantity, { target: { value: '' } })
    expect(add).toBeDisabled()
    fireEvent.change(quantity, { target: { value: '0' } })
    expect(add).toBeDisabled()
    fireEvent.change(quantity, { target: { value: '2' } })
    expect(add).toBeEnabled()
    expect(quantity).toHaveValue(2)
    expect(increase).toBeDisabled()
    expect(mutations).toEqual([])
  })

  it('omits the selector and purchase actions for an unavailable product', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/products/p-1/variants')) return json({ groupProductId: 'p-1', configured: false, variants: [] })
      if (url.endsWith('/products/p-1')) return json({ ...product, available_quantity: 0 })
      return json({ content: [], page: 0, size: 5, totalElements: 0, totalPages: 0 })
    }))
    renderProductDetail()

    expect(await screen.findByText('This item is currently unavailable. The quantity selector and purchase action are unavailable.')).toHaveAttribute('role', 'status')
    expect(screen.getAllByText('Out of stock', { exact: true }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('group', { name: 'Quantity selector' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add to bag' })).not.toBeInTheDocument()
  })

  it('keeps a single-image gallery usable and removes zoom when its only image fails', async () => {
    const mappedProduct = { ...product, sku: 'CR-DESK-MAT', name: 'Arc desk mat' }
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/products/p-1/media')) return json([])
      if (url.endsWith('/products/p-1/variants')) return json({ groupProductId: 'p-1', configured: false, variants: [] })
      if (url.endsWith('/products/p-1')) return json(mappedProduct)
      return json({ content: [], page: 0, size: 5, totalElements: 0, totalPages: 0 })
    }))
    renderProductDetail()

    const image = await screen.findByRole('img', { name: 'Desk mat concept photograph' })
    expect(screen.queryByRole('group', { name: 'Product image views' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'View larger image of Arc desk mat' })).toBeVisible()
    fireEvent.error(image)
    expect(await screen.findByRole('img', { name: /Arc desk mat/ })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'View larger image of Arc desk mat' })).not.toBeInTheDocument()
  })

  it('applies the selected variant stock state and prevents purchase when it is unavailable', async () => {
    const unavailableVariant = { ...product, id: 'p-2', sku: 'LAMP-2', name: 'Desk lamp · Forest', available_quantity: 0 }
    const group = { groupProductId: 'p-1', configured: true, variants: [
      { id: 'p-1', sku: product.sku, name: product.name, price: product.price, currency: product.currency, imageUrl: null, availableQuantity: product.available_quantity, options: { color: 'Oat' } },
      { id: 'p-2', sku: unavailableVariant.sku, name: unavailableVariant.name, price: product.price, currency: product.currency, imageUrl: null, availableQuantity: 0, options: { color: 'Forest' } },
    ] }
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/products/p-1/variants')) return json(group)
      if (url.endsWith('/products/p-2/variants')) return json({ ...group, groupProductId: 'p-1' })
      if (url.endsWith('/products/p-1')) return json(product)
      if (url.endsWith('/products/p-2')) return json(unavailableVariant)
      return json({ content: [], page: 0, size: 5, totalElements: 0, totalPages: 0 })
    }))
    renderProductDetail()

    const unavailableOption = await screen.findByRole('button', { name: /color: Forest.*out of stock/i })
    fireEvent.click(unavailableOption)
    expect(await screen.findByRole('heading', { name: 'Desk lamp · Forest' })).toBeVisible()
    expect(await screen.findByText(/This item is currently unavailable/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Add to bag' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Quantity selector' })).not.toBeInTheDocument()
  })
})
