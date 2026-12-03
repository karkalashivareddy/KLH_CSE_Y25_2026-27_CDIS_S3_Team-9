export type ApiHealth = { status: string; application?: string }
export type User = { id: string; email: string; firstName: string; lastName: string; roles: Array<'CUSTOMER' | 'ADMIN'> }
export type RegisterInput = { email: string; password: string; firstName: string; lastName: string }
export type LoginInput = { email: string; password: string }
export type Product = { id: string; sku: string; name: string; slug: string; short_description?: string; description?: string; price: number; currency: string; category_id: string; category_name: string; image_url?: string; status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED'; available_quantity: number }
export type ProductPage = { content: Product[]; page: number; size: number; totalElements: number; totalPages: number }
export type Category = { id: string; name: string; slug: string; description?: string; active: boolean }
export type CartItem = { itemId: string; productId: string; sku: string; name: string; status: string; unitPrice: number; currency: string; quantity: number; lineTotal: number; availableQuantity: number; productAvailable: boolean }
export type Cart = { cartId: string | null; items: CartItem[]; itemCount: number; totalQuantity: number; subtotal: number; currency: string }
export type OrderStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'PAYMENT_FAILED'
export type PaymentStatus = 'PROCESSING' | 'SUCCEEDED' | 'DECLINED' | 'TIMED_OUT' | 'FAILED' | 'VOIDED'
export type OrderItem = { itemId: string; productId: string; sku: string; productName: string; unitPrice: number; quantity: number; lineTotal: number; createdAt: string }
export type OrderHistory = { eventId: string; fromStatus: OrderStatus | null; toStatus: OrderStatus; reason?: string; createdAt: string }
export type ShippingAddress = { recipient: string; line1: string; line2?: string; city: string; region?: string; postalCode: string; countryCode: string }
export type Order = { shippingAddress?: ShippingAddress | null; id: string; orderNumber: string; status: OrderStatus; paymentStatus: PaymentStatus; subtotal: number; discountAmount: number; taxAmount: number; shippingAmount: number; totalAmount: number; currency: string; cancellationReason?: string; createdAt: string; updatedAt: string; items: OrderItem[]; history: OrderHistory[] }
export type Page<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number }
export type Payment = { id: string; status: PaymentStatus; amount: number; currency: string; failureCategory?: string; simulated: boolean; createdAt: string; updatedAt: string }
export type OrderSummary = { totalOrders: number; byStatus: Record<string, number> }

const apiBase = import.meta.env.VITE_API_BASE_URL ?? ''
let csrf: { headerName: string; token: string } | null = null

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
    this.name = 'ApiError'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function assertPayload(path: string, payload: unknown, method: string): void {
  const pathname = path.split('?')[0]
  const invalid = (): never => { throw new ApiError(200, 'The server returned an unexpected response.') }

  if (pathname === '/api/v1/auth/csrf') {
    if (!isRecord(payload) || typeof payload.headerName !== 'string' || typeof payload.token !== 'string') invalid()
    return
  }
  if (pathname === '/api/v1/health') {
    if (!isRecord(payload) || typeof payload.status !== 'string') invalid()
    return
  }
  if (pathname === '/api/v1/auth/me' || pathname === '/api/v1/auth/login' || pathname === '/api/v1/auth/register') {
    if (!isRecord(payload) || !Array.isArray(payload.roles)) invalid()
    return
  }
  if (pathname === '/api/v1/cart' || pathname.startsWith('/api/v1/cart/')) {
    if (!isRecord(payload) || !Array.isArray(payload.items)) invalid()
    return
  }
  if (method === 'POST' && (pathname === '/api/v1/admin/products' || pathname === '/api/v1/admin/categories')) {
    if (!isRecord(payload) || typeof payload.id !== 'string') invalid()
    return
  }
  if (pathname === '/api/v1/admin/products' || pathname === '/api/v1/products' || pathname === '/api/v1/orders' || pathname === '/api/v1/admin/orders') {
    if (!isRecord(payload) || !Array.isArray(payload.content)) invalid()
    return
  }
  if (pathname === '/api/v1/admin/categories' || pathname === '/api/v1/categories') {
    if (!Array.isArray(payload)) invalid()
    return
  }
  if (pathname === '/api/v1/admin/orders/summary') {
    if (!isRecord(payload) || typeof payload.totalOrders !== 'number' || !isRecord(payload.byStatus)) invalid()
    return
  }
  if (payload !== null && typeof payload !== 'object') invalid()
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    credentials: 'same-origin',
    headers: { Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
  })
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('cloudresilience:unauthorized'))
    let message = `Request failed (${response.status})`
    try {
      const body = await response.json() as { message?: string }
      if (body.message) message = body.message
    } catch { /* Keep the status-based message when the response is not JSON. */ }
    throw new ApiError(response.status, message)
  }
  if (response.status === 204) return undefined as T
  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new ApiError(response.status, 'The server returned malformed JSON.')
  }
  assertPayload(path, payload, init.method ?? 'GET')
  return payload as T
}

