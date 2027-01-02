import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { Cart, Order } from './api'
import { AuthContext } from './auth-context'
import { CartProvider } from './cart'
import { AdminOrderDetailPage, AdminOrdersPage, GuestOrderAccessPage, OrderDetailPage, OrderHistoryPage } from './orders'
import { CheckoutPage } from './checkout'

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
const auth = (user: typeof customer | typeof admin | null) => ({ user, loading: false, login: vi.fn(), register: vi.fn(), rename: vi.fn(), changePassword: vi.fn(), logout: vi.fn() })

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

describe('checkout loading state', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('shows checkout context while cart validation is pending, without suggesting an order exists', async () => {
    const pending = new Promise<Response>(() => undefined)
    vi.stubGlobal('fetch', vi.fn(() => pending))
    renderRoute('/checkout', ['/checkout'], <CheckoutPage />, customer, true)
    expect(await screen.findByTestId('checkout-loading')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Checkout' })).toBeTruthy()
    expect(screen.getByRole('status')).toHaveTextContent('Checking your account and current cart before continuing')
    expect(screen.queryByText(/payment succeeded/i)).toBeNull()
    expect(screen.getByTestId('checkout-skeleton')).toBeTruthy()
  })
})

describe('order detail', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it.each(['SHIPPED', 'DELIVERED'] as const)('shows persisted carrier, tracking number and state for %s orders', async (status) => {
    const shipment = { id: 'shipment-1', orderId: order.id, carrierCode: 'CLOUDRESILIENCE-SIM', trackingNumber: 'CRS-ABCD12345678', state: 'IN_TRANSIT', createdAt: order.createdAt, events: [] }
    const fetchMock = vi.fn(async (input: unknown) => {
      const url = String(input)
      if (url.endsWith(`/orders/${order.id}/tracking`)) return json(shipment)
      if (url.endsWith(`/orders/${order.id}`)) return json({ ...order, status })
      return json({})
    })
    vi.stubGlobal('fetch', fetchMock)
    renderRoute('/orders/:id', [`/orders/${order.id}`], <OrderDetailPage />, customer)

    await screen.findByText('CRS-ABCD12345678')
    const tracking = screen.getByRole('region', { name: 'Shipment tracking' })
    expect(tracking).toHaveTextContent('CRS-ABCD12345678')
    expect(tracking).toHaveTextContent('CLOUDRESILIENCE-SIM')
    expect(tracking).toHaveTextContent('in transit')
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith(`/orders/${order.id}/tracking`))).toBe(true)
  })

  it('does not claim shipment tracking for an order that has not shipped', async () => {
    const fetchMock = vi.fn(async (input: unknown) => String(input).endsWith(`/orders/${order.id}`) ? json({ ...order, status: 'PROCESSING' }) : json({}))
    vi.stubGlobal('fetch', fetchMock)
    renderRoute('/orders/:id', [`/orders/${order.id}`], <OrderDetailPage />, customer)

    expect(await screen.findByRole('heading', { name: 'Order details' })).toBeVisible()
    expect(screen.queryByRole('region', { name: 'Shipment tracking' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith(`/orders/${order.id}/tracking`))).toBe(false)
  })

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
    expect(screen.getByText('Delivery method was not recorded for this historical order.')).toBeTruthy()
    const discountRow = screen.getByText('Discount').closest('div')
    expect(discountRow).toHaveTextContent('$0.00')
    expect(discountRow).not.toHaveTextContent('−')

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

  it('submits an eligible partial return request with an idempotency key', async () => {
    const delivered = { ...order, status: 'DELIVERED' as const }
    const posted: Array<{ init?: RequestInit; url: string }> = []
    const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith(`/orders/${order.id}`) && !url.includes('/returns/')) return json(delivered)
      if (url === '/api/v1/account/returns' && !init?.method) return json([])
      if (url.endsWith('/auth/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
      if (url.endsWith(`/account/returns/orders/${order.id}`) && init?.method === 'POST') {
        posted.push({ url, init })
        return json({ id: 'return-1', orderId: order.id, orderNumber: order.orderNumber, currency: order.currency,
          status: 'REQUESTED', reason: 'Changed mind', resolutionReason: null, requestedAt: '2026-12-01T00:00:00Z',
          items: [{ orderItemId: 'line-1', sku: 'LAMP-1', productName: 'Desk lamp', quantity: 1, refundAmount: 0 }], refundAmount: 0, history: [] })
      }
      return json({ message: `Unexpected request: ${url}` }, 404)
    })
    vi.stubGlobal('fetch', fetchMock)
    renderRoute('/orders/:id', ['/orders/order-1'], <OrderDetailPage />, customer)
    expect(await screen.findByRole('heading', { name: 'Returns' })).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Return quantity for Desk lamp'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Reason for return'), { target: { value: 'Changed mind' } })
    fireEvent.click(screen.getByRole('button', { name: 'Request return' }))
    expect(await screen.findByText('Your return request was sent. The status shown here will update after review.')).toBeTruthy()
    expect(posted).toHaveLength(1)
    expect(posted[0].init?.headers).toMatchObject({ 'Idempotency-Key': expect.any(String), 'X-XSRF-TOKEN': 'csrf-token' })
    expect(JSON.parse(String(posted[0].init?.body))).toEqual({ reason: 'Changed mind', items: [{ orderItemId: 'line-1', quantity: 1 }] })
  })
})

