import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { AuthProvider } from './auth'
import { useAuth, useAuthUser } from './auth-context'

const customer = { id: 'customer-id', email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace', roles: ['CUSTOMER'] }
const response = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), {
  status,
  headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('authentication UI', () => {
  it('does not rerender identity-only catalog consumers when an anonymous session finishes loading', async () => {
    let finishSession!: (response: Response) => void
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => { finishSession = resolve }))
    vi.stubGlobal('fetch', fetchMock)
    let renders = 0
    function IdentityConsumer() {
      useAuthUser()
      renders += 1
      return null
    }
    function SessionStatus() {
      const { loading } = useAuth()
      return <span>{loading ? 'loading' : 'ready'}</span>
    }

    render(<AuthProvider><><IdentityConsumer /><SessionStatus /></></AuthProvider>)
    expect(renders).toBe(1)
    await act(async () => {
      finishSession(response(401, { message: 'Authentication required' }))
    })
    expect(await screen.findByText('ready')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(renders).toBe(1)
  })

  it('checks the initial session once when StrictMode replays effects', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => Promise.resolve(String(input).endsWith('/auth/me')
      ? response(401, { message: 'Authentication required' })
      : response(200, { status: 'UP' })))
    vi.stubGlobal('fetch', fetchMock)
    render(<StrictMode><MemoryRouter initialEntries={['/account']}><App /></MemoryRouter></StrictMode>)

    // AuthRoutes is lazy-loaded; under a full parallel suite its chunk can take longer than the default 1s query timeout.
    expect(await screen.findByRole('heading', { name: 'Sign in' }, { timeout: 5000 })).toBeVisible()
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/me'))).toHaveLength(1)
  })

  it('registers a customer and directs them to sign in without claiming a session', async () => {
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>((input) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) return Promise.resolve(response(401, { message: 'Authentication required' }))
      if (url.endsWith('/auth/csrf')) return Promise.resolve(response(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf' }))
      if (url.endsWith('/auth/register')) return Promise.resolve(response(201, customer))
      return Promise.resolve(response(200, { status: 'UP' }))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<MemoryRouter initialEntries={['/register']}><App /></MemoryRouter>)

    fireEvent.change(await screen.findByLabelText('First name'), { target: { value: 'Ada' } })
    fireEvent.change(await screen.findByLabelText('Last name'), { target: { value: 'Lovelace' } })
    fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'ada@example.com' } })
    fireEvent.change(await screen.findByLabelText('Password'), { target: { value: 'a-unique-long-passphrase' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Create account' }))

    // Lazy auth route and CSRF request can exceed the default one-second query
    // timeout during the full suite; the same status and API assertions remain.
    expect(await screen.findByRole('status', undefined, { timeout: 5000 })).toHaveTextContent('Account created. Sign in to continue.')
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/auth/register'))).toBe(true)
  })

  it('shows a real authentication failure and a loading state while signing in', async () => {
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>((input) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) return Promise.resolve(response(401, { message: 'Authentication required' }))
      if (url.endsWith('/auth/csrf')) return Promise.resolve(response(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf' }))
      if (url.endsWith('/auth/login')) return Promise.resolve(response(401, { message: 'Invalid email or password' }))
      return Promise.resolve(response(200, { status: 'UP' }))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<MemoryRouter initialEntries={['/login']}><App /></MemoryRouter>)

    fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'ada@example.com' } })
    fireEvent.change(await screen.findByLabelText('Password'), { target: { value: 'incorrect-passphrase' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password was not accepted.')
    expect(fetchMock.mock.calls.find(([url]) => String(url).endsWith('/auth/login'))?.[1]).toEqual(expect.objectContaining({ method: 'POST', credentials: 'same-origin' }))
  })

  it('disables sign in while the server request is still pending', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) return Promise.resolve(response(401, { message: 'Authentication required' }))
      if (url.endsWith('/auth/csrf')) return Promise.resolve(response(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf' }))
      if (url.endsWith('/auth/login')) return new Promise<Response>(() => undefined)
      return Promise.resolve(response(200, { status: 'UP' }))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<MemoryRouter initialEntries={['/login']}><App /></MemoryRouter>)

    fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'ada@example.com' } })
    fireEvent.change(await screen.findByLabelText('Password'), { target: { value: 'a-unique-long-passphrase' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('button', { name: 'Signing in…' })).toBeDisabled()
  })

  it('loads an authenticated profile and ends the server session on logout', async () => {
    let authenticated = false
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) return Promise.resolve(authenticated ? response(200, customer) : response(401, { message: 'Authentication required' }))
      if (url.endsWith('/auth/csrf')) return Promise.resolve(response(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf' }))
      if (url.endsWith('/auth/login')) { authenticated = true; return Promise.resolve(response(200, customer)) }
      if (url.endsWith('/auth/logout')) { authenticated = false; return Promise.resolve(response(204)) }
      return Promise.resolve(response(200, { status: 'UP' }))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<MemoryRouter initialEntries={['/login']}><App /></MemoryRouter>)

    fireEvent.change(await screen.findByLabelText('Email'), { target: { value: customer.email } })
    fireEvent.change(await screen.findByLabelText('Password'), { target: { value: 'a-unique-long-passphrase' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }))
    const profile = await screen.findByTestId('account-page', undefined, { timeout: 5000 })
    expect(within(profile).getAllByText('Ada Lovelace').length).toBeGreaterThan(0)
    expect(within(profile).getAllByText('ada@example.com').length).toBeGreaterThan(0)
    expect(within(profile).getByRole('link', { name: /order history/i })).toHaveAttribute('href', '/orders')
    fireEvent.click(within(profile).getByRole('button', { name: 'Sign out' }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument())
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/auth/logout'))).toBe(true)
  })

  it('does not show the protected admin page to a customer', async () => {
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => String(input).endsWith('/auth/me')
      ? Promise.resolve(response(200, customer))
      : Promise.resolve(response(200, { status: 'UP' }))))
    render(<MemoryRouter initialEntries={['/admin']}><App /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Your account does not have administrator access.')
  })

  it('redirects an anonymous user from the protected account route', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => String(input).endsWith('/auth/me')
      ? Promise.resolve(response(401, { message: 'Authentication required' }))
      : Promise.resolve(response(200, { status: 'UP' }))))
    render(<MemoryRouter initialEntries={['/account']}><App /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /make room\s*for focus/i })).toBeInTheDocument()
  })

  it('shows the signed-in customer profile and working shopping links', async () => {
    const longEmail = 'cloudresilience-account-695ea5c8-a81d-4ee2-a6d6-cd2b98dedc0b@example.test'
    const account = { ...customer, email: longEmail }
    const requests: string[] = []
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      requests.push(url)
      if (url.endsWith('/auth/me')) return Promise.resolve(response(200, account))
      if (url.endsWith('/cart')) return Promise.resolve(response(200, { items: [], totalQuantity: 0 }))
      if (url.includes('/orders?')) return Promise.resolve(response(200, { content: [{
        id: 'order-1', orderNumber: 'CR-2027-001', status: 'SHIPPED', paymentStatus: 'SUCCEEDED',
        subtotal: 120, discountAmount: 10, taxAmount: 8, shippingAmount: 5, totalAmount: 123, currency: 'USD',
        createdAt: '2027-01-01T10:00:00Z', updatedAt: '2027-01-01T10:00:00Z',
        items: [{ itemId: 'item-1', productId: 'product-1', sku: 'LAMP-1', productName: 'Desk lamp', unitPrice: 120, quantity: 1, lineTotal: 120, createdAt: '2027-01-01T10:00:00Z' }], history: [],
      }], page: 0, size: 5, totalElements: 1, totalPages: 1 }))
      return Promise.resolve(response(200, { status: 'UP' }))
    }))
    render(<MemoryRouter initialEntries={['/account']}><App /></MemoryRouter>)

    const profile = await screen.findByTestId('account-page')
    expect(within(profile).getByRole('heading', { name: 'Welcome back, Ada.' })).toBeInTheDocument()
    expect(profile).toHaveTextContent('Ada Lovelace')
    const email = within(profile).getByText(longEmail)
    expect(email).toHaveClass('account-email')
    expect(within(profile).getByRole('link', { name: 'My orders' })).toHaveAttribute('href', '/orders')
    expect(within(profile).getByRole('link', { name: 'Shopping bag' })).toHaveAttribute('href', '/cart')
    expect(requests.some((url) => url.includes('/orders?'))).toBe(true)
    const orderDate = await within(profile).findByText((_, element) => element?.tagName === 'TIME' && element.getAttribute('datetime') === '2027-01-01T10:00:00Z')
    expect(orderDate.tagName).toBe('TIME')
    expect(within(profile).getByText('shipped')).toBeInTheDocument()
    expect(within(profile).getByText('$123.00')).toBeInTheDocument()
    expect(within(profile).queryByRole('link', { name: /Edit profile/ })).not.toBeInTheDocument()
  })

  it('loads persisted account notifications and refreshes read state only after API confirmation', async () => {
    let readAt: string | null = null
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) return Promise.resolve(response(200, customer))
      if (url.endsWith('/cart')) return Promise.resolve(response(200, { items: [], totalQuantity: 0 }))
      if (url.endsWith('/auth/csrf')) return Promise.resolve(response(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf' }))
      if (url.includes('/notifications') && init?.method === 'POST') { readAt = '2026-12-04T12:30:00Z'; return Promise.resolve(response(204)) }
      if (url.includes('/notifications')) return Promise.resolve(response(200, {
        content: [{ id: 'notification-1', orderId: 'order-1', eventType: 'OrderShipped', title: 'Order shipped', body: 'Your order is on its way.', readAt, createdAt: '2026-12-04T12:00:00Z' }],
        page: 0, size: 50, totalElements: 1, totalPages: 1,
      }))
      return Promise.resolve(response(200, { status: 'UP' }))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<MemoryRouter initialEntries={['/account/notifications']}><App /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeInTheDocument()
    expect(await screen.findByText('Order shipped')).toBeInTheDocument()
    expect(screen.getByText('1 unread')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mark read' }))
    await waitFor(() => expect(screen.getByText('0 unread')).toBeInTheDocument())
    expect(fetchMock.mock.calls.some(([url, init]) => String(url).includes('/notifications/notification-1/read') && init?.method === 'POST')).toBe(true)
    expect(screen.getByRole('link', { name: 'View order' })).toHaveAttribute('href', '/orders/order-1')
  })

  it('keeps signed-in wishlist controls usable with an explicit local fallback on an older API', async () => {
    const product = { id: 'product-1', sku: 'CR-TEST-01', name: 'Forest desk mat', slug: 'forest-desk-mat', price: 1200, currency: 'INR', category_id: 'category-1', category_name: 'Workspace', available_quantity: 4, status: 'ACTIVE' }
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) return Promise.resolve(response(200, customer))
      if (url.endsWith('/cart')) return Promise.resolve(response(200, { items: [], totalQuantity: 0 }))
      if (url.endsWith('/auth/csrf')) return Promise.resolve(response(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf' }))
      if (url.includes('/wishlist')) return Promise.resolve(response(403, { message: 'Access denied' }))
      if (url.includes('/products?')) return Promise.resolve(response(200, { content: [product], page: 0, size: 12, totalElements: 1, totalPages: 1 }))
      if (url.endsWith('/categories')) return Promise.resolve(response(200, []))
      return Promise.resolve(response(200, { status: 'UP' }))
    })
    vi.stubGlobal('fetch', fetchMock)
    window.localStorage.clear()
    render(<MemoryRouter initialEntries={['/catalog']}><App /></MemoryRouter>)

    const save = await screen.findByRole('button', { name: 'Add to wishlist: Forest desk mat' })
    fireEvent.click(save)
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Wishlist sync is not available on this runtime; this selection stays in this browser.')
    })
    expect(window.localStorage.getItem('aurora-wishlist:customer-id:product-1')).toBe('true')
  })

  it('shows the session-ended notice and a safe return path after a protected 401', async () => {
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) return Promise.resolve(response(200, customer))
      if (url.endsWith('/cart')) return Promise.resolve(response(200, { items: [], totalQuantity: 0 }))
      return Promise.resolve(response(200, { status: 'UP' }))
    }))
    render(<MemoryRouter initialEntries={['/account?tab=profile#details']}><App /></MemoryRouter>)
    expect((await screen.findAllByText(customer.email)).length).toBeGreaterThan(0)

    act(() => { window.dispatchEvent(new Event('cloudresilience:unauthorized')) })

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Your session has ended. Sign in again.')
  })

  it('toggles password visibility and links inline validation errors', async () => {
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => String(input).endsWith('/auth/me')
      ? Promise.resolve(response(401, { message: 'Authentication required' }))
      : Promise.resolve(response(200, { status: 'UP' }))))
    render(<MemoryRouter initialEntries={['/register']}><App /></MemoryRouter>)

    const password = await screen.findByLabelText('Password')
    expect(password).toHaveAttribute('type', 'password')
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(password).toHaveAttribute('type', 'text')
    fireEvent.click(await screen.findByRole('button', { name: 'Create account' }))

    const emailError = await screen.findByText('Enter a valid email address.')
    expect(emailError).toHaveAttribute('id', 'register-email-error')
    expect(await screen.findByLabelText('Email')).toHaveAttribute('aria-describedby', 'register-email-error')
    expect(await screen.findByLabelText('Password')).toHaveAttribute('aria-invalid', 'true')
  })
})
