import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { Cart, Order } from './api'
import { AuthContext } from './auth-context'
import { CartProvider } from './cart'
import { AdminOrdersPage, CheckoutPage, OrderDetailPage, OrderHistoryPage } from './orders'

const order: Order = {
  id: 'order-1', orderNumber: 'CR-ABC123', status: 'CONFIRMED', paymentStatus: 'SUCCEEDED',
  subtotal: 24.7, discountAmount: 0, taxAmount: 0, shippingAmount: 0, totalAmount: 24.7, currency: 'USD',
  createdAt: '2026-11-13T00:00:00Z', updatedAt: '2026-11-13T00:00:00Z',
  items: [{ itemId: 'line-1', productId: 'product-1', sku: 'LAMP-1', productName: 'Desk lamp', unitPrice: 12.35, quantity: 2, lineTotal: 24.7, createdAt: '2026-11-13T00:00:00Z' }],
  history: [],
}
const cart: Cart = {
  cartId: 'c-1', itemCount: 1, totalQuantity: 2, subtotal: 24.7, currency: 'USD',
  items: [{ itemId: 'i-1', productId: 'product-1', sku: 'LAMP-1', name: 'Desk lamp', status: 'ACTIVE', unitPrice: 12.35, currency: 'USD', quantity: 2, lineTotal: 24.7, availableQuantity: 4, productAvailable: true }],
}
const customer = { id: 'u-1', email: 'buyer@example.test', firstName: 'Test', lastName: 'Buyer', roles: ['CUSTOMER' as const] }
const admin = { ...customer, roles: ['ADMIN' as const] }
const auth = (user: typeof customer | typeof admin | null) => ({ user, loading: false, login: vi.fn(), register: vi.fn(), logout: vi.fn() })

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

function renderRoute(path: string, initialEntries: string[], element: ReactNode, user: typeof customer | typeof admin | null = null, withCart = false) {
  const routes = <Routes><Route path={path} element={element} /><Route path="/orders/:id" element={<OrderDetailPage />} /></Routes>
  const tree = <AuthContext.Provider value={auth(user)}>{withCart ? <CartProvider><MemoryRouter initialEntries={initialEntries}>{routes}</MemoryRouter></CartProvider> : <MemoryRouter initialEntries={initialEntries}>{routes}</MemoryRouter>}</AuthContext.Provider>
  return render(tree)
}

describe('customer order history', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('renders persisted order snapshots and links to order detail', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ content: [order], page: 0, size: 20, totalElements: 1, totalPages: 1 }))
    vi.stubGlobal('fetch', fetchMock)
    renderRoute('/orders', ['/orders'], <OrderHistoryPage />)

    expect(await screen.findByText('Desk lamp')).toBeTruthy()
    expect(screen.getByText('CR-ABC123')).toBeTruthy()
    expect(screen.getByText(/Server-recorded status history/)).toBeTruthy()
    expect(screen.getByRole('link', { name: /view order/i }).getAttribute('href')).toBe('/orders/order-1')
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/orders?page=0&size=20', expect.objectContaining({ credentials: 'same-origin' }))
  })

  it('distinguishes loading, empty and unavailable states', async () => {
    let resolveOrders: (value: Response) => void = () => undefined
    const pending = new Promise<Response>((resolve) => { resolveOrders = resolve })
    vi.stubGlobal('fetch', vi.fn(async () => pending))
    renderRoute('/orders', ['/orders'], <OrderHistoryPage />)
    expect(screen.getByTestId('order-history-skeleton')).toBeTruthy()
    await act(async () => { resolveOrders(json({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })); await pending })
    expect(await screen.findByText('No orders yet')).toBeTruthy()

    cleanup()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ message: 'unavailable' }, 503)))
    renderRoute('/orders', ['/orders'], <OrderHistoryPage />)
    expect(await screen.findByText('Orders unavailable')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy()
  })
})

describe('order detail', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('shows real payment status and confirms cancellation with a required reason', async () => {
    let currentOrder: Order = order
    const cancellations: unknown[] = []
    vi.spyOn(window, 'confirm')
    vi.spyOn(window, 'prompt')
    const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/auth/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
      if (url.includes(`/orders/${order.id}/cancel`) && init?.method === 'POST') {
        cancellations.push(JSON.parse(String(init.body)))
        currentOrder = { ...currentOrder, status: 'CANCELLED' }
        return json({})
      }
      if (url.endsWith(`/orders/${order.id}`)) return json(currentOrder)
      return json({})
    })
    vi.stubGlobal('fetch', fetchMock)
    renderRoute('/orders/:id', ['/orders/order-1'], <OrderDetailPage />)
    expect(await screen.findByRole('heading', { name: 'Order details' })).toBeTruthy()
    expect(screen.getByText('Payment succeeded', { exact: true })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel order' }))
    const dialog = screen.getByRole('dialog', { name: 'Confirm order cancellation' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }))
    expect(within(dialog).getByText('A cancellation reason is required.')).toBeTruthy()
    expect(window.confirm).not.toHaveBeenCalled()
    expect(window.prompt).not.toHaveBeenCalled()
    fireEvent.change(within(dialog).getByLabelText('Cancellation reason'), { target: { value: 'Customer changed mind' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }))
    expect(await screen.findByText('Order cancelled. Its inventory reservation was released.')).toBeTruthy()
    expect(cancellations).toEqual([{ reason: 'Customer changed mind' }])
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Cancel order' })).toBeNull())
  })

  it('shows Order not found for a missing order', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ message: 'Order not found' }, 404)))
    renderRoute('/orders/:id', ['/orders/missing'], <OrderDetailPage />)
    expect(await screen.findByText('Order not found')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy()
  })
})

