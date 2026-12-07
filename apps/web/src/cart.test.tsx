import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { Cart } from './api'
import { AuthContext } from './auth-context'
import { CartPage, CartProvider } from './cart'

const customer = { id: 'u-1', email: 'buyer@example.test', firstName: 'Test', lastName: 'Buyer', roles: ['CUSTOMER' as const] }
const cart: Cart = { cartId: 'c-1', itemCount: 1, totalQuantity: 2, subtotal: 25, currency: 'USD', items: [
  { itemId: 'i-1', productId: 'p-1', sku: 'ITEM-1', name: 'Desk lamp', status: 'ACTIVE', unitPrice: 12.5, currency: 'USD', quantity: 2, lineTotal: 25, availableQuantity: 1, productAvailable: true },
] }
const emptyCart: Cart = { cartId: null, itemCount: 0, totalQuantity: 0, subtotal: 0, currency: 'USD', items: [] }

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

function mountCart() {
  const auth = { user: customer, loading: false, login: vi.fn(), register: vi.fn(), rename: vi.fn(), changePassword: vi.fn(), logout: vi.fn() }
  return render(<AuthContext.Provider value={auth}><CartProvider><MemoryRouter initialEntries={['/cart']}><Routes><Route path="/cart" element={<CartPage />} /></Routes></MemoryRouter></CartProvider></AuthContext.Provider>)
}

function mountGuestCart() {
  localStorage.setItem('cr-guest-cart', '1')
  const auth = { user: null, loading: false, login: vi.fn(), register: vi.fn(), rename: vi.fn(), changePassword: vi.fn(), logout: vi.fn() }
  return render(<AuthContext.Provider value={auth}><CartProvider><MemoryRouter initialEntries={['/cart']}><Routes><Route path="/cart" element={<CartPage />} /></Routes></MemoryRouter></CartProvider></AuthContext.Provider>)
}

function mountFirstVisitGuestCart() {
  localStorage.removeItem('cr-guest-cart')
  const auth = { user: null, loading: false, login: vi.fn(), register: vi.fn(), rename: vi.fn(), changePassword: vi.fn(), logout: vi.fn() }
  return render(<AuthContext.Provider value={auth}><CartProvider><MemoryRouter initialEntries={['/cart']}><Routes><Route path="/cart" element={<CartPage />} /></Routes></MemoryRouter></CartProvider></AuthContext.Provider>)
}

