export type ApiHealth = { status: string; application?: string }
export type User = { id: string; email: string; firstName: string; lastName: string; roles: Array<'CUSTOMER' | 'ADMIN'> }
export type RegisterInput = { email: string; password: string; firstName: string; lastName: string }
export type LoginInput = { email: string; password: string }
export type Product = { id: string; sku: string; name: string; slug: string; short_description?: string; description?: string; price: number; currency: string; category_id: string; category_name: string; image_url?: string; status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED'; available_quantity: number }
export type ProductVariant = { id: string; sku: string; name: string; price: number; currency: string; imageUrl: string | null; availableQuantity: number; options: Record<string, string> }
export type ProductVariantGroup = { groupProductId: string; configured: boolean; variants: ProductVariant[] }
export type ProductVariantMemberInput = { productId: string; options: Record<string, string> }
export type ProductReview = { id: string; productId: string; productName: string; rating: number; title: string; body: string; displayName: string; verifiedPurchase: boolean; createdAt: string }
export type ProductReviewPage = { productId: string; averageRating: number | null; reviewCount: number; page: number; size: number; totalPages: number; items: ProductReview[] }
export type ProductReviewInput = { orderItemId: string; rating: number; title: string; body: string }
export type ReviewStatus = 'PENDING' | 'PUBLISHED' | 'REJECTED'
export type AccountReview = { id: string; productId: string; productName: string; sku: string; orderItemId: string; rating: number; title: string; body: string; status: ReviewStatus; createdAt: string; updatedAt: string; moderationNote: string | null }
export type AccountReviewPage = { page: number; size: number; totalElements: number; totalPages: number; items: AccountReview[] }
export type AdminReview = AccountReview & { customerId: string; customerDisplayName: string }
export type AdminReviewPage = { status: ReviewStatus; page: number; size: number; totalElements: number; totalPages: number; items: AdminReview[] }
export type ProductPage = { content: Product[]; page: number; size: number; totalElements: number; totalPages: number }
export type AdminCustomerStatusFilter = 'ALL' | 'ENABLED' | 'DISABLED' | 'LOCKED'
export type AdminCustomerSummary = { id: string; email: string; firstName: string; lastName: string; enabled: boolean; accountLocked: boolean; createdAt: string; updatedAt: string; orderCount: number; lastOrderAt: string | null }
export type AdminCustomerOrder = { id: string; orderNumber: string; status: string; paymentStatus: string; totalAmount: number; currency: string; createdAt: string }
export type AdminCustomerDetail = { customer: AdminCustomerSummary; recentOrders: AdminCustomerOrder[] }
export type AdminCustomerPage = { content: AdminCustomerSummary[]; page: number; size: number; totalElements: number; totalPages: number }
export type ProductMediaAsset = { id: string; product_id: string; src: string; alt: string; width: number; height: number; view: 'front' | 'side' | 'detail' | 'lifestyle'; source: string; license: string; classification: 'original-generated' | 'licensed-representative' | 'verified-manufacturer'; position: number }
export type ProductMediaInput = Omit<ProductMediaAsset, 'id' | 'product_id' | 'position'>
export type ProductCollection = { id: string; slug: string; title: string; description: string; displayOrder: number; productCount: number; coverSku: string | null; coverName: string | null }
export type ProductCollectionDetail = ProductCollection & { products: Product[] }
export type Category = { id: string; name: string; slug: string; description?: string; active: boolean; parent_category_id?: string | null }
export type CategoryInput = { name: string; slug: string; description: string; active: boolean; parentCategoryId: string | null }
export type CartItem = { itemId: string; productId: string; sku: string; name: string; status: string; unitPrice: number; currency: string; quantity: number; lineTotal: number; availableQuantity: number; productAvailable: boolean }
export type Cart = { cartId: string | null; items: CartItem[]; itemCount: number; totalQuantity: number; subtotal: number; currency: string }
export type OrderStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'PAYMENT_FAILED'
export type PaymentStatus = 'PROCESSING' | 'SUCCEEDED' | 'DECLINED' | 'TIMED_OUT' | 'FAILED' | 'VOIDED'
export type OrderItem = { itemId: string; productId: string; sku: string; productName: string; unitPrice: number; quantity: number; lineTotal: number; discountAmount?: number; createdAt: string }
export type OrderHistory = { eventId: string; fromStatus: OrderStatus | null; toStatus: OrderStatus; reason?: string; createdAt: string }
export type ShippingAddress = { recipient: string; line1: string; line2?: string; city: string; region?: string; postalCode: string; countryCode: string }
export type DeliveryMethod = 'STANDARD_DEMO'
export type PromotionQuote = { applied: boolean; code: string; message: string; subtotal: number; eligibleSubtotal: number; discountAmount: number; totalAfterDiscount: number; currency: string }
export type AdminPromotion = { id: string; code: string; discountType: 'PERCENTAGE' | 'FIXED'; discountValue: number; currency: string | null; minimumSubtotal: number; startsAt: string; endsAt: string; maxRedemptions: number; maxPerCustomer: number; active: boolean; redemptions: number; createdAt: string; eligibleProductIds: string[]; eligibleCategoryIds: string[] }
export type AdminPromotionInput = Omit<AdminPromotion, 'id' | 'active' | 'redemptions' | 'createdAt'>
export type SavedAddress = { id: string; label: string; shipping: ShippingAddress; isDefault: boolean }
export type AddressInput = { label: string; shipping: ShippingAddress; makeDefault: boolean }
export type Order = { shippingAddress?: ShippingAddress | null; guestEmail?: string | null; deliveryMethod?: DeliveryMethod | null; deliveryEstimate?: string | null; couponCode?: string | null; id: string; orderNumber: string; status: OrderStatus; paymentStatus: PaymentStatus; subtotal: number; discountAmount: number; taxAmount: number; shippingAmount: number; totalAmount: number; currency: string; cancellationReason?: string; createdAt: string; updatedAt: string; items: OrderItem[]; history: OrderHistory[] }
export type GuestCheckoutResult = { order: Order; accessToken: string }
export type Page<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number }
export type Payment = { id: string; status: PaymentStatus; amount: number; currency: string; failureCategory?: string; simulated: boolean; createdAt: string; updatedAt: string }
export type OrderSummary = { totalOrders: number; byStatus: Record<string, number> }
export type AdminAnalyticsReport = {
  from: string; through: string; timeZone: 'UTC'; totalOrders: number; deliveredOrders: number
  cancelledOrders: number; paidOrders: number; returnedOrders: number; byStatus: Record<string, number>
  currencies: Array<{ currency: string; paidOrders: number; capturedRevenue: number; refundedRevenue: number; netRevenue: number; averagePaidOrderValue: number }>
  topProducts: Array<{ sku: string; productName: string; currency: string; quantity: number; netSales: number }>
  categories: Array<{ category: string; currency: string; quantity: number; netSales: number }>
  processingOrders: number; shippedOrders: number; activeDeliveryExceptions: number; lowStockProducts: number
}
export type AdminAuditPage = { content: Array<{ id: string; actorUserId: string; action: string; resourceType: string; resourceId: string; summary: string; correlationId: string | null; occurredAt: string }>; page: number; limit: number; totalElements: number; totalPages: number }
export type FulfillmentEvent = { id: string; eventKey: string; state: string; description: string; location: string | null; occurredAt: string }
export type Shipment = { id: string; orderId: string; carrierCode: string; trackingNumber: string; state: string; createdAt: string; events: FulfillmentEvent[] }
export type SavedProduct = { productId: string; createdAt: string }
export type InAppNotification = { id: string; orderId: string | null; eventType: string; title: string; body: string; readAt: string | null; createdAt: string }
export type SupportTicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | string
export type SupportTicket = { id: string; subject: string; category: string; message: string; status: SupportTicketStatus; createdAt: string; updatedAt: string }
export type SupportTicketInput = { subject: string; category: string; message: string }
export type CustomerReturnStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'RECEIVED' | 'REFUNDED'
export type CustomerReturnItem = { orderItemId: string; sku: string; productName: string; quantity: number; refundAmount: number }
export type CustomerReturn = { id: string; orderId: string; orderNumber: string; currency: string; status: CustomerReturnStatus; reason: string; resolutionReason: string | null; requestedAt: string; items: CustomerReturnItem[]; refundAmount: number; history: Array<{ fromStatus: CustomerReturnStatus | null; toStatus: CustomerReturnStatus; actorUserId: string; reason: string | null; createdAt: string }> }
export type CustomerReturnInput = { reason: string; items: Array<{ orderItemId: string; quantity: number }> }