describe('simulated checkout', () => {
  afterEach(() => { cleanup(); localStorage.clear(); sessionStorage.clear(); vi.unstubAllGlobals() })

  it('uses one idempotency key per attempt, guards double submit and only rotates on explicit new attempt', async () => {
    const keys: string[] = []
    let firstKey = ''
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/auth/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
      if (url === '/api/v1/cart') return json(cart)
      if (url.includes('/checkout')) {
        expect(JSON.parse(String(init?.body)).shippingAddress.line1).toBe('17 Sample Road')
        const headers = init?.headers as Record<string, string> | undefined
        const key = headers?.['Idempotency-Key'] ?? ''
        keys.push(key)
        if (!firstKey) firstKey = key
        return key === firstKey ? json({ message: 'Insufficient available inventory' }, 409) : json(order)
      }
      if (url.endsWith(`/orders/${order.id}`)) return json(order)
      return json({})
    }))
    renderRoute('/checkout', ['/checkout'], <CheckoutPage />, customer, true)
    expect(await screen.findByRole('heading', { name: 'Review and place order' })).toBeTruthy()
    expect(screen.getByText('Simulated payment: no real charge.')).toBeTruthy()
    expect(screen.getByText('Duplicate-safe retry')).toBeTruthy()
    expect(screen.getByText(/Retry reuses the same key/)).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Recipient name'), { target: { value: 'Test Shopper' } })
    fireEvent.change(screen.getByLabelText('Street address'), { target: { value: '17 Sample Road' } })
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Hyderabad' } })
    fireEvent.change(screen.getByLabelText('Postal code'), { target: { value: '500001' } })
    fireEvent.change(screen.getByLabelText('Two-letter country code'), { target: { value: 'IN' } })
    fireEvent.click(screen.getByLabelText(/Standard delivery \(demo\)/))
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

    fireEvent.click(screen.getByRole('button', { name: 'Retry same attempt' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Insufficient available inventory')
    expect(keys).toHaveLength(2)
    expect(keys[1]).toBe(keys[0])

    fireEvent.click(screen.getByRole('button', { name: 'Start new attempt' }))
    fireEvent.click(screen.getByRole('button', { name: /Place order/ }))
    expect(await screen.findByRole('heading', { name: 'Order details' })).toBeTruthy()
    expect(keys).toHaveLength(3)
    expect(keys[2]).not.toBe(keys[0])
  })

  it('allows guest checkout with server-owned cart contents and gives an order access code', async () => {
    const accessToken = 'a'.repeat(43)
    const emptyCart = { ...cart, cartId: 'guest-c-1', items: [], itemCount: 0, totalQuantity: 0, subtotal: 0 }
    const calls: Array<{ url: string; init?: RequestInit }> = []
    localStorage.setItem('cr-guest-cart', '1')
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      calls.push({ url, init })
      if (url.includes('/auth/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
      if (url === '/api/v1/guest-cart') return json(calls.some((call) => call.url === '/api/v1/guest-checkout') ? emptyCart : cart)
      if (url === '/api/v1/guest-checkout') return json({ order: { ...order, guestEmail: 'guest@example.test' }, accessToken })
      return json({})
    }))
    const routes = <Routes><Route path="/checkout" element={<CheckoutPage />} /><Route path="/guest-order" element={<GuestOrderAccessPage />} /></Routes>
    render(<AuthContext.Provider value={auth(null)}><CartProvider><MemoryRouter initialEntries={['/checkout']}>{routes}</MemoryRouter></CartProvider></AuthContext.Provider>)
    expect(await screen.findByTestId('guest-checkout-note')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Email for order updates'), { target: { value: 'guest@example.test' } })
    fireEvent.change(screen.getByLabelText('Recipient name'), { target: { value: 'Guest Shopper' } })
    fireEvent.change(screen.getByLabelText('Street address'), { target: { value: '17 Sample Road' } })
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Hyderabad' } })
    fireEvent.change(screen.getByLabelText('Postal code'), { target: { value: '500001' } })
    fireEvent.change(screen.getByLabelText('Two-letter country code'), { target: { value: 'IN' } })
    fireEvent.click(screen.getByLabelText(/Standard delivery \(demo\)/))
    fireEvent.click(screen.getByRole('button', { name: /Place order/ }))
    expect(await screen.findByRole('heading', { name: 'Your order is confirmed' })).toBeTruthy()
    expect(screen.getByLabelText('Private order access code')).toHaveValue(accessToken)
    const post = calls.find((call) => call.url === '/api/v1/guest-checkout')
    expect(JSON.parse(String(post?.init?.body))).toEqual({ email: 'guest@example.test', shippingAddress: expect.objectContaining({ recipient: 'Guest Shopper', countryCode: 'IN' }), deliveryMethod: 'STANDARD_DEMO', couponCode: null })
    expect(JSON.parse(String(post?.init?.body))).not.toHaveProperty('items')
    expect(sessionStorage.getItem('cr-guest-order-access')).toBe(accessToken)
  })

  it('retrieves a guest order through a token POST without placing the token in the URL', async () => {
    const accessToken = 'b'.repeat(43)
    const calls: Array<{ input: unknown; init?: RequestInit }> = []
    const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
      calls.push({ input, init })
      if (String(input).includes('/auth/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
      return json(order)
    })
    vi.stubGlobal('fetch', fetchMock)
    sessionStorage.setItem('cr-guest-order-access', accessToken)
    renderRoute('/guest-order', ['/guest-order'], <GuestOrderAccessPage />)
    expect(await screen.findByRole('heading', { name: 'Your order is confirmed' })).toBeTruthy()
    const accessRequest = calls.find(({ input }) => String(input).includes('/guest-orders/access'))
    expect(String(accessRequest?.input)).toBe('/api/v1/guest-orders/access')
    expect(JSON.parse(String(accessRequest?.init?.body))).toEqual({ accessToken })
    expect(calls.every(({ input }) => !String(input).includes(accessToken))).toBe(true)
  })

  it('offers an honest empty checkout state', async () => {
    const fetchMock = vi.fn(async (input: unknown) => String(input).includes('/cart') ? json({ ...cart, items: [], itemCount: 0, totalQuantity: 0, subtotal: 0 }) : json({}))
    vi.stubGlobal('fetch', fetchMock)
    renderRoute('/checkout', ['/checkout'], <CheckoutPage />, customer, true)
    expect(await screen.findByText('Nothing to check out')).toBeTruthy()
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/account/addresses'))).toBe(false)
  })

  it('checks a first-visit guest cart before rendering the empty checkout state', async () => {
    let resolveCart!: (response: Response) => void
    const pending = new Promise<Response>((resolve) => { resolveCart = resolve })
    const fetchMock = vi.fn((input: unknown) => String(input) === '/api/v1/guest-cart' ? pending : Promise.resolve(json({})))
    vi.stubGlobal('fetch', fetchMock)
    localStorage.removeItem('cr-guest-cart')
    render(<AuthContext.Provider value={auth(null)}><CartProvider><MemoryRouter initialEntries={['/checkout']}>
      <Routes><Route path="/checkout" element={<CheckoutPage />} /></Routes>
    </MemoryRouter></CartProvider></AuthContext.Provider>)

    expect(await screen.findByTestId('checkout-loading')).toBeTruthy()
    expect(screen.queryByTestId('checkout-empty')).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/guest-cart', expect.objectContaining({ credentials: 'same-origin' }))
    await act(async () => resolveCart(json({ ...cart, cartId: null, items: [], itemCount: 0, totalQuantity: 0, subtotal: 0 })))
    expect(await screen.findByTestId('checkout-empty')).toBeTruthy()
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

  it('records picking and packing through the persisted fulfillment API', async () => {
    const requests: Array<{ url: string; body?: string }> = []
    const processing = { ...order, status: 'PROCESSING' as const }
    const allocated = { id: 'ship-1', orderId: order.id, carrierCode: 'CLOUDRESILIENCE-SIM', trackingNumber: 'CRS-ABCD12345678', state: 'ALLOCATED', createdAt: order.createdAt, events: [] }
    const picked = { ...allocated, state: 'PICKED', events: [{ id: 'event-1', eventKey: 'event-key', state: 'PICKED', description: 'Items picked.', location: 'Warehouse', occurredAt: order.createdAt }] }
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      requests.push({ url, body: init?.body ? String(init.body) : undefined })
      if (url.includes('/auth/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
      if (url.endsWith(`/admin/orders/${order.id}/fulfillment`) && init?.method === 'POST') return json(allocated, 201)
      if (url.endsWith(`/admin/orders/${order.id}/fulfillment`) && !init?.method) return json({}, 404)
      if (url.endsWith(`/admin/orders/${order.id}/fulfillment/events`)) return json(picked)
      if (url.endsWith(`/admin/orders/${order.id}`)) return json(processing)
      return json({})
    }))
    render(<AuthContext.Provider value={auth(admin)}><MemoryRouter initialEntries={[`/admin/orders/${order.id}`]}>
      <Routes><Route path="/admin/orders/:id" element={<AdminOrderDetailPage />} /></Routes>
    </MemoryRouter></AuthContext.Provider>)

    fireEvent.click(await screen.findByRole('button', { name: 'Start picking and packing' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Record picked' }))
    expect(await screen.findByText('CRS-ABCD12345678')).toBeTruthy()
    expect(requests.some((request) => request.url.endsWith(`/admin/orders/${order.id}/fulfillment/events`) && JSON.parse(request.body ?? '{}').state === 'PICKED')).toBe(true)
    expect(within(screen.getByRole('list', { name: 'Persisted carrier events' })).getByRole('listitem')).toHaveTextContent('Items picked.')
  })
})