describe('simulated checkout', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('uses one idempotency key per attempt, guards double submit and rotates after failure', async () => {
    const keys: string[] = []
    let attempts = 0
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/auth/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
      if (url === '/api/v1/cart') return json(cart)
      if (url.includes('/checkout')) {
        expect(JSON.parse(String(init?.body)).shippingAddress.line1).toBe('17 Sample Road')
        attempts += 1
        const headers = init?.headers as Record<string, string> | undefined
        keys.push(headers?.['Idempotency-Key'] ?? '')
        return attempts === 1 ? json({ message: 'Insufficient available inventory' }, 409) : json(order)
      }
      if (url.endsWith(`/orders/${order.id}`)) return json(order)
      return json({})
    }))
    renderRoute('/checkout', ['/checkout'], <CheckoutPage />, customer, true)
    expect(await screen.findByRole('heading', { name: 'Review and place order' })).toBeTruthy()
    expect(screen.getByText('Simulated payment: no real charge.')).toBeTruthy()
    expect(screen.getByText('One key per attempt')).toBeTruthy()
    expect(screen.getByText(/A fresh idempotency key is created for each submission/)).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Recipient name'), { target: { value: 'Test Shopper' } })
    fireEvent.change(screen.getByLabelText('Street address'), { target: { value: '17 Sample Road' } })
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Hyderabad' } })
    fireEvent.change(screen.getByLabelText('Postal code'), { target: { value: '500001' } })
    fireEvent.change(screen.getByLabelText('Two-letter country code'), { target: { value: 'IN' } })
    const placeOrder = screen.getByRole('button', { name: /Place order/ })
    await act(async () => {
      placeOrder.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      placeOrder.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Insufficient available inventory')
    expect(alert).toHaveTextContent('Your cart has not been ordered.')
    expect(keys).toHaveLength(1)
    expect(keys[0]).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'Order details' })).toBeTruthy()
    expect(keys).toHaveLength(2)
    expect(keys[1]).not.toBe(keys[0])
  })

  it('offers an honest empty checkout state', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => String(input).includes('/cart') ? json({ ...cart, items: [], itemCount: 0, totalQuantity: 0, subtotal: 0 }) : json({})))
    renderRoute('/checkout', ['/checkout'], <CheckoutPage />, customer, true)
    expect(await screen.findByText('Nothing to check out')).toBeTruthy()
  })
})

describe('admin order management', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('restores URL filters and requires a dialog reason before cancellation', async () => {
    const transitions: unknown[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/auth/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
      if (url.includes('/admin/orders/summary')) return json({ totalOrders: 3, byStatus: { CONFIRMED: 2 } })
      if (url.includes('/admin/orders/order-1/status')) {
        transitions.push(JSON.parse(String(init?.body)))
        return json(order)
      }
      if (url.includes('/admin/orders')) return json({ content: [order], page: 1, size: 20, totalElements: 1, totalPages: 2 })
      return json({})
    }))
    const { container } = render(<AuthContext.Provider value={auth(admin)}><MemoryRouter initialEntries={['/admin/orders?status=CONFIRMED&q=lamp&page=1']}><AdminOrdersPage /></MemoryRouter></AuthContext.Provider>)
    expect(await screen.findByText('CR-ABC123')).toBeTruthy()
    expect(screen.getByText('Total orders')).toBeTruthy()
    const url = String(vi.mocked(fetch).mock.calls.find(([input]) => String(input).includes('/admin/orders?'))?.[0] ?? '')
    expect(url).toContain('status=CONFIRMED')
    expect(url).toContain('q=lamp')
    expect(url).toContain('page=1')
    expect((container.querySelector('#admin-order-q') as HTMLInputElement).value).toBe('lamp')
    expect((container.querySelector('#admin-order-status') as HTMLSelectElement).value).toBe('CONFIRMED')

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    const dialog = screen.getByRole('dialog', { name: 'Confirm order status change' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }))
    expect(within(dialog).getByText('A cancellation reason is required.')).toBeTruthy()
    fireEvent.change(within(dialog).getByLabelText('Cancellation reason'), { target: { value: 'Duplicate order' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel order' }))
    await waitFor(() => expect(transitions).toEqual([{ status: 'CANCELLED', reason: 'Duplicate order' }]))
  })
})