const apiBase = import.meta.env.VITE_API_BASE_URL ?? ''
let csrf: { headerName: string; token: string } | null = null
const pendingProductPages = new Map<string, Promise<ProductPage>>()
const defaultCatalogProductPath = '/api/v1/products?page=0&size=12&sort=name&direction=asc'
let prefetchedDefaultCatalogProducts: Promise<ProductPage> | null = null
let resolvedDefaultCatalogProducts: ProductPage | null = null
let defaultCatalogPrefetchConsumed = false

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
  if (pathname === '/api/v1/cart' || pathname.startsWith('/api/v1/cart/') ||
      pathname === '/api/v1/guest-cart' || pathname.startsWith('/api/v1/guest-cart/')) {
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
  if (/^\/api\/v1\/(?:admin\/)?products\/[^/]+\/media$/.test(pathname)) {
    if (!Array.isArray(payload) || !payload.every((asset) => isRecord(asset)
      && typeof asset.id === 'string' && typeof asset.src === 'string' && typeof asset.alt === 'string'
      && typeof asset.width === 'number' && typeof asset.height === 'number' && typeof asset.view === 'string'
      && typeof asset.source === 'string' && typeof asset.license === 'string' && typeof asset.classification === 'string'
      && typeof asset.position === 'number')) invalid()
    return
  }
  if (pathname === '/api/v1/collections' || pathname === '/api/v1/admin/collections') {
    if (!Array.isArray(payload) || !payload.every((entry) => isRecord(entry)
      && typeof entry.id === 'string' && typeof entry.slug === 'string' && typeof entry.title === 'string'
      && typeof entry.productCount === 'number')) invalid()
    return
  }
  if (pathname.startsWith('/api/v1/collections/') || pathname.startsWith('/api/v1/admin/collections/')) {
    if (!isRecord(payload) || typeof payload.id !== 'string' || typeof payload.slug !== 'string'
      || !Array.isArray(payload.products) || typeof payload.productCount !== 'number') invalid()
    return
  }
  if (pathname === '/api/v1/admin/orders/summary') {
    if (!isRecord(payload) || typeof payload.totalOrders !== 'number' || !isRecord(payload.byStatus)) invalid()
    return
  }
  if (pathname === '/api/v1/admin/customers') {
    if (!isRecord(payload) || !Array.isArray(payload.content) || typeof payload.totalElements !== 'number'
      || typeof payload.page !== 'number' || typeof payload.size !== 'number' || typeof payload.totalPages !== 'number') invalid()
    return
  }
  if (/^\/api\/v1\/admin\/customers\/[^/]+$/.test(pathname)) {
    if (!isRecord(payload) || !isRecord(payload.customer) || !Array.isArray(payload.recentOrders)) invalid()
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
    if (response.status === 401 && path !== '/api/v1/auth/me' && path !== '/api/v1/auth/login') {
      window.dispatchEvent(new Event('cloudresilience:unauthorized'))
    }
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
  const path = `/api/v1/products?${query}`
  if (path === defaultCatalogProductPath && prefetchedDefaultCatalogProducts) {
    const prefetched = prefetchedDefaultCatalogProducts
    prefetchedDefaultCatalogProducts = null
    resolvedDefaultCatalogProducts = null
    defaultCatalogPrefetchConsumed = true
    return prefetched
  }
  return requestProductPage(path)
}

function requestProductPage(path: string): Promise<ProductPage> {
  const pending = pendingProductPages.get(path)
  if (pending) return pending
  const requestPromise = request<ProductPage>(path).finally(() => {
    if (pendingProductPages.get(path) === requestPromise) pendingProductPages.delete(path)
  })
  pendingProductPages.set(path, requestPromise)
  return requestPromise
}

export function preloadDefaultCatalogProducts(): Promise<ProductPage> {
  if (!prefetchedDefaultCatalogProducts) {
    defaultCatalogPrefetchConsumed = false
    resolvedDefaultCatalogProducts = null
    const requestPromise = requestProductPage(defaultCatalogProductPath)
    const prefetchPromise = requestPromise.then((page) => {
      if (!defaultCatalogPrefetchConsumed) resolvedDefaultCatalogProducts = page
      return page
    })
    prefetchedDefaultCatalogProducts = prefetchPromise
    void prefetchPromise.catch(() => {
      if (prefetchedDefaultCatalogProducts === prefetchPromise) {
        prefetchedDefaultCatalogProducts = null
        resolvedDefaultCatalogProducts = null
      }
    })
  }
  return prefetchedDefaultCatalogProducts
}

export function peekPrefetchedDefaultCatalogProducts(): ProductPage | null {
  return resolvedDefaultCatalogProducts
}

export function clearPrefetchedDefaultCatalogProducts(): void {
  defaultCatalogPrefetchConsumed = true
  resolvedDefaultCatalogProducts = null
  prefetchedDefaultCatalogProducts = null
}
export function getCollections(): Promise<ProductCollection[]> { return request('/api/v1/collections') }
export function getCollection(slug: string): Promise<ProductCollectionDetail> { return request(`/api/v1/collections/${encodeURIComponent(slug)}`) }
export function getAdminProducts(page: number, q: string, status: string): Promise<ProductPage> {
  const params = new URLSearchParams({ page: String(page), size: '20', sort: 'name', direction: 'asc' })
  if (q) params.set('q', q)
  if (status) params.set('status', status)
  return request(`/api/v1/admin/products?${params}`)
}
export function getAdminCategories(): Promise<Category[]> { return request('/api/v1/admin/categories') }
export function getAdminCustomers(options: { page: number; size: number; q: string; status: AdminCustomerStatusFilter; sort: string; direction: 'asc' | 'desc' }): Promise<AdminCustomerPage> {
  const query = new URLSearchParams({ page: String(options.page), size: String(options.size), q: options.q, status: options.status, sort: options.sort, direction: options.direction })
  return request(`/api/v1/admin/customers?${query}`)
}
export function getAdminCustomer(id: string): Promise<AdminCustomerDetail> { return request(`/api/v1/admin/customers/${encodeURIComponent(id)}`) }
export function getAdminPromotions(): Promise<AdminPromotion[]> { return request('/api/v1/admin/promotions') }
export function createAdminPromotion(input: AdminPromotionInput): Promise<AdminPromotion> { return mutate('/api/v1/admin/promotions', input) }
export function setAdminPromotionActive(id: string, active: boolean): Promise<AdminPromotion> { return write(`/api/v1/admin/promotions/${id}/active`, 'PATCH', { active }) }
export function getProduct(id: string): Promise<Product> { return request(`/api/v1/products/${id}`) }
export function getProductMedia(productId: string): Promise<ProductMediaAsset[]> { return request(`/api/v1/products/${encodeURIComponent(productId)}/media`) }
export function getAdminProductMedia(productId: string): Promise<ProductMediaAsset[]> { return request(`/api/v1/admin/products/${encodeURIComponent(productId)}/media`) }
export function replaceAdminProductMedia(productId: string, assets: ProductMediaInput[]): Promise<ProductMediaAsset[]> {
  return write(`/api/v1/admin/products/${encodeURIComponent(productId)}/media`, 'PUT', { assets })
}
export function getProductVariants(productId: string): Promise<ProductVariantGroup> { return request(`/api/v1/products/${encodeURIComponent(productId)}/variants`) }
export function getProductReviews(productId: string, page = 0, size = 10): Promise<ProductReviewPage> {
  const query = new URLSearchParams({ page: String(Math.max(0, page)), size: String(Math.max(1, Math.min(size, 50))), sort: 'recent' })
  return request(`/api/v1/products/${encodeURIComponent(productId)}/reviews?${query}`)
}
export function submitProductReview(productId: string, input: ProductReviewInput): Promise<AccountReview> {
  return mutate(`/api/v1/products/${encodeURIComponent(productId)}/reviews`, input)
}
export function getAccountReviews(page = 0, size = 20): Promise<AccountReviewPage> {
  const query = new URLSearchParams({ page: String(Math.max(0, page)), size: String(Math.max(1, Math.min(size, 50))) })
  return request(`/api/v1/account/reviews?${query}`)
}
export function updateAccountReview(reviewId: string, input: Omit<ProductReviewInput, 'orderItemId'>): Promise<AccountReview> {
  return write(`/api/v1/account/reviews/${encodeURIComponent(reviewId)}`, 'PATCH', input)
}
export function getAdminReviews(page = 0, size = 20, status: ReviewStatus = 'PENDING'): Promise<AdminReviewPage> {
  const query = new URLSearchParams({ status, page: String(Math.max(0, page)), size: String(Math.max(1, Math.min(size, 50))) })
  return request(`/api/v1/admin/reviews?${query}`)
}
export function moderateAdminReview(reviewId: string, status: 'PUBLISHED' | 'REJECTED', moderationNote?: string): Promise<AdminReview> {
  return write(`/api/v1/admin/reviews/${encodeURIComponent(reviewId)}/moderation`, 'PATCH', { status, moderationNote: moderationNote?.trim() || null })
}
export function saveAdminProductVariants(groupProductId: string, members: ProductVariantMemberInput[]): Promise<ProductVariantGroup> {
  return write(`/api/v1/admin/products/${encodeURIComponent(groupProductId)}/variants`, 'PUT', { members })
}
export async function removeAdminProductVariants(groupProductId: string): Promise<void> {
  return request(`/api/v1/admin/products/${encodeURIComponent(groupProductId)}/variants`, { method: 'DELETE', headers: await csrfHeader() })
}
export function getCategories(): Promise<Category[]> { return request('/api/v1/categories') }
export function createProduct(input: Record<string, unknown>): Promise<Product> { return mutate('/api/v1/admin/products', input) }
export function createCategory(input: CategoryInput): Promise<Category> { return mutate('/api/v1/admin/categories', input) }
export function updateCategory(id: string, input: CategoryInput): Promise<Category> { return write(`/api/v1/admin/categories/${id}`, 'PUT', input) }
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

function cartPath(guest: boolean) { return guest ? '/api/v1/guest-cart' : '/api/v1/cart' }
export function getCart(guest = false): Promise<Cart> { return request(cartPath(guest)) }
export function getWishlist(): Promise<SavedProduct[]> { return request('/api/v1/wishlist') }
export function updateProfile(input: { firstName: string; lastName: string }): Promise<User> {
  return write('/api/v1/account/profile', 'PATCH', input)
}
export async function requestPasswordRecovery(email: string): Promise<void> {
  await mutate('/api/v1/auth/password/recovery', { email })
}
export async function resetPassword(token: string, password: string): Promise<void> {
  await mutate('/api/v1/auth/password/reset', { token, password })
  csrf = null
}
export async function changePassword(currentPassword: string, password: string): Promise<void> {
  await mutate('/api/v1/account/password', { currentPassword, password })
  csrf = null
}
export function getSavedAddresses(): Promise<SavedAddress[]> {
  return request('/api/v1/account/addresses')
}
export function saveAddress(input: AddressInput, id?: string): Promise<SavedAddress[]> {
  return id ? write(`/api/v1/account/addresses/${encodeURIComponent(id)}`, 'PUT', input)
    : mutate('/api/v1/account/addresses', input)
}
export async function removeSavedAddress(id: string): Promise<SavedAddress[]> {
  return request(`/api/v1/account/addresses/${encodeURIComponent(id)}`, { method: 'DELETE', headers: await csrfHeader() })
}
export function setDefaultAddress(id: string): Promise<SavedAddress[]> {
  return mutate(`/api/v1/account/addresses/${encodeURIComponent(id)}/default`)
}
export function getNotifications(page = 0, size = 50): Promise<Page<InAppNotification>> {
  return request(`/api/v1/notifications?page=${page}&size=${size}`)
}
export function markNotificationRead(notificationId: string): Promise<void> {
  return mutate(`/api/v1/notifications/${encodeURIComponent(notificationId)}/read`)
}
export function getSupportTickets(page = 0, size = 20): Promise<Page<SupportTicket>> {
  const query = new URLSearchParams({ page: String(Math.max(0, page)), size: String(Math.max(1, Math.min(size, 100))) })
  return request(`/api/v1/account/support/tickets?${query}`)
}
export function createSupportTicket(input: SupportTicketInput): Promise<SupportTicket> {
  return mutate('/api/v1/account/support/tickets', input)
}
export function getSupportTicket(id: string): Promise<SupportTicket> {
  return request(`/api/v1/account/support/tickets/${encodeURIComponent(id)}`)
}
export function getAdminSupportTickets(page = 0, size = 20, status?: string): Promise<Page<SupportTicket>> {
  const query = new URLSearchParams({ page: String(Math.max(0, page)), size: String(Math.max(1, Math.min(size, 100))) })
  if (status) query.set('status', status)
  return request(`/api/v1/admin/support/tickets?${query}`)
}
export function updateAdminSupportTicketStatus(id: string, status: 'IN_PROGRESS' | 'RESOLVED'): Promise<SupportTicket> {
  return write(`/api/v1/admin/support/tickets/${encodeURIComponent(id)}/status`, 'PATCH', { status })
}
export async function saveWishlistProduct(productId: string): Promise<void> {
  return request(`/api/v1/wishlist/${encodeURIComponent(productId)}`, { method: 'PUT', headers: await csrfHeader() })
}
export async function removeWishlistProduct(productId: string): Promise<void> {
  return request(`/api/v1/wishlist/${encodeURIComponent(productId)}`, { method: 'DELETE', headers: await csrfHeader() })
}
export function addCartItem(productId: string, quantity: number, guest = false): Promise<Cart> { return mutate(`${cartPath(guest)}/items`, { productId, quantity }) }
export function updateCartItem(itemId: string, quantity: number, guest = false): Promise<Cart> { return write(`${cartPath(guest)}/items/${encodeURIComponent(itemId)}`, 'PATCH', { quantity }) }
export async function removeCartItem(itemId: string, guest = false): Promise<Cart> { return request(`${cartPath(guest)}/items/${encodeURIComponent(itemId)}`, { method: 'DELETE', headers: await csrfHeader() }) }
export async function clearCart(guest = false): Promise<Cart> { return request(`${cartPath(guest)}/items`, { method: 'DELETE', headers: await csrfHeader() }) }

export function checkout(items: Array<{ productId: string; quantity: number }>, idempotencyKey: string,
  shippingAddress: ShippingAddress, deliveryMethod: DeliveryMethod, couponCode?: string): Promise<Order> {
  return csrfHeader().then((headers) => request('/api/v1/checkout', {
    method: 'POST', headers: { ...headers, 'Idempotency-Key': idempotencyKey }, body: JSON.stringify({ items, shippingAddress, deliveryMethod, couponCode: couponCode || null }),
  }))
}

export async function checkoutAsGuest(email: string, shippingAddress: ShippingAddress, idempotencyKey: string,
  deliveryMethod: DeliveryMethod, couponCode?: string): Promise<GuestCheckoutResult> {
  const headers = await csrfHeader()
  const result = await request<GuestCheckoutResult>('/api/v1/guest-checkout', {
    method: 'POST', headers: { ...headers, 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify({ email, shippingAddress, deliveryMethod, couponCode: couponCode || null }),
  })
  if (!result || !result.order || !Array.isArray(result.order.items) || !/^[A-Za-z0-9_-]{43}$/.test(result.accessToken)) {
    throw new ApiError(200, 'The server returned an unexpected guest checkout response.')
  }
  return result
}

export async function quotePromotion(code: string): Promise<PromotionQuote> {
  const headers = await csrfHeader()
  return request('/api/v1/promotions/quote', {
    method: 'POST', headers, body: JSON.stringify({ code }),
  })
}

export async function getGuestOrder(accessToken: string): Promise<Order> {
  const result = await mutate<Order>('/api/v1/guest-orders/access', { accessToken })
  if (!result || typeof result.id !== 'string' || !Array.isArray(result.items)) {
    throw new ApiError(200, 'The server returned an unexpected guest order response.')
  }
  return result
}

export function getOrders(page = 0, size = 20): Promise<Page<Order>> { return request(`/api/v1/orders?page=${page}&size=${size}`) }
export function getOrder(id: string): Promise<Order> { return request(`/api/v1/orders/${id}`) }
export function cancelOrder(id: string, reason: string): Promise<void> { return mutate(`/api/v1/orders/${id}/cancel`, { reason }) }
export function getCustomerReturns(): Promise<CustomerReturn[]> { return request('/api/v1/account/returns') }
export async function requestCustomerReturn(orderId: string, idempotencyKey: string, input: CustomerReturnInput): Promise<CustomerReturn> {
  return request(`/api/v1/account/returns/orders/${encodeURIComponent(orderId)}`, {
    method: 'POST', headers: { ...(await csrfHeader()), 'Idempotency-Key': idempotencyKey }, body: JSON.stringify(input),
  })
}
export function getAdminReturns(page = 0, limit = 50, status?: CustomerReturnStatus): Promise<CustomerReturn[]> {
  const query = new URLSearchParams({ page: String(Math.max(0, page)), limit: String(Math.max(1, Math.min(limit, 100))) })
  if (status) query.set('status', status)
  return request(`/api/v1/admin/returns?${query}`)
}
export function decideAdminReturn(id: string, status: CustomerReturnStatus, reason?: string): Promise<CustomerReturn> {
  return write(`/api/v1/admin/returns/${encodeURIComponent(id)}/status`, 'PATCH', { status, reason })
}
export function getPayment(id: string): Promise<Payment> { return request(`/api/v1/orders/${id}/payment`) }
export function getAdminOrders(params: { page?: number; size?: number; status?: OrderStatus; q?: string } = {}): Promise<Page<Order>> {
  const query = new URLSearchParams({ page: String(params.page ?? 0), size: String(params.size ?? 20) })
  if (params.status) query.set('status', params.status)
  if (params.q) query.set('q', params.q)
  return request(`/api/v1/admin/orders?${query}`)
}
export function getAdminOrderSummary(): Promise<OrderSummary> { return request('/api/v1/admin/orders/summary') }
export function getAdminAnalytics(from?: string, through?: string): Promise<AdminAnalyticsReport> {
  const query = new URLSearchParams()
  if (from) query.set('from', from)
  if (through) query.set('through', through)
  return request(`/api/v1/admin/analytics${query.size ? `?${query}` : ''}`)
}
export function getAdminAuditActivity(page = 0, action?: string, resourceType?: string): Promise<AdminAuditPage> {
  const query = new URLSearchParams({ page: String(Math.max(0, page)), limit: '50' })
  if (action) query.set('action', action.trim())
  if (resourceType) query.set('resourceType', resourceType.trim())
  return request(`/api/v1/admin/audit-activity?${query}`)
}
export function getAdminOrder(id: string): Promise<Order> { return request(`/api/v1/admin/orders/${id}`) }
export function updateOrderStatus(id: string, status: OrderStatus, reason?: string): Promise<Order> {
  return write(`/api/v1/admin/orders/${id}/status`, 'PATCH', { status, reason })
}
export function startOrderFulfillment(id: string): Promise<Shipment> { return mutate(`/api/v1/admin/orders/${id}/fulfillment`, {}) }
export function getAdminFulfillment(id: string): Promise<Shipment> { return request(`/api/v1/admin/orders/${id}/fulfillment`) }
export function addFulfillmentEvent(id: string, input: { eventKey: string; state: string; description: string; location: string | null }): Promise<Shipment> {
  return mutate(`/api/v1/admin/orders/${id}/fulfillment/events`, input)
}
export function getOrderTracking(id: string): Promise<Shipment> { return request(`/api/v1/orders/${id}/tracking`) }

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
