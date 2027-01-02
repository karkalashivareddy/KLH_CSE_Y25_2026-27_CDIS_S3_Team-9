import type { Page, Route } from '@playwright/test'

export type MockRole = 'guest' | 'customer' | 'admin'

export interface MockUser {
  id: string
  email: string
  firstName: string
  lastName: string
  roles: Array<'CUSTOMER' | 'ADMIN'>
}

export interface MockProduct {
  id: string
  sku: string
  name: string
  slug: string
  short_description: string
  description: string
  price: number
  currency: string
  category_id: string
  category_name: string
  image_url?: string
  status: 'ACTIVE'
  available_quantity: number
}

export interface MockCartItem {
  itemId: string
  productId: string
  sku: string
  name: string
  status: string
  unitPrice: number
  currency: string
  quantity: number
  lineTotal: number
  availableQuantity: number
  productAvailable: boolean
}

export interface MockCart {
  cartId: string
  items: MockCartItem[]
  itemCount: number
  totalQuantity: number
  subtotal: number
  currency: string
}

export interface MockOrder {
  id: string
  orderNumber: string
  status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'PAYMENT_FAILED'
  paymentStatus: 'PROCESSING' | 'SUCCEEDED' | 'DECLINED' | 'TIMED_OUT' | 'FAILED' | 'VOIDED'
  subtotal: number
  discountAmount: number
  taxAmount: number
  shippingAmount: number
  totalAmount: number
  currency: string
  cancellationReason?: string
  createdAt: string
  updatedAt: string
  items: Array<{
    itemId: string
    productId: string
    sku: string
    productName: string
    unitPrice: number
    quantity: number
    lineTotal: number
    createdAt: string
  }>
  history: Array<{
    eventId: string
    fromStatus: MockOrder['status'] | null
    toStatus: MockOrder['status']
    reason?: string
    createdAt: string
  }>
}

export interface MockApiOptions {
  role?: MockRole
  failHealth?: boolean
  failProducts?: boolean
  failProductDetail?: boolean
  failCart?: boolean
  failOrders?: boolean
  failCheckout?: boolean
  failCreateOrder?: boolean
  offline?: boolean
  cartEmpty?: boolean
  staleCart?: boolean
  partialProduct?: boolean
  /** Match the mock catalog lead item to the production image preload SKU. */
  catalogPreloadProduct?: boolean
}

const now = '2026-11-28T12:00:00Z'

export const mockUsers: Record<Exclude<MockRole, 'guest'>, MockUser> = {
  customer: {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'customer@example.test',
    firstName: 'Casey',
    lastName: 'Customer',
    roles: ['CUSTOMER'],
  },
  admin: {
    id: '22222222-2222-4222-8222-222222222222',
    email: 'admin@example.test',
    firstName: 'Alex',
    lastName: 'Admin',
    roles: ['ADMIN', 'CUSTOMER'],
  },
}

export const mockProducts: MockProduct[] = [
  {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    sku: 'CR-KIT-001',
    name: 'Resilience Starter Kit',
    slug: 'resilience-starter-kit',
    short_description: 'A compact starter bundle for local resilience demos.',
    description: 'A compact starter bundle for local resilience demos. Includes planning cards and a sample runbook.',
    price: 49.99,
    currency: 'USD',
    category_id: 'cat-core',
    category_name: 'Core Kits',
    image_url: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 64 64%22 width=%2264%22 height=%2264%22%3E%3Crect width=%2264%22 height=%2264%22 fill=%22%231767d3%22/%3E%3Ctext x=%2232%22 y=%2237%22 font-size=%2220%22 text-anchor=%22middle%22 fill=%22white%22%3ECR%3C/text%3E%3C/svg%3E',
    status: 'ACTIVE',
    available_quantity: 12,
  },
  {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    sku: 'CR-OPS-002',
    name: 'Operations Field Guide',
    slug: 'operations-field-guide',
    short_description: 'Operational checklists for incident response practice.',
    description: 'Operational checklists for incident response practice. Useful for tabletop exercises.',
    price: 29.5,
    currency: 'USD',
    category_id: 'cat-guides',
    category_name: 'Guides',
    status: 'ACTIVE',
    available_quantity: 4,
  },
]

