import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import './styles/routes-commerce.css'
import { ApiError, cancelOrder, checkout, getAdminOrder, getAdminOrderSummary, getAdminOrders, getOrder, getOrders, updateOrderStatus, type Order, type OrderStatus, type OrderSummary, type ShippingAddress } from './api'
import { useCart } from './cart-context'
import { Button } from './components/ui/Button'
import { ConfirmDialog, ErrorPanel, OfflineNotice, RefreshBadge, SkeletonLines } from './components/commerce/CommerceStates'
import { useOffline } from './components/commerce/useOffline'

const statuses: OrderStatus[] = ['PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'PAYMENT_FAILED']
const money = (value: number, currency: string) => `${currency} ${Number(value).toFixed(2)}`
const pretty = (value: string) => value.toLowerCase().replaceAll('_', ' ')

function ShipTo({ address }: { address: Order['shippingAddress'] }) {
  if (!address) return null
  return <section><h2>Ship to</h2><address>{address.recipient}<br />{address.line1}<br />
    {address.line2 && <>{address.line2}<br /></>}
    {[address.city, address.region, address.postalCode].filter(Boolean).join(', ')}<br />{address.countryCode}
  </address></section>
}

function OrderItems({ order }: { order: Order }) {
  return <div className="order-items rc-order-items">{order.items.map((item) => <article className="order-line rc-order-line" key={item.itemId}>
    <div><strong>{item.productName}</strong><small>{item.sku} · {item.quantity} × {money(item.unitPrice, order.currency)}</small></div>
    <strong>{money(item.lineTotal, order.currency)}</strong>
  </article>)}</div>
}

function OrderCard({ order }: { order: Order }) {
  return <article className="order-card rc-order-card" data-testid="order-card"><div className="order-card-heading rc-order-card-heading">
    <div><span className="eyebrow">{order.orderNumber}</span><h2>{new Date(order.createdAt).toLocaleString()}</h2></div>
    <span className={`order-status rc-order-status status-${order.status.toLowerCase().replaceAll('_', '-')}`}>{pretty(order.status)}</span>
  </div>
    <p className="rc-order-context">Server-recorded status history · local API data</p>
    <OrderItems order={order} />
    <div className="order-card-footer rc-order-card-footer"><span>{order.items.reduce((sum, item) => sum + item.quantity, 0)} items · {money(order.totalAmount, order.currency)}</span><Link to={`/orders/${order.id}`}>View order <span aria-hidden="true">→</span></Link></div>
  </article>
}

export function OrderHistoryPage() {
  const offline = useOffline()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [retryToken, setRetryToken] = useState(0)
  const hasLoaded = useRef(false)

  useEffect(() => {
    let active = true
    if (hasLoaded.current) setRefreshing(true)
    else setLoading(true)
    getOrders()
      .then((result) => { if (active) { setOrders(result.content); setError('') } })
      .catch(() => { if (active) setError('Orders unavailable') })
      .finally(() => { if (active) { setLoading(false); setRefreshing(false); hasLoaded.current = true } })
    return () => { active = false }
  }, [retryToken])

  return <div className="page-content orders-page rc-orders" data-testid="order-history-page">
    <header className="rc-page-heading"><span className="eyebrow">CUSTOMER ACCOUNT</span><h1>Your orders</h1><p className="page-lead">Order history and status updates for your purchases.</p></header>
    {offline && <OfflineNotice onRetry={() => setRetryToken((value) => value + 1)} />}
    {error && !offline && <ErrorPanel message={error} detail="Orders could not be loaded." testId="order-history-error" onRetry={() => setRetryToken((value) => value + 1)} />}
    {loading && <div className="rc-loading" data-testid="order-history-loading"><p role="status">Loading your orders…</p><SkeletonLines rows={4} testId="order-history-skeleton" /></div>}
    {refreshing && <RefreshBadge testId="order-history-refreshing" />}
    {!loading && orders.length ? <section className="order-list rc-order-list" aria-label="Order history">{orders.map((order) => <OrderCard key={order.id} order={order} />)}</section> : null}
    {!loading && !orders.length && !error ? <section className="empty-state rc-empty" data-testid="order-history-empty"><h2>No orders yet</h2><p>Your completed checkouts will appear here.</p><Link className="button-link" to="/catalog">Browse catalog</Link></section> : null}
  </div>
}

export function OrderDetailPage() {
  const { id = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const offline = useOffline()
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    // An empty route parameter must never reach the API.
    if (!id) return undefined
    let active = true
    void Promise.resolve().then(() => { setOrder(null); setLoading(true); setError('') })
    getOrder(id)
      .then((result) => { if (active) { setOrder(result); setError('') } })
      .catch((failure: unknown) => {
        if (!active) return
        setOrder(null)
        setError(failure instanceof ApiError && failure.status === 404 ? 'Order not found' : 'Order unavailable')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id, retryToken])

  async function cancel(reason: string) {
    if (!order || pending) return
    setPending(true)
    setError('')
    try {
      await cancelOrder(id, reason)
      setNotice('Order cancelled. Its inventory reservation was released.')
      setDialogOpen(false)
      setRetryToken((value) => value + 1)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Cancellation failed.')
    } finally {
      setPending(false)
    }
  }

  async function copyOrderNumber() {
    if (!order) return
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(order.orderNumber)
      setNotice('Order number copied.')
    } else {
      setNotice('Copy is not available in this browser.')
    }
  }

  function unavailable() {
    const message = !id ? 'Order not found' : error
    return <div className="page-content orders-page rc-detail" data-testid="order-detail-error">
      {message === 'Order not found' ? <h1 role="alert">Order not found</h1> : <><h1>Order unavailable</h1><p role="alert">{message}</p></>}
      {offline && <OfflineNotice onRetry={() => setRetryToken((value) => value + 1)} />}
      {!offline && <Button variant="secondary" onClick={() => setRetryToken((value) => value + 1)}>Retry</Button>}
      <Link className="back-link rc-back-link" to="/orders">← All orders</Link>
    </div>
  }

  if (!id) return unavailable()
  if (loading) return <div className="page-content orders-page rc-detail" data-testid="order-detail-loading"><p role="status">Loading order…</p><SkeletonLines rows={5} testId="order-detail-skeleton" /></div>
  if (!order) return unavailable()

  const cancellable = order.status === 'CONFIRMED' && order.paymentStatus === 'SUCCEEDED'
  const checkedOut = Boolean((location.state as { checkoutComplete?: boolean } | null)?.checkoutComplete)

  return <div className="page-content orders-page rc-order-detail" data-testid="order-detail">
    <Link className="back-link rc-back-link" to="/orders"><span aria-hidden="true">←</span> All orders</Link>
    {offline && <OfflineNotice onRetry={() => setRetryToken((value) => value + 1)} />}
    <span className="eyebrow">{order.orderNumber}</span>
    <h1>Order details</h1>
    {checkedOut && <p className="rc-inline-notice" role="status">Your simulated checkout is complete.</p>}
    {error && !offline && <ErrorPanel message={error} testId="order-detail-error-panel" onRetry={() => setRetryToken((value) => value + 1)} />}
    {notice && <p className="form-notice rc-notice" role="status">{notice}</p>}
    <section className="order-detail-card rc-order-card" aria-busy={pending}>
      <div className="order-card-heading rc-order-card-heading">
        <div><h2>{pretty(order.status)}</h2><p>Placed {new Date(order.createdAt).toLocaleString()}</p></div>
        <span className="order-status rc-order-status">{order.paymentStatus === 'SUCCEEDED' ? 'Payment succeeded' : `Payment ${pretty(order.paymentStatus)}`}</span>
      </div>
      <OrderItems order={order} />
      <ShipTo address={order.shippingAddress} />
      <dl className="order-totals rc-order-totals">
        <div><dt>Subtotal</dt><dd>{money(order.subtotal, order.currency)}</dd></div>
        <div><dt>Discount</dt><dd>−{money(order.discountAmount, order.currency)}</dd></div>
        <div><dt>Tax</dt><dd>{money(order.taxAmount, order.currency)}</dd></div>
        <div><dt>Shipping</dt><dd>{money(order.shippingAmount, order.currency)}</dd></div>
        <div className="rc-order-grand-total"><dt>Total</dt><dd>{money(order.totalAmount, order.currency)}</dd></div>
      </dl>
      {order.status === 'PAYMENT_FAILED' && <p className="planned-banner rc-notice">Simulated payment did not complete. No money was charged. Review your cart to start a new checkout.</p>}
      <div className="rc-order-actions">
        {checkedOut && <Button variant="secondary" size="sm" onClick={() => void copyOrderNumber()}>Copy order number</Button>}
        {cancellable && <Button variant="danger" size="sm" disabled={pending} onClick={() => setDialogOpen(true)}>Cancel order</Button>}
      </div>
    </section>
    <section className="order-timeline rc-order-timeline"><h2>Status history</h2>{order.history.map((event) => <article key={event.eventId}><span className="rc-timeline-dot" aria-hidden="true" /><div><strong>{pretty(event.toStatus)}</strong><small>{new Date(event.createdAt).toLocaleString()}{event.reason ? ` · ${event.reason}` : ''}</small></div></article>)}</section>
    <ConfirmDialog open={dialogOpen} label="Confirm order cancellation" title="Cancel this order?"
      description={<><p>Only confirmed orders can be cancelled before processing. Payment is simulated; cancellation does not issue a real refund.</p></>}
      confirmLabel="Cancel order" requireReason reasonLabel="Cancellation reason" pending={pending}
      onClose={() => setDialogOpen(false)} onConfirm={(reason) => void cancel(reason)} />
    <Button variant="ghost" onClick={() => navigate('/orders')}>Back to orders</Button>
  </div>
}

export function CheckoutPage() {
  const { cart, loading, error: cartError, refresh } = useCart()
  const offline = useOffline()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const pendingRef = useRef(false)
  const idempotencyKey = useRef('')

  const addressForm = useRef<HTMLFormElement>(null)
  async function submit() {
    const form = addressForm.current
    if (!form || !form.reportValidity()) return
    const fields = new FormData(form)
    const field = (name: keyof ShippingAddress) => String(fields.get(name) ?? '').trim()
    const address: ShippingAddress = {
      recipient: field('recipient'), line1: field('line1'), line2: field('line2'), city: field('city'),
      region: field('region'), postalCode: field('postalCode'), countryCode: field('countryCode').toUpperCase(),
    }
    if (!cart?.items.length || pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setError('')
    if (!idempotencyKey.current) {
      idempotencyKey.current = globalThis.crypto?.randomUUID?.() ?? `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`
    }
    const key = idempotencyKey.current
    try {
      const order = await checkout(cart.items.map(({ productId, quantity }) => ({ productId, quantity })), key, address)
      await refresh()
      navigate(`/orders/${order.id}`, { replace: true, state: { checkoutComplete: true } })
    } catch (failure) {
      // A corrected retry must be a new attempt, so rotate the key after any failure.
      idempotencyKey.current = ''
      setError(failure instanceof Error ? `${failure.message} Your cart has not been ordered.` : 'Your cart has not been ordered. Checkout could not be completed.')
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  function newAttempt() {
    idempotencyKey.current = ''
    setError('')
  }

  if (loading && !cart) return <div className="page-content orders-page rc-detail" data-testid="checkout-loading"><p role="status">Loading checkout…</p><SkeletonLines rows={5} testId="checkout-skeleton" /></div>
  if (cartError && !cart) return <div className="page-content orders-page rc-detail"><h1>Cart unavailable</h1><ErrorPanel message={cartError} testId="checkout-cart-error" onRetry={() => void refresh()} /></div>
  if (!cart?.items.length) return <div className="page-content orders-page rc-empty-page" data-testid="checkout-empty"><h1>Nothing to check out</h1><p>Your cart is empty. Add items before starting checkout.</p><Link className="button-link" to="/catalog">Browse catalog</Link></div>

  return <div className="page-content orders-page rc-checkout" data-testid="checkout-page">
    <Link className="back-link rc-back-link" to="/cart"><span aria-hidden="true">←</span> Back to cart</Link>
    {offline && <OfflineNotice onRetry={() => void submit()} />}
    <header className="rc-page-heading"><span className="eyebrow">SECURE CHECKOUT</span><h1>Review and place order</h1><p className="page-lead">Prices and stock are verified by the server. This checkout uses a simulated payment; no real payment details or charges are involved.</p></header>
    <p className="rc-simulated-notice"><strong>Simulated payment: no real charge.</strong> No payment details are collected.</p>
    {error && <div role="alert" data-testid="checkout-error">
      <p>{error}</p>
      <div className="rc-inline-actions"><Button variant="secondary" size="sm" onClick={() => void submit()}>Retry</Button><Button variant="ghost" size="sm" onClick={newAttempt}>New attempt</Button></div>
    </div>}
    <section className="rc-checkout-assurance" aria-label="Checkout safeguards">
      <div><span className="rc-source-dot" aria-hidden="true" /><strong>Server-verified</strong><p>Stock and prices are rechecked by the API when the order is placed.</p></div>
      <div><span className="rc-source-dot" aria-hidden="true" /><strong>One key per attempt</strong><p>A fresh idempotency key is created for each submission; New attempt starts over explicitly.</p></div>
      <div><span className="rc-source-dot" aria-hidden="true" /><strong>Simulated only</strong><p>No payment details are collected and no charge is made.</p></div>
    </section>
    <form ref={addressForm} id="checkout-shipping" className="order-detail-card rc-order-card"
      onSubmit={(event) => { event.preventDefault(); void submit() }}>
      <fieldset disabled={pending}><legend>Shipping address</legend>
        <label>Recipient name<input name="recipient" autoComplete="shipping name" maxLength={120} required pattern=".*\S.*" /></label>
        <label>Street address<input name="line1" autoComplete="shipping address-line1" maxLength={200} required pattern=".*\S.*" /></label>
        <label>Apartment or suite (optional)<input name="line2" autoComplete="shipping address-line2" maxLength={200} /></label>
        <label>City<input name="city" autoComplete="shipping address-level2" maxLength={100} required pattern=".*\S.*" /></label>
        <label>State or region (optional)<input name="region" autoComplete="shipping address-level1" maxLength={100} /></label>
        <label>Postal code<input name="postalCode" autoComplete="shipping postal-code" maxLength={20} required pattern=".*\S.*" /></label>
        <label>Two-letter country code<input name="countryCode" autoComplete="shipping country" maxLength={2} required pattern="[A-Za-z]{2}" /></label>
      </fieldset>
    </form>
    <section className="order-detail-card rc-order-card" aria-busy={pending}>
      <div className="order-items rc-order-items">{cart.items.map((item) => <article className="order-line rc-order-line" key={item.itemId}>
        <div><strong>{item.name}</strong><small>{item.sku} · {item.quantity} × {money(item.unitPrice, item.currency)}</small>{(!item.productAvailable || item.availableQuantity < item.quantity) && <small className="availability-warning">Availability will be verified at checkout.</small>}</div>
        <strong>{money(item.lineTotal, item.currency)}</strong>
      </article>)}</div>
      <div className="checkout-total rc-checkout-total"><strong>Current estimated total</strong><strong>{money(cart.subtotal, cart.currency)}</strong></div>
      <p className="field-hint rc-field-hint">The amount is calculated from the current catalog at checkout. Taxes, discounts, and shipping are currently zero.</p>
      {pending && <p role="status" className="rc-refresh">Checking stock and simulating payment…</p>}
      <Button disabled={pending} type="submit" form="checkout-shipping">{pending ? 'Processing simulated payment…' : `Place order · ${money(cart.subtotal, cart.currency)}`}</Button>
    </section>
  </div>
}

function readAdminFilters(params: URLSearchParams) {
  const pageValue = Number(params.get('page'))
  const rawStatus = params.get('status') ?? ''
  return {
    q: params.get('q') ?? '',
    status: (statuses.includes(rawStatus as OrderStatus) ? rawStatus : '') as OrderStatus | '',
    page: Number.isInteger(pageValue) && pageValue >= 0 ? pageValue : 0,
  }
}

export function AdminOrdersPage() {
  const offline = useOffline()
  const [params, setParams] = useSearchParams()
  const filters = readAdminFilters(params)
  const [query, setQuery] = useState(filters.q)
  const [status, setStatus] = useState<OrderStatus | ''>(filters.status)
  const [orders, setOrders] = useState<Order[]>([])
  const [summary, setSummary] = useState<OrderSummary | null>(null)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [retryToken, setRetryToken] = useState(0)
  const [transition, setTransition] = useState<{ order: Order; target: OrderStatus } | null>(null)
  const [pending, setPending] = useState('')
  const hasLoaded = useRef(false)

  useEffect(() => {
    void Promise.resolve().then(() => {
      const current = readAdminFilters(params)
      setQuery(current.q)
      setStatus(current.status)
    })
  }, [params])

  useEffect(() => {
    let active = true
    if (hasLoaded.current) setRefreshing(true)
    else setLoading(true)
    Promise.all([
      getAdminOrders({ page: filters.page, status: filters.status || undefined, q: filters.q || undefined }),
      getAdminOrderSummary(),
    ])
      .then(([result, counts]) => {
        if (!active) return
        setOrders(result.content)
        setTotalPages(result.totalPages)
        setSummary(counts)
        setError('')
      })
      .catch(() => { if (active) setError('Orders unavailable') })
      .finally(() => { if (active) { setLoading(false); setRefreshing(false); hasLoaded.current = true } })
    return () => { active = false }
  }, [filters.page, filters.status, filters.q, retryToken])

  function writeFilters(next: Partial<ReturnType<typeof readAdminFilters>>) {
    const merged = { ...filters, ...next }
    const updated = new URLSearchParams()
    if (merged.q.trim()) updated.set('q', merged.q.trim())
    if (merged.status) updated.set('status', merged.status)
    updated.set('page', String(merged.page))
    setParams(updated)
  }

  async function confirmTransition(reason: string) {
    if (!transition || pending) return
    const { order, target } = transition
    setPending(order.id)
    setError('')
    try {
      await updateOrderStatus(order.id, target, target === 'CANCELLED' ? reason : undefined)
      setTransition(null)
      setRetryToken((value) => value + 1)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Order status update failed.')
    } finally {
      setPending('')
    }
  }

  const cancellable = transition?.target === 'CANCELLED'

  return <div className="page-content orders-page rc-admin-orders" data-testid="admin-orders-page">
    <header className="rc-page-heading"><span className="eyebrow">ADMINISTRATION</span><h1>Order management</h1><p className="page-lead">Review orders and advance fulfillment through controlled state transitions.</p></header>
    {offline && <OfflineNotice onRetry={() => setRetryToken((value) => value + 1)} />}
    {error && !offline && <ErrorPanel message={error} testId="admin-orders-error" onRetry={() => setRetryToken((value) => value + 1)} />}
    {loading && <div data-testid="admin-orders-loading"><p role="status">Loading order management…</p><div className="rc-skeleton-summary" aria-hidden="true"><div /><div /><div /></div><SkeletonLines rows={4} testId="admin-orders-skeleton" /></div>}
    {refreshing && <RefreshBadge testId="admin-orders-refreshing" />}
    <section className="order-summary-grid rc-summary-grid" aria-label="Order totals" aria-busy={loading}>
      {summary ? <>
        <article><strong>{summary.totalOrders}</strong><span>Total orders</span></article>
        {statuses.map((value) => <article key={value}><strong>{summary.byStatus[value] ?? 0}</strong><span>{pretty(value)}</span></article>)}
      </> : null}
    </section>
    <p className="rc-summary-note">Counts reflect the current API results for the active filters.</p>
    <form className="order-filters rc-filters" onSubmit={(event) => { event.preventDefault(); writeFilters({ q: query, status, page: 0 }) }}>
      <label htmlFor="admin-order-q">Search order number or customer email</label>
      <input id="admin-order-q" type="search" autoComplete="off" inputMode="search" maxLength={120} placeholder="Search orders" value={query} onChange={(event) => setQuery(event.target.value)} />
      <label htmlFor="admin-order-status">Filter status</label>
      <select id="admin-order-status" value={status} onChange={(event) => setStatus(event.target.value as OrderStatus | '')}>
        <option value="">All statuses</option>
        {statuses.map((value) => <option key={value} value={value}>{pretty(value)}</option>)}
      </select>
      <Button type="submit">Apply filters</Button>
      <Button variant="ghost" onClick={() => { setQuery(''); writeFilters({ q: '', status: '', page: 0 }) }}>Clear filters</Button>
    </form>
    {!loading && !orders.length && !error ? <p className="empty-state rc-empty" data-testid="admin-orders-empty">No orders match these filters.</p> : null}
    <section className="order-list rc-order-list" aria-label="Orders" aria-busy={refreshing}>
      {orders.map((order) => <article className="order-card rc-order-card rc-admin-order-card" key={order.id} data-testid="admin-order-card">
        <div className="order-card-heading rc-order-card-heading"><div><span className="eyebrow">{order.orderNumber}</span><h2>{order.items.map((item) => item.productName).join(', ')}</h2><small>{new Date(order.createdAt).toLocaleString()}</small></div><span className="order-status rc-order-status">{pretty(order.status)}</span></div>
        <div className="order-card-footer rc-order-card-footer"><span>{money(order.totalAmount, order.currency)} · {pretty(order.paymentStatus)}</span></div>
        <div className="order-actions rc-order-actions">
          <Link to={`/admin/orders/${order.id}`}>Details</Link>
          {order.status === 'CONFIRMED' && <Button size="sm" variant="secondary" disabled={Boolean(pending)} onClick={() => setTransition({ order, target: 'PROCESSING' })}>Start processing</Button>}
          {order.status === 'PROCESSING' && <Button size="sm" variant="secondary" disabled={Boolean(pending)} onClick={() => setTransition({ order, target: 'SHIPPED' })}>Mark shipped</Button>}
          {order.status === 'SHIPPED' && <Button size="sm" variant="secondary" disabled={Boolean(pending)} onClick={() => setTransition({ order, target: 'DELIVERED' })}>Mark delivered</Button>}
          {order.status === 'CONFIRMED' && <Button size="sm" variant="danger" disabled={Boolean(pending)} onClick={() => setTransition({ order, target: 'CANCELLED' })}>Cancel</Button>}
        </div>
      </article>)}
    </section>
    {totalPages > 1 && <nav className="pagination rc-pagination" aria-label="Admin order pages">
      <Button variant="secondary" size="sm" disabled={filters.page === 0} onClick={() => writeFilters({ page: filters.page - 1 })}>Previous</Button>
      <span>Page {filters.page + 1} of {totalPages}</span>
      <Button variant="secondary" size="sm" disabled={filters.page + 1 >= totalPages} onClick={() => writeFilters({ page: filters.page + 1 })}>Next</Button>
    </nav>}
    <ConfirmDialog open={Boolean(transition)} label="Confirm order status change" title={cancellable ? 'Cancel this order?' : `Change status to ${transition ? pretty(transition.target) : ''}?`}
      description={<p>This transition is recorded in the order history and checked by the API.</p>}
      confirmLabel={cancellable ? 'Cancel order' : 'Confirm status change'} requireReason={cancellable} reasonLabel="Cancellation reason"
      pending={Boolean(pending)} onClose={() => setTransition(null)} onConfirm={(reason) => void confirmTransition(reason)} />
  </div>
}

export function AdminOrderDetailPage() {
  const { id = '' } = useParams()
  const offline = useOffline()
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState('')
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    // An empty route parameter must never reach the API.
    if (!id) return undefined
    let active = true
    void Promise.resolve().then(() => { setOrder(null); setLoading(true); setError('') })
    getAdminOrder(id)
      .then((result) => { if (active) setOrder(result) })
      .catch((failure: unknown) => {
        if (!active) return
        setOrder(null)
        setError(failure instanceof ApiError && failure.status === 404 ? 'Order not found' : 'Order unavailable')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id, retryToken])

  return <div className="page-content orders-page rc-order-detail" data-testid="admin-order-detail">
    <Link className="back-link rc-back-link" to="/admin/orders"><span aria-hidden="true">←</span> Order management</Link>
    {offline && <OfflineNotice onRetry={() => setRetryToken((value) => value + 1)} />}
    {!id ? <h1 role="alert">Order not found</h1> : loading ? <div data-testid="admin-order-detail-loading"><p role="status">Loading order…</p><SkeletonLines rows={4} testId="admin-order-detail-skeleton" /></div> : !order && <>
      {error === 'Order not found' ? <h1 role="alert">Order not found</h1> : <><h1>Order unavailable</h1><p role="alert">{error}</p></>}
      {!offline && <Button variant="secondary" onClick={() => setRetryToken((value) => value + 1)}>Retry</Button>}
    </>}
    {order && <>
      <h1>{order.orderNumber}</h1>
      <p>{pretty(order.status)} · {money(order.totalAmount, order.currency)}</p>
      <OrderItems order={order} />
      <ShipTo address={order.shippingAddress} />
      <section className="order-timeline rc-order-timeline"><h2>Status history</h2>{order.history.map((event) => <p key={event.eventId}>{pretty(event.toStatus)} · {new Date(event.createdAt).toLocaleString()}</p>)}</section>
    </>}
  </div>
}