describe('customer cart page', () => {
  afterEach(() => {
    cleanup()
    localStorage.clear()
    sessionStorage.clear()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => true })
  })

  it('loads real cart data, shows availability warning and current subtotal', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(cart))
    vi.stubGlobal('fetch', fetchMock)
    mountCart()
    expect(await screen.findByText('Desk lamp')).toBeTruthy()
    expect(screen.getAllByText('$25.00')).toHaveLength(2)
    expect(screen.getByText(/Quantity exceeds current availability/)).toBeTruthy()
    expect(screen.getByText('Availability and price will be checked again at checkout. Adding items does not reserve stock.')).toBeTruthy()
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/cart')
  })

  it('shows an accurate cart heading while the cart API is still pending', async () => {
    const pending = new Promise<Response>(() => undefined)
    vi.stubGlobal('fetch', vi.fn(() => pending))
    mountCart()
    expect(await screen.findByTestId('cart-loading')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Your shopping cart' })).toBeTruthy()
    expect(screen.getByRole('status')).toHaveTextContent('Checking your cart and current availability')
    expect(screen.getByTestId('cart-skeleton')).toBeTruthy()
  })

  it('lets a guest continue directly to the server-backed guest checkout', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(cart))
    vi.stubGlobal('fetch', fetchMock)
    mountGuestCart()
    expect(await screen.findByText('Desk lamp')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Continue to checkout' })).toHaveAttribute('href', '/checkout')
    expect(screen.queryByRole('link', { name: 'Sign in to check out' })).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/guest-cart', expect.objectContaining({ credentials: 'same-origin' }))
  })

  it('does not show an empty guest cart until the server confirms the first-visit cart', async () => {
    let resolveCart!: (response: Response) => void
    const pending = new Promise<Response>((resolve) => { resolveCart = resolve })
    const fetchMock = vi.fn(() => pending)
    vi.stubGlobal('fetch', fetchMock)
    mountFirstVisitGuestCart()
    expect(await screen.findByTestId('cart-loading')).toBeTruthy()
    expect(screen.queryByTestId('cart-empty')).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/guest-cart', expect.objectContaining({ credentials: 'same-origin' }))
    await act(async () => resolveCart(json(emptyCart)))
    expect(await screen.findByTestId('cart-empty')).toBeTruthy()
  })

  it('checks the guest cart in parallel with the initial session lookup without exposing it early', async () => {
    let resolveCart!: (response: Response) => void
    const pending = new Promise<Response>((resolve) => { resolveCart = resolve })
    const fetchMock = vi.fn(() => pending)
    vi.stubGlobal('fetch', fetchMock)
    const actions = { login: vi.fn(), register: vi.fn(), rename: vi.fn(), changePassword: vi.fn(), logout: vi.fn() }
    const auth = { user: null, loading: true, ...actions }
    const view = render(<AuthContext.Provider value={auth}><CartProvider prefetchGuestWhileAuth><MemoryRouter initialEntries={['/cart']}><Routes><Route path="/cart" element={<CartPage />} /></Routes></MemoryRouter></CartProvider></AuthContext.Provider>)

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/v1/guest-cart', expect.objectContaining({ credentials: 'same-origin' })))
    expect(screen.getByTestId('cart-loading')).toBeTruthy()
    expect(screen.queryByTestId('cart-empty')).toBeNull()

    view.rerender(<AuthContext.Provider value={{ user: null, loading: false, ...actions }}><CartProvider prefetchGuestWhileAuth><MemoryRouter initialEntries={['/cart']}><Routes><Route path="/cart" element={<CartPage />} /></Routes></MemoryRouter></CartProvider></AuthContext.Provider>)
    expect(screen.queryByTestId('cart-empty')).toBeNull()
    await act(async () => resolveCart(json(emptyCart)))
    expect(await screen.findByTestId('cart-empty')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does not expose a prefetched guest cart when session lookup resolves to a customer', async () => {
    let resolveGuestCart!: (response: Response) => void
    const guestRequest = new Promise<Response>((resolve) => { resolveGuestCart = resolve })
    const guestOnlyCart: Cart = { ...cart, items: [{ ...cart.items[0], name: 'Guest-only item' }] }
    const fetchMock = vi.fn((input: RequestInfo | URL) => String(input) === '/api/v1/guest-cart' ? guestRequest : Promise.resolve(json(cart)))
    vi.stubGlobal('fetch', fetchMock)
    const actions = { login: vi.fn(), register: vi.fn(), rename: vi.fn(), changePassword: vi.fn(), logout: vi.fn() }
    const view = render(<AuthContext.Provider value={{ user: null, loading: true, ...actions }}><CartProvider prefetchGuestWhileAuth><MemoryRouter initialEntries={['/cart']}><Routes><Route path="/cart" element={<CartPage />} /></Routes></MemoryRouter></CartProvider></AuthContext.Provider>)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/v1/guest-cart', expect.objectContaining({ credentials: 'same-origin' })))

    view.rerender(<AuthContext.Provider value={{ user: customer, loading: false, ...actions }}><CartProvider prefetchGuestWhileAuth><MemoryRouter initialEntries={['/cart']}><Routes><Route path="/cart" element={<CartPage />} /></Routes></MemoryRouter></CartProvider></AuthContext.Provider>)
    expect(await screen.findByText('Desk lamp')).toBeTruthy()
    await act(async () => resolveGuestCart(json(guestOnlyCart)))
    expect(screen.queryByText('Guest-only item')).toBeNull()
    expect(screen.getByText('Desk lamp')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/cart', expect.objectContaining({ credentials: 'same-origin' }))
  })

  it('commits quantities only on blur or Enter and announces the new count politely', async () => {
    const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/auth/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
      if (url === '/api/v1/cart') return json(cart)
      if (url.includes('/cart/items/i-1') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body)) as { quantity: number }
        const quantity = body.quantity
        return json({ ...cart, totalQuantity: quantity, subtotal: quantity * 12.5, items: [{ ...cart.items[0], quantity, lineTotal: quantity * 12.5 }] })
      }
      return json(emptyCart)
    })
    vi.stubGlobal('fetch', fetchMock)
    mountCart()
    const input = await screen.findByLabelText('Quantity for Desk lamp')
    expect(screen.getByText(/Live API cart · no stock reserved/)).toBeTruthy()
    fireEvent.change(input, { target: { value: '4' } })
    expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === 'PATCH')).toBe(false)
    fireEvent.blur(input)
    await waitFor(() => expect(screen.getAllByText('$50.00')).toHaveLength(2))
    const patchCall = fetchMock.mock.calls.find(([url, init]) => String(url).includes('/cart/items/i-1') && (init as RequestInit | undefined)?.method === 'PATCH')
    expect(patchCall?.[1]).toMatchObject({ method: 'PATCH', headers: expect.objectContaining({ 'X-XSRF-TOKEN': 'csrf-token' }) })
    await waitFor(() => expect(screen.getByTestId('cart-announcement')).toHaveTextContent('Cart updated. 4 items in your cart.'))

    fireEvent.change(input, { target: { value: '3' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(screen.getAllByText('$37.50')).toHaveLength(2))
    await waitFor(() => expect(screen.getByTestId('cart-announcement')).toHaveTextContent('Cart updated. 3 items in your cart.'))
  })

  it('requires an accessible dialog before clearing the cart', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm')
    const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/auth/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
      if (url === '/api/v1/cart' && !init?.method) return json(cart)
      if (url.includes('/cart/items') && init?.method === 'DELETE') return json(emptyCart)
      return json({})
    })
    vi.stubGlobal('fetch', fetchMock)
    mountCart()
    fireEvent.click(await screen.findByRole('button', { name: 'Clear cart' }))
    const dialog = screen.getByRole('dialog', { name: 'Clear cart confirmation' })
    expect(within(dialog).getByText('Remove every item from your cart?')).toBeTruthy()
    expect(confirmSpy).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Clear cart' }))
    expect(await screen.findByText('Your cart is empty')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Explore products' })).toBeTruthy()
  })

  it('clears cached cart data after a logout event', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(cart))
    vi.stubGlobal('fetch', fetchMock)
    mountCart()
    expect(await screen.findByText('Desk lamp')).toBeTruthy()
    window.dispatchEvent(new Event('cloudresilience:logout'))
    expect(await screen.findByText('Your cart is empty')).toBeTruthy()
  })

  it('offers a retry when the persisted cart endpoint is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ message: 'unavailable' }, 503)))
    mountCart()
    expect(await screen.findByText('Cart unavailable')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy()
  })

  it('shows an offline banner rather than pretending the cart is current', async () => {
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => false })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ message: 'offline' }, 503)))
    mountCart()
    expect(await screen.findByTestId('offline-notice')).toBeTruthy()
    expect(screen.getByText('Cart unavailable')).toBeTruthy()
  })
})