export function buildCart(options: MockApiOptions = {}): MockCart {
  if (options.cartEmpty) {
    return { cartId: 'cart-1', items: [], itemCount: 0, totalQuantity: 0, subtotal: 0, currency: 'USD' }
  }
  const quantity = options.staleCart ? 5 : 1
  const product = mockProducts[0]
  const items: MockCartItem[] = [{
    itemId: 'item-1',
    productId: product.id,
    sku: product.sku,
    name: product.name,
    status: 'ACTIVE',
    unitPrice: product.price,
    currency: 'USD',
    quantity,
    lineTotal: Number((product.price * quantity).toFixed(2)),
    availableQuantity: options.staleCart ? 2 : product.available_quantity,
    productAvailable: !options.partialProduct,
  }]
  return {
    cartId: 'cart-1',
    items,
    itemCount: items.length,
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: Number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)),
    currency: 'USD',
  }
}

export function buildOrder(overrides: Partial<MockOrder> = {}): MockOrder {
  const product = mockProducts[0]
  return {
    id: 'order-aaaaaaaa-0000-4000-8000-000000000001',
    orderNumber: 'CR-2026-0001',
    status: 'CONFIRMED',
    paymentStatus: 'SUCCEEDED',
    subtotal: 49.99,
    discountAmount: 0,
    taxAmount: 0,
    shippingAmount: 0,
    totalAmount: 49.99,
    currency: 'USD',
    createdAt: now,
    updatedAt: now,
    items: [{
      itemId: 'oi-1',
      productId: product.id,
      sku: product.sku,
      productName: product.name,
      unitPrice: 49.99,
      quantity: 1,
      lineTotal: 49.99,
      createdAt: now,
    }],
    history: [
      { eventId: 'ev-1', fromStatus: null, toStatus: 'PENDING_PAYMENT', reason: 'Checkout created', createdAt: now },
      { eventId: 'ev-2', fromStatus: 'PENDING_PAYMENT', toStatus: 'CONFIRMED', reason: 'Simulated payment succeeded', createdAt: now },
    ],
    ...overrides,
  }
}

function json(route: Route, status: number, body: unknown): Promise<void> {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  })
}

