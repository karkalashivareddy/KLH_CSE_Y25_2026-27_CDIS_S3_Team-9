import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import './styles/routes-commerce.css'
import { ApiError, addFulfillmentEvent, cancelOrder, getAdminFulfillment, getCustomerReturns, getGuestOrder, getAdminOrder, getAdminOrderSummary, getAdminOrders, getOrder, getOrderTracking, getOrders, requestCustomerReturn, startOrderFulfillment, updateOrderStatus, type CustomerReturn, type CustomerReturnInput, type Order, type OrderStatus, type OrderSummary, type Shipment } from './api'
import { useAuth } from './auth-context'
import { Button } from './components/ui/Button'
import { ConfirmDialog, ErrorPanel, OfflineNotice, RefreshBadge, SkeletonLines } from './components/commerce/CommerceStates'
import { useOffline } from './components/commerce/useOffline'
import { formatCurrency } from './lib/formatCurrency'
import { GUEST_ORDER_ACCESS_KEY } from './lib/checkoutStorage'
import { downloadDemoOrderSummary } from './lib/demoOrderSummary'
import { downloadDemoInvoice } from './lib/demoInvoice'

const statuses: OrderStatus[] = ['PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'PAYMENT_FAILED']
const money = formatCurrency
const pretty = (value: string) => value.toLowerCase().replaceAll('_', ' ')

function ShipTo({ address }: { address: Order['shippingAddress'] }) {
  if (!address) return null
  return <section><h2>Ship to</h2><address>{address.recipient}<br />{address.line1}<br />
    {address.line2 && <>{address.line2}<br /></>}
    {[address.city, address.region, address.postalCode].filter(Boolean).join(', ')}<br />{address.countryCode}
  </address></section>
}

function DeliveryDetails({ order }: { order: Order }) {
  if (order.deliveryMethod !== 'STANDARD_DEMO') return <section className="rc-delivery-details"><h2>Delivery</h2><p>Delivery method was not recorded for this historical order.</p></section>
  return <section className="rc-delivery-details"><h2>Delivery</h2><p><strong>Standard delivery (demo)</strong></p>
    <p>{order.deliveryEstimate ?? 'Sample estimate; not guaranteed.'}</p>
    <p>Shipping: {money(order.shippingAmount, order.currency)}. No carrier service is connected.</p></section>
}

function OrderItems({ order }: { order: Order }) {
  return <div className="order-items rc-order-items">{order.items.map((item) => <article className="order-line rc-order-line" key={item.itemId}>
    <div><strong>{item.productName}</strong><small>{item.sku} · {item.quantity} × {money(item.unitPrice, order.currency)}</small>{(item.discountAmount ?? 0) > 0 && <small>Allocated coupon discount −{money(item.discountAmount ?? 0, order.currency)}</small>}</div>
    <strong>{money(item.lineTotal, order.currency)}</strong>
  </article>)}</div>
}

const nextFulfillmentStates: Record<string, string[]> = {
  ALLOCATED: ['PICKED'], PICKED: ['PACKED'], PACKED: ['IN_TRANSIT'],
  IN_TRANSIT: ['EXCEPTION', 'DELIVERED'], EXCEPTION: ['IN_TRANSIT'],
}

function AdminFulfillmentPanel({ order, onUpdated }: { order: Order; onUpdated: () => void }) {
  const [shipment, setShipment] = useState<Shipment | null>(null)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [location, setLocation] = useState('')
  const [retryToken, setRetryToken] = useState(0)
  useEffect(() => {
    let active = true
    getAdminFulfillment(order.id).then((result) => { if (active) setShipment(result) }).catch((failure: unknown) => {
      if (active) {
        if (failure instanceof ApiError && failure.status === 404) setShipment(null)
        else setError('Fulfillment data is unavailable.')
      }
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [order.id, retryToken])

  async function start() {
    if (pending) return
    setPending(true); setError('')
    try { setShipment(await startOrderFulfillment(order.id)); onUpdated() }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Fulfillment could not start.') }
    finally { setPending(false) }
  }
  async function record(state: string) {
    if (!shipment || pending) return
    setPending(true); setError('')
    const descriptions: Record<string, string> = { PICKED: 'Items picked for this order.', PACKED: 'Parcel packed and ready for carrier.', IN_TRANSIT: 'Simulated carrier accepted the parcel.', DELIVERED: 'Delivery confirmed.', EXCEPTION: 'Carrier reported a delivery exception.' }
    try {
      const updated = await addFulfillmentEvent(order.id, { eventKey: crypto.randomUUID(), state, description: descriptions[state], location: location.trim() || null })
      setShipment(updated); setLocation(''); onUpdated()
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Tracking event could not be recorded.') }
    finally { setPending(false) }
  }
  if (loading) return <section aria-label="Fulfillment"><h2>Fulfillment</h2><p role="status">Loading fulfillment…</p></section>
  const nextStates = shipment ? nextFulfillmentStates[shipment.state] ?? [] : []
  return <section aria-label="Fulfillment"><h2>Fulfillment and simulated tracking</h2>
    {error && <p role="alert">{error}</p>}
    {!shipment ? <><p>No fulfillment record has been created.</p>{order.status === 'PROCESSING' && <Button variant="secondary" disabled={pending} onClick={() => void start()}>{pending ? 'Starting…' : 'Start picking and packing'}</Button>}</> : <>
      <p><strong>{shipment.trackingNumber}</strong> · {shipment.carrierCode} · {pretty(shipment.state)}</p>
      <ol aria-label="Persisted carrier events">{shipment.events.map((event) => <li key={event.id}><strong>{pretty(event.state)}</strong> — {event.description}{event.location && ` · ${event.location}`} <time dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleString()}</time></li>)}</ol>
      {nextStates.length > 0 && <><label htmlFor="fulfillment-location">Event location (optional)</label><input id="fulfillment-location" maxLength={120} value={location} onChange={(event) => setLocation(event.target.value)} /><div className="rc-order-actions">{nextStates.map((state) => <Button key={state} variant="secondary" disabled={pending} onClick={() => void record(state)}>{pending ? 'Saving…' : `Record ${pretty(state)}`}</Button>)}</div></>}
    </>}
    {!error && shipment === null && order.status !== 'PROCESSING' && <Button variant="secondary" onClick={() => setRetryToken((value) => value + 1)}>Refresh fulfillment</Button>}
  </section>
}

function CustomerTrackingPanel({ order }: { order: Order }) {
  const [shipment, setShipment] = useState<Shipment | null>(null)
  const [loading, setLoading] = useState(true)
  const [retryToken, setRetryToken] = useState(0)
  useEffect(() => {
    let active = true
    getOrderTracking(order.id).then((result) => { if (active) setShipment(result) })
      .catch(() => { if (active) setShipment(null) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [order.id, retryToken])
  if (loading) return <section aria-label="Shipment tracking"><h2>Shipment tracking</h2><p role="status">Loading tracking events…</p></section>
  return <section aria-label="Shipment tracking"><h2>Shipment tracking</h2>
    {shipment ? <><p><strong>{shipment.trackingNumber}</strong> · {shipment.carrierCode} · {pretty(shipment.state)}</p><ol>{shipment.events.map((event) => <li key={event.id}><strong>{pretty(event.state)}</strong> — {event.description}{event.location && ` · ${event.location}`} <time dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleString()}</time></li>)}</ol></> : <><p>Tracking events are not available yet.</p><Button variant="secondary" onClick={() => setRetryToken((value) => value + 1)}>Retry tracking</Button></>}
  </section>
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

function OrderReturnPanel({ order }: { order: Order }) {
  const { user } = useAuth()
  const [returns, setReturns] = useState<CustomerReturn[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [reason, setReason] = useState('')
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [retryPayload, setRetryPayload] = useState<CustomerReturnInput | null>(null)
  const requestKey = useRef<{ fingerprint: string; key: string } | null>(null)
  const eligible = order.status === 'DELIVERED' && order.paymentStatus === 'SUCCEEDED'

  useEffect(() => {
    if (!user?.roles.includes('CUSTOMER')) return
    let active = true
    getCustomerReturns().then((rows) => { if (active) setReturns(rows.filter((item) => item.orderId === order.id)) })
      .catch((failure: unknown) => { if (active && eligible) setError(failure instanceof Error ? failure.message : 'Return requests are unavailable.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [eligible, order.id, user?.id, user?.roles])

  if (!user?.roles.includes('CUSTOMER')) return null
  const alreadyRequested = returns.flatMap((item) => item.status === 'REJECTED' ? [] : item.items)
    .reduce<Record<string, number>>((totals, item) => ({ ...totals, [item.orderItemId]: (totals[item.orderItemId] ?? 0) + item.quantity }), {})
  const returnableItems = order.items.filter((item) => item.quantity > (alreadyRequested[item.itemId] ?? 0))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || !reason.trim()) return
    const payload = retryPayload ?? {
      reason: reason.trim(),
      items: returnableItems.filter((item) => (quantities[item.itemId] ?? 0) > 0)
        .map((item) => ({ orderItemId: item.itemId, quantity: quantities[item.itemId] })),
    }
    if (!payload.items.length) { setError('Select at least one item and quantity.'); return }
    setPending(true); setError(''); setNotice('')
    try {
      const fingerprint = JSON.stringify({ orderId: order.id, payload })
      if (requestKey.current?.fingerprint !== fingerprint)
        requestKey.current = { fingerprint, key: crypto.randomUUID() }
      const created = await requestCustomerReturn(order.id, requestKey.current.key, payload)
      setReturns((current) => [created, ...current.filter((item) => item.id !== created.id)])
      requestKey.current = null
      setRetryPayload(null); setReason(''); setQuantities({}); setNotice('Your return request was sent. The status shown here will update after review.')
    } catch (failure) {
      const definitiveClientError = failure instanceof ApiError && failure.status >= 400 && failure.status < 500
      if (definitiveClientError) { requestKey.current = null; setRetryPayload(null) }
      else setRetryPayload(payload)
      setError(failure instanceof Error
        ? `${failure.message}${definitiveClientError ? '' : ' Retry this same request to avoid submitting it twice.'}`
        : 'Your return request could not be confirmed. Retry this same request to avoid submitting it twice.')
    }
    finally { setPending(false) }
  }

  return <section className="rc-return-panel" aria-labelledby="return-panel-heading">
    <h2 id="return-panel-heading">Returns</h2>
    {error && <p role="alert" className="rc-form-error">{error}</p>}
    {notice && <p role="status" className="rc-inline-notice">{notice}</p>}
    {loading && <p role="status">Loading return activity…</p>}
    {returns.map((item) => <article className="rc-return-record" key={item.id}>
      <div><strong>{pretty(item.status)}</strong><small>Requested {new Date(item.requestedAt).toLocaleDateString()}</small></div>
      <p>{item.reason}</p>
      <ul>{item.items.map((line) => <li key={line.orderItemId}>{line.productName} · {line.quantity}{line.refundAmount > 0 ? ` · ${money(line.refundAmount, order.currency)} simulated refund` : ''}</li>)}</ul>
      {item.resolutionReason && <p>{item.resolutionReason}</p>}
    </article>)}
    {eligible && (returnableItems.length > 0 ? <form className="rc-return-form" onSubmit={(event) => void submit(event)}>
      <p>Request a return for a delivered order. Refunds are simulated and reviewed before processing.</p>
      <fieldset disabled={pending || retryPayload !== null}><legend>Select items and quantities</legend>
        {returnableItems.map((item) => {
          const remaining = item.quantity - (alreadyRequested[item.itemId] ?? 0)
          return <label className="rc-return-item" key={item.itemId}>
            <span>{item.productName}<small>{remaining} eligible</small></span>
            <input aria-label={`Return quantity for ${item.productName}`} type="number" min="0" max={remaining} value={quantities[item.itemId] ?? 0} onChange={(event) => setQuantities((current) => ({ ...current, [item.itemId]: Math.min(remaining, Math.max(0, Number(event.target.value) || 0)) }))} />
          </label>
        })}
      </fieldset>
      <label htmlFor="return-reason">Reason for return</label>
      <textarea id="return-reason" maxLength={1000} required disabled={pending || retryPayload !== null} value={reason} onChange={(event) => setReason(event.target.value)} />
      <Button type="submit" variant="secondary" disabled={pending}>{pending ? 'Sending request…' : retryPayload ? 'Retry return request' : 'Request return'}</Button>
    </form> : <p>All eligible quantities are already included in return requests.</p>)}
    {!eligible && returns.length === 0 && !loading && <p>Return requests become available after a paid order is delivered.</p>}
  </section>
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
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(order.orderNumber)
      setNotice('Order number copied.')
    } catch {
      setNotice('Select the order number above to copy it manually.')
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
      <DeliveryDetails order={order} />
      {(order.status === 'SHIPPED' || order.status === 'DELIVERED') && <CustomerTrackingPanel order={order} />}
      {order.couponCode && <p>Demo promotion {order.couponCode} applied.</p>}
      <dl className="order-totals rc-order-totals">
        <div><dt>Subtotal</dt><dd>{money(order.subtotal, order.currency)}</dd></div>
        <div><dt>Discount</dt><dd>{order.discountAmount > 0 ? `−${money(order.discountAmount, order.currency)}` : money(0, order.currency)}</dd></div>
        <div><dt>Tax</dt><dd>{money(order.taxAmount, order.currency)}</dd></div>
        <div><dt>Shipping</dt><dd>{money(order.shippingAmount, order.currency)}</dd></div>
        <div className="rc-order-grand-total"><dt>Total</dt><dd>{money(order.totalAmount, order.currency)}</dd></div>
      </dl>
      {order.status === 'PAYMENT_FAILED' && <p className="planned-banner rc-notice">Simulated payment did not complete. No money was charged. Review your cart to start a new checkout.</p>}
      <div className="rc-order-actions">
        <Button variant="secondary" size="sm" disabled={order.id !== id} onClick={() => downloadDemoInvoice(order)}>Download demo invoice</Button>
        <Button variant="secondary" size="sm" disabled={order.id !== id} onClick={() => downloadDemoOrderSummary(order)}>Download demo order summary</Button>
        {checkedOut && <Button variant="secondary" size="sm" onClick={() => void copyOrderNumber()}>Copy order number</Button>}
        {cancellable && <Button variant="danger" size="sm" disabled={pending} onClick={() => setDialogOpen(true)}>Cancel order</Button>}
      </div>
    </section>
    <section className="order-timeline rc-order-timeline"><h2>Status history</h2>{order.history.map((event) => <article key={event.eventId}><span className="rc-timeline-dot" aria-hidden="true" /><div><strong>{pretty(event.toStatus)}</strong><small>{new Date(event.createdAt).toLocaleString()}{event.reason ? ` · ${event.reason}` : ''}</small></div></article>)}</section>
    <OrderReturnPanel order={order} />
    <ConfirmDialog open={dialogOpen} label="Confirm order cancellation" title="Cancel this order?"
      description={<><p>Only confirmed orders can be cancelled before processing. Payment is simulated; cancellation does not issue a real refund.</p></>}
      confirmLabel="Cancel order" requireReason reasonLabel="Cancellation reason" pending={pending}
      onClose={() => setDialogOpen(false)} onConfirm={(reason) => void cancel(reason)} />
    <Button variant="ghost" onClick={() => navigate('/orders')}>Back to orders</Button>
  </div>
}



export function GuestOrderAccessPage() {
  const location = useLocation()
  const routeState = location.state as { accessToken?: string; order?: Order } | null
  const [token, setToken] = useState(() => {
    if (routeState?.accessToken && /^[A-Za-z0-9_-]{43}$/.test(routeState.accessToken)) return routeState.accessToken
    try { return sessionStorage.getItem(GUEST_ORDER_ACCESS_KEY) ?? '' } catch { return '' }
  })
  const [entry, setEntry] = useState(token)
  const [order, setOrder] = useState<Order | null>(routeState?.order ?? null)
  const [loading, setLoading] = useState(Boolean(token) && !routeState?.order)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!token || order) return undefined
    let active = true
    void getGuestOrder(token).then((value) => { if (active) setOrder(value) })
      .catch((failure: unknown) => {
        if (!active) return
        setError(failure instanceof ApiError && failure.status === 404
          ? 'This order could not be found with that access code. Check the code and try again.'
          : 'We could not reach the order service. Check your connection and retry with the same access code.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [order, token])

  function openOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = entry.trim()
    if (!/^[A-Za-z0-9_-]{43}$/.test(value)) { setError('Enter the 43-character private order access code.'); return }
    setOrder(null)
    setError('')
    setLoading(true)
    setToken(value)
    try { sessionStorage.setItem(GUEST_ORDER_ACCESS_KEY, value) } catch { /* Keep the code in memory for this page view. */ }
  }

  async function copyAccessCode() {
    try {
      await navigator.clipboard.writeText(token)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch { setError('Copy is unavailable in this browser. Select and copy the access code below.') }
  }

  function forgetAccess() {
    setToken('')
    setOrder(null)
    setEntry('')
    setError('')
    try { sessionStorage.removeItem(GUEST_ORDER_ACCESS_KEY) } catch { /* Storage is optional. */ }
  }

  return <main className="page-content orders-page rc-detail" data-testid="guest-order-access">
    <Link className="back-link rc-back-link" to="/catalog">Continue shopping</Link>
    <header className="rc-page-heading"><span className="eyebrow">GUEST ORDER</span><h1>{order ? 'Your order is confirmed' : 'Access a guest order'}</h1>
      <p className="page-lead">Payments are simulated for this demo storefront. No real charge was made.</p></header>
    {loading && <p role="status">Loading your order…</p>}
    {error && <p role="alert">{error}</p>}
    {order ? <section className="order-detail-card rc-order-card" aria-label="Guest order confirmation">
      <p className="eyebrow" data-testid="guest-order-number">{order.orderNumber}</p><h2>Order placed</h2>
      <OrderItems order={order} />
      <DeliveryDetails order={order} />
      {order.couponCode && <p role="status">Demo promotion {order.couponCode} applied.</p>}
      <div className="checkout-total rc-checkout-total"><strong>Total</strong><strong>{money(order.totalAmount, order.currency)}</strong></div>
      <p>Keep this private code to access your order again. Anyone with the code can view this order.</p>
      <label>Private order access code<input readOnly value={token} aria-label="Private order access code" /></label>
      <div className="rc-inline-actions"><Button variant="secondary" onClick={() => void copyAccessCode()}>{copied ? 'Copied' : 'Copy access code'}</Button><Button variant="ghost" onClick={forgetAccess}>Forget on this device</Button></div>
      <p className="field-hint">The code is not included in the page address. It is saved only for this browser tab.</p>
    </section> : !loading && <form className="order-detail-card rc-order-card" onSubmit={openOrder}>
      <label>Private order access code<input value={entry} onChange={(event) => setEntry(event.target.value)} autoComplete="off" minLength={43} maxLength={43} required /></label>
      <Button type="submit">View order</Button>
    </form>}
  </main>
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
      <DeliveryDetails order={order} />
      {['PROCESSING', 'SHIPPED', 'DELIVERED'].includes(order.status) && <AdminFulfillmentPanel order={order} onUpdated={() => setRetryToken((value) => value + 1)} />}
      <section className="order-timeline rc-order-timeline"><h2>Status history</h2>{order.history.map((event) => <p key={event.eventId}>{pretty(event.toStatus)} · {new Date(event.createdAt).toLocaleString()}</p>)}</section>
    </>}
  </div>
}