async function csrfHeader(): Promise<Record<string, string>> {
  if (!csrf) csrf = await request('/api/v1/auth/csrf') as { headerName: string; token: string }
  return { [csrf.headerName]: csrf.token }
}

async function mutate<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: 'POST', headers: await csrfHeader(), ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
}

async function write<T>(path: string, method: 'PUT' | 'PATCH', body: unknown): Promise<T> {
  return request<T>(path, { method, headers: await csrfHeader(), body: JSON.stringify(body) })
}

export function getProducts(params: { page?: number; size?: number; sort?: 'name' | 'price'; direction?: 'asc' | 'desc'; q?: string; categoryId?: string; minPrice?: string; maxPrice?: string; availableOnly?: boolean } = {}): Promise<ProductPage> {
  const query = new URLSearchParams({ page: String(params.page ?? 0), size: String(params.size ?? 12), sort: params.sort ?? 'name', direction: params.direction ?? 'asc' })
  if (params.q) query.set('q', params.q)
  if (params.minPrice) query.set('minPrice', params.minPrice)
  if (params.maxPrice) query.set('maxPrice', params.maxPrice)
  if (params.availableOnly) query.set('availableOnly', 'true')
  if (params.categoryId) query.set('categoryId', params.categoryId)
  return request(`/api/v1/products?${query}`)
}
export function getAdminProducts(page: number, q: string, status: string): Promise<ProductPage> {
  const params = new URLSearchParams({ page: String(page), size: '20', sort: 'name', direction: 'asc' })
  if (q) params.set('q', q)
  if (status) params.set('status', status)
  return request(`/api/v1/admin/products?${params}`)
}
export function getAdminCategories(): Promise<Category[]> { return request('/api/v1/admin/categories') }
export function getProduct(id: string): Promise<Product> { return request(`/api/v1/products/${id}`) }
export function getCategories(): Promise<Category[]> { return request('/api/v1/categories') }
export function createProduct(input: Record<string, unknown>): Promise<Product> { return mutate('/api/v1/admin/products', input) }
export function createCategory(input: Record<string, unknown>): Promise<Category> { return mutate('/api/v1/admin/categories', input) }
export function updateCategory(id: string, input: Record<string, unknown>): Promise<Category> { return write(`/api/v1/admin/categories/${id}`, 'PUT', input) }
export function updateProduct(id: string, input: Record<string, unknown>): Promise<Product> { return write(`/api/v1/admin/products/${id}`, 'PUT', input) }
export function updateProductStatus(id: string, status: string): Promise<Product> { return write(`/api/v1/admin/products/${id}/status`, 'PATCH', { status }) }
export function initializeInventory(id: string, quantity: number, reason: string): Promise<unknown> { return mutate(`/api/v1/admin/inventory/${id}`, { quantity, reason }) }
export function adjustInventory(id: string, delta: number, reason: string): Promise<unknown> { return mutate(`/api/v1/admin/inventory/${id}/adjustments`, { delta, reason }) }
export function reserveInventory(id: string, quantity: number, reason: string): Promise<{ reservationId: string; inventory: unknown }> { return mutate(`/api/v1/admin/inventory/${id}/reservations`, { quantity, reason }) }
export function releaseInventory(id: string, reservationId: string, reason: string): Promise<unknown> { return mutate(`/api/v1/admin/inventory/${id}/reservations/${reservationId}/release`, { reason }) }
export function getInventory(id: string): Promise<{ inventory: { quantity_on_hand: number; quantity_reserved: number; available_quantity: number }; movements: Array<Record<string, unknown>> }> { return request(`/api/v1/admin/inventory/${id}`) }