export async function installMockApi(page: Page, options: MockApiOptions = {}): Promise<void> {
  let role = options.role ?? 'guest'
  let registeredUser: MockUser | undefined = role === 'guest' ? undefined : mockUsers[role]
  const cart = buildCart(options)
  const orders = [buildOrder()]
  const catalogProducts = options.catalogPreloadProduct
    ? [{
        ...mockProducts[0],
        sku: 'CR-11-04-02',
        name: 'Active Bottle carrier',
        slug: 'active-bottle-carrier-cr-11-04-02',
      }, ...mockProducts.slice(1)]
    : mockProducts

  await page.route('**/api/v1/**', async (route) => {
    if (options.offline) {
      await route.abort('internetdisconnected')
      return
    }

    const request = route.request()
    const method = request.method().toUpperCase()
    const url = new URL(request.url())
    const path = url.pathname

    if (path === '/api/v1/health') {
      if (options.failHealth) return json(route, 503, { message: 'unavailable' })
      return json(route, 200, { status: 'UP', application: 'cloudresilience-api' })
    }

    if (path === '/api/v1/auth/csrf') {
      return json(route, 200, { headerName: 'X-CSRF-TOKEN', token: 'mock-csrf-token' })
    }

    if (path === '/api/v1/auth/me') {
      if (role === 'guest') return json(route, 401, { message: 'Authentication required.' })
      return json(route, 200, registeredUser ?? mockUsers[role])
    }

    if (path === '/api/v1/auth/login' && method === 'POST') {
      const body = request.postDataJSON() as { email?: string; password?: string }
      const user = registeredUser?.email === body.email ? registeredUser : role === 'admin' ? mockUsers.admin : mockUsers.customer
      role = user.roles.includes('ADMIN') ? 'admin' : 'customer'
      registeredUser = user
      return json(route, 200, user)
    }

    if (path === '/api/v1/auth/register' && method === 'POST') {
      const body = request.postDataJSON() as { email?: string; firstName?: string; lastName?: string }
      registeredUser = {
        ...mockUsers.customer,
        email: body.email ?? mockUsers.customer.email,
        firstName: body.firstName ?? mockUsers.customer.firstName,
        lastName: body.lastName ?? mockUsers.customer.lastName,
      }
      return json(route, 201, registeredUser)
    }

    if (path === '/api/v1/auth/logout' && method === 'POST') {
      role = 'guest'
      return route.fulfill({ status: 204, body: '' })
    }

    if (path === '/api/v1/products' && method === 'GET') {
      if (options.failProducts) return json(route, 500, { message: 'Products could not be loaded. Please retry.' })
      const q = (url.searchParams.get('q') ?? '').toLowerCase()
      const categoryId = url.searchParams.get('categoryId') ?? ''
      const filtered = catalogProducts.filter((product) => {
        const matchesQ = !q || product.name.toLowerCase().includes(q) || product.sku.toLowerCase().includes(q)
        const matchesCategory = !categoryId || product.category_id === categoryId
        return matchesQ && matchesCategory
      })
      return json(route, 200, { content: filtered, page: 0, size: 12, totalElements: filtered.length, totalPages: 1 })
    }

    if (/^\/api\/v1\/products\/[^/]+$/.test(path) && method === 'GET') {
      if (options.failProductDetail) return json(route, 404, { message: 'This active product could not be found.' })
      const id = path.split('/').pop()
      const product = catalogProducts.find((item) => item.id === id)
      if (!product) return json(route, 404, { message: 'This active product could not be found.' })
      return json(route, 200, product)
    }

    if (path === '/api/v1/categories' && method === 'GET') {
      return json(route, 200, [
        { id: 'cat-core', name: 'Core Kits', slug: 'core-kits', description: 'Core', active: true },
        { id: 'cat-guides', name: 'Guides', slug: 'guides', description: 'Guides', active: true },
      ])
    }

    // Direct cart/checkout routes prefetch the anonymous session cart while
    // authentication resolves. Keep that isolated mock request explicit so
    // the fixture never falls through to the real API or logs a spurious 404.
    if (path === '/api/v1/guest-cart' && method === 'GET') {
      return json(route, 200, buildCart({ cartEmpty: true }))
    }

    if (path === '/api/v1/cart' && method === 'GET') {
      if (role === 'guest') return json(route, 401, { message: 'Authentication required.' })
      if (options.failCart) return json(route, 500, { message: 'Your cart could not be loaded.' })
      return json(route, 200, cart)
    }

    if (path === '/api/v1/cart/items' && method === 'POST') {
      if (role === 'guest') return json(route, 401, { message: 'Authentication required.' })
      return json(route, 200, cart)
    }

    if (/^\/api\/v1\/cart\/items\/[^/]+$/.test(path) && (method === 'PATCH' || method === 'DELETE')) {
      if (role === 'guest') return json(route, 401, { message: 'Authentication required.' })
      return json(route, 200, cart)
    }

    if (path === '/api/v1/cart/items' && method === 'DELETE') {
      if (role === 'guest') return json(route, 401, { message: 'Authentication required.' })
      return json(route, 200, { ...cart, items: [], itemCount: 0, totalQuantity: 0, subtotal: 0 })
    }

    if (path === '/api/v1/orders' && method === 'GET') {
      if (role === 'guest') return json(route, 401, { message: 'Authentication required.' })
      if (options.failOrders) return json(route, 500, { message: 'Orders could not be loaded.' })
      return json(route, 200, { content: orders, page: 0, size: 20, totalElements: orders.length, totalPages: 1 })
    }

    if (/^\/api\/v1\/orders\/[^/]+$/.test(path) && method === 'GET') {
      if (role === 'guest') return json(route, 401, { message: 'Authentication required.' })
      const id = path.split('/').pop()
      const order = orders.find((item) => item.id === id)
      if (!order) return json(route, 404, { message: 'Order not found.' })
      return json(route, 200, order)
    }

    if (path === '/api/v1/checkout' && method === 'POST') {
      if (role === 'guest') return json(route, 401, { message: 'Authentication required.' })
      if (options.failCreateOrder) return json(route, 409, { message: 'Insufficient available inventory.' })
      if (options.failCheckout) return json(route, 500, { message: 'Checkout failed.' })
      return json(route, 200, buildOrder({ id: 'order-created-1', orderNumber: 'CR-2026-0002' }))
    }

    if (path === '/api/v1/admin/orders/summary' && method === 'GET') {
      if (role !== 'admin') return json(route, 403, { message: 'Forbidden' })
      return json(route, 200, { totalOrders: 1, byStatus: { CONFIRMED: 1 } })
    }

    if (path === '/api/v1/admin/orders' && method === 'GET') {
      if (role !== 'admin') return json(route, 403, { message: 'Forbidden' })
      return json(route, 200, { content: orders, page: 0, size: 20, totalElements: orders.length, totalPages: 1 })
    }

    return json(route, 404, { message: `Unhandled mock: ${method} ${path}` })
  })
}

export async function setTheme(page: Page, theme: 'dark' | 'light'): Promise<void> {
  await page.addInitScript((value) => {
    window.localStorage.setItem('cr-theme', value)
    window.localStorage.setItem('cr-motion', 'on')
  }, theme)
}

export async function setMotion(page: Page, motion: 'on' | 'off'): Promise<void> {
  await page.addInitScript((value) => {
    window.localStorage.setItem('cr-motion', value)
  }, motion)
}
