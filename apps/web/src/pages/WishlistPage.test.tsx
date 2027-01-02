import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthContext, AuthUserContext } from '../auth-context'
import { CartProvider } from '../cart'
import { wishlistStorageKey } from '../lib/wishlist'
import { WishlistPage } from './WishlistPage'

const customer = { id: 'customer-1', email: 'customer@example.test', firstName: 'Ada', lastName: 'Lovelace', roles: ['CUSTOMER' as const] }
const product = { id: 'product-1', sku: 'LAMP-1', name: 'Desk lamp', slug: 'desk-lamp', short_description: 'A considered desk lamp.', description: 'Desk lamp', price: 29.5, currency: 'USD', category_id: 'category-1', category_name: 'Lighting', status: 'ACTIVE', available_quantity: 3 }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const auth = { user: customer, loading: false, login: vi.fn(), register: vi.fn(), rename: vi.fn(), changePassword: vi.fn(), logout: vi.fn() }

afterEach(() => { cleanup(); vi.unstubAllGlobals(); localStorage.clear() })

describe('customer wishlist', () => {
  it('renders locally saved product snapshots when wishlist sync is unsupported', async () => {
    localStorage.setItem(wishlistStorageKey(customer.id, product.id), 'true')
    const calls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      calls.push(url)
      if (url.endsWith('/products/product-1')) return json(product)
      if (url.includes('/wishlist')) return json({ message: 'Wishlist service unavailable on this runtime.' }, 403)
      return json({ cartId: null, itemCount: 0, totalQuantity: 0, subtotal: 0, currency: 'USD', items: [] })
    }))
    render(<AuthContext.Provider value={auth}><AuthUserContext.Provider value={customer}><CartProvider><MemoryRouter><WishlistPage /></MemoryRouter></CartProvider></AuthUserContext.Provider></AuthContext.Provider>)

    expect(await screen.findByRole('link', { name: 'Desk lamp' })).toHaveAttribute('href', '/products/product-1')
    expect(screen.getByText('$29.50')).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent('Selections stay on this browser')
    expect(calls.some((url) => url.endsWith('/products/product-1'))).toBe(true)
    expect(screen.queryByText('Saved products could not be loaded. Please retry.')).not.toBeInTheDocument()
  })
})