export function getApiHealth(): Promise<ApiHealth> {
  return request('/api/v1/health', { signal: AbortSignal.timeout(3000) })
}

export function getCart(): Promise<Cart> { return request('/api/v1/cart') }
export function addCartItem(productId: string, quantity: number): Promise<Cart> { return mutate('/api/v1/cart/items', { productId, quantity }) }
export function updateCartItem(itemId: string, quantity: number): Promise<Cart> { return write(`/api/v1/cart/items/${itemId}`, 'PATCH', { quantity }) }
export async function removeCartItem(itemId: string): Promise<Cart> { return request(`/api/v1/cart/items/${itemId}`, { method: 'DELETE', headers: await csrfHeader() }) }
export async function clearCart(): Promise<Cart> { return request('/api/v1/cart/items', { method: 'DELETE', headers: await csrfHeader() }) }

export function checkout(items: Array<{ productId: string; quantity: number }>, idempotencyKey: string, shippingAddress?: ShippingAddress): Promise<Order> {
  return csrfHeader().then((headers) => request('/api/v1/checkout', {
    method: 'POST', headers: { ...headers, 'Idempotency-Key': idempotencyKey }, body: JSON.stringify({ items, shippingAddress }),
  }))
}

export function getOrders(page = 0, size = 20): Promise<Page<Order>> { return request(`/api/v1/orders?page=${page}&size=${size}`) }
export function getOrder(id: string): Promise<Order> { return request(`/api/v1/orders/${id}`) }
export function cancelOrder(id: string, reason: string): Promise<void> { return mutate(`/api/v1/orders/${id}/cancel`, { reason }) }
export function getPayment(id: string): Promise<Payment> { return request(`/api/v1/orders/${id}/payment`) }
export function getAdminOrders(params: { page?: number; size?: number; status?: OrderStatus; q?: string } = {}): Promise<Page<Order>> {
  const query = new URLSearchParams({ page: String(params.page ?? 0), size: String(params.size ?? 20) })
  if (params.status) query.set('status', params.status)
  if (params.q) query.set('q', params.q)
  return request(`/api/v1/admin/orders?${query}`)
}
export function getAdminOrderSummary(): Promise<OrderSummary> { return request('/api/v1/admin/orders/summary') }
export function getAdminOrder(id: string): Promise<Order> { return request(`/api/v1/admin/orders/${id}`) }
export function updateOrderStatus(id: string, status: OrderStatus, reason?: string): Promise<Order> {
  return write(`/api/v1/admin/orders/${id}/status`, 'PATCH', { status, reason })
}

export function getCurrentUser(): Promise<User> {
  return request('/api/v1/auth/me')
}

export function register(input: RegisterInput): Promise<User> {
  return mutate('/api/v1/auth/register', input)
}

export async function login(input: LoginInput): Promise<User> {
  const user = await mutate<User>('/api/v1/auth/login', input)
  csrf = null // The server rotates the CSRF token at authentication boundaries.
  return user
}

export async function logout(): Promise<void> {
  await mutate<void>('/api/v1/auth/logout')
  csrf = null
}

export function checkAdminAccess(): Promise<{ authorization: string }> {
  return request('/api/v1/admin/access-check')
}

export type OutboxSummary = { pending: number; processing: number; published: number; failed: number; oldestPendingAgeSeconds: number | null }
export function getOutboxSummary(signal: AbortSignal): Promise<OutboxSummary> {
  return request('/api/v1/admin/events/outbox', { signal })
}

export function getDependencyHealth(signal: AbortSignal): Promise<Record<string, string>> {
  return request('/api/v1/admin/operations/health', { signal })
}
