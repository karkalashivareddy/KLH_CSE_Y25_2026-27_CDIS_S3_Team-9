import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { checkout, checkoutAsGuest, getSavedAddresses, quotePromotion, type DeliveryMethod, type PromotionQuote, type SavedAddress } from './api'
import { ShippingFields } from './components/commerce/ShippingFields'
import { ErrorPanel, OfflineNotice, SkeletonLines } from './components/commerce/CommerceStates'
import { useOffline } from './components/commerce/useOffline'
import { Button } from './components/ui/Button'
import { useAuth } from './auth-context'
import { useCart } from './cart-context'
import { formatCurrency } from './lib/formatCurrency'
import { readShippingAddress } from './lib/shipping-address'
import { checkoutAttemptKey, GUEST_ORDER_ACCESS_KEY } from './lib/checkoutStorage'

const money = formatCurrency

export function CheckoutForm() {
  const { cart, loading, error: cartError, refresh } = useCart()
  const { user, loading: authLoading } = useAuth()
  const isCustomer = Boolean(user?.roles.includes('CUSTOMER'))
  const offline = useOffline()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const pendingRef = useRef(false)
  const idempotencyKey = useRef('')

  const addressForm = useRef<HTMLFormElement>(null)
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([])
  const [selectedAddress, setSelectedAddress] = useState('')
  const [couponCode, setCouponCode] = useState('')
  const [couponQuote, setCouponQuote] = useState<PromotionQuote | null>(null)
  const [couponError, setCouponError] = useState('')
  const [couponPending, setCouponPending] = useState(false)
  useEffect(() => {
    if (!isCustomer) return undefined
    let active = true
    void getSavedAddresses().then((rows) => {
      if (active && Array.isArray(rows)) setSavedAddresses(rows)
    }).catch(() => { /* Manual address entry is available independently. */ })
    return () => { active = false }
  }, [isCustomer])
  async function submit() {
    const form = addressForm.current
    if (!form || !form.reportValidity()) return
    const address = readShippingAddress(form)
    const deliveryMethod = new FormData(form).get('deliveryMethod')
    if (deliveryMethod !== 'STANDARD_DEMO') {
      setError('Choose a delivery option to continue.')
      return
    }
    if (!cart?.items.length || pendingRef.current) return
    if (couponCode.trim() && (!couponQuote?.applied || couponQuote.code !== couponCode.trim().toUpperCase())) {
      setError('Apply and validate the promotion code before placing the order.')
      return
    }
    const acceptedCoupon = couponQuote?.applied && couponQuote.code === couponCode.trim().toUpperCase() ? couponQuote.code : undefined
    pendingRef.current = true
    setPending(true)
    setError('')
    if (!idempotencyKey.current) {
      try { idempotencyKey.current = sessionStorage.getItem(checkoutAttemptKey(cart.cartId)) ?? '' } catch { /* Use an in-memory key when storage is disabled. */ }
      if (!idempotencyKey.current) idempotencyKey.current = globalThis.crypto?.randomUUID?.() ?? `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`
      try { sessionStorage.setItem(checkoutAttemptKey(cart.cartId), idempotencyKey.current) } catch { /* Keep the attempt protected in memory for this page view. */ }
    }
    const key = idempotencyKey.current
    try {
      if (!isCustomer) {
        const email = String(new FormData(form).get('email') ?? '').trim()
        const result = await checkoutAsGuest(email, address, key, deliveryMethod as DeliveryMethod, acceptedCoupon)
        try { sessionStorage.removeItem(checkoutAttemptKey(cart.cartId)) } catch { /* Session storage is optional. */ }
        try { sessionStorage.setItem(GUEST_ORDER_ACCESS_KEY, result.accessToken) } catch { /* The navigation state retains the access code for this tab. */ }
        await refresh()
        navigate('/guest-order', { replace: true, state: { accessToken: result.accessToken, order: result.order } })
        return
      }
      const order = await checkout(cart.items.map(({ productId, quantity }) => ({ productId, quantity })), key, address, deliveryMethod as DeliveryMethod, acceptedCoupon)
      try { sessionStorage.removeItem(checkoutAttemptKey(cart.cartId)) } catch { /* Session storage is optional. */ }
      await refresh()
      navigate(`/orders/${order.id}`, { replace: true, state: { checkoutComplete: true } })
    } catch (failure) {
      // Reuse the same key after ambiguous failures so a delayed response cannot create a duplicate order.
      setError(failure instanceof Error ? `${failure.message} Your cart has not been ordered.` : 'Your cart has not been ordered. Checkout could not be completed.')
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  function newAttempt() {
    idempotencyKey.current = ''
    try { sessionStorage.removeItem(checkoutAttemptKey(cart?.cartId ?? null)) } catch { /* Session storage is optional. */ }
    setError('')
  }

  async function applyCoupon() {
    const code = couponCode.trim()
    if (!code) { setCouponError('Enter a promotion code.'); setCouponQuote(null); return }
    setCouponPending(true)
    setCouponError('')
    setCouponQuote(null)
    try {
      const result = await quotePromotion(code)
      if (!result.applied) { setCouponError(result.message); return }
      setCouponQuote(result)
      setCouponCode(result.code)
    } catch (failure) {
      setCouponError(failure instanceof Error ? failure.message : 'Promotion check failed. Try again.')
    } finally { setCouponPending(false) }
  }

  if (authLoading || loading && !cart) return <div className="page-content orders-page rc-detail" data-testid="checkout-loading"><header className="rc-page-heading"><span className="eyebrow">SECURE CHECKOUT</span><h1>Checkout</h1><p className="page-lead" role="status">Checking your account and current cart before continuing.</p></header><SkeletonLines rows={5} testId="checkout-skeleton" /></div>
  if (cartError && !cart) return <div className="page-content orders-page rc-detail"><h1>Cart unavailable</h1><ErrorPanel message={cartError} testId="checkout-cart-error" onRetry={() => void refresh()} /></div>
  if (!cart?.items.length) return <div className="page-content orders-page rc-empty-page" data-testid="checkout-empty"><h1>Nothing to check out</h1><p>Your cart is empty. Add items before starting checkout.</p><Link className="button-link" to="/catalog">Browse catalog</Link></div>

  return <div className="page-content orders-page rc-checkout" data-testid="checkout-page">
    <Link className="back-link rc-back-link" to="/cart"><span aria-hidden="true">←</span> Back to cart</Link>
    {offline && <OfflineNotice onRetry={() => void submit()} />}
    <header className="rc-page-heading"><span className="eyebrow">SECURE CHECKOUT</span><h1>Review and place order</h1><p className="page-lead">Prices and stock are verified by the server. This checkout uses a simulated payment; no real payment details or charges are involved.</p></header>
    <p className="rc-simulated-notice"><strong>Simulated payment: no real charge.</strong> No payment details are collected.</p>
    {error && <div role="alert" data-testid="checkout-error">
      <p>{error}</p>
      <div className="rc-inline-actions"><Button variant="secondary" size="sm" onClick={() => void submit()}>Retry same attempt</Button><Button variant="ghost" size="sm" onClick={newAttempt}>Start new attempt</Button></div>
    </div>}
    <section className="rc-checkout-assurance" aria-label="Checkout safeguards">
      <div><span className="rc-source-dot" aria-hidden="true" /><strong>Server-verified</strong><p>Stock and prices are rechecked by the API when the order is placed.</p></div>
      <div><span className="rc-source-dot" aria-hidden="true" /><strong>Duplicate-safe retry</strong><p>Retry reuses the same key; start a new attempt only after changing the request.</p></div>
      <div><span className="rc-source-dot" aria-hidden="true" /><strong>Simulated only</strong><p>No payment details are collected and no charge is made.</p></div>
    </section>
    {!isCustomer && <p className="rc-inline-notice" data-testid="guest-checkout-note">Checking out as a guest. You can create an account later; your order is protected by a private access code.</p>}
    <form ref={addressForm} id="checkout-shipping" className="order-detail-card rc-order-card"
      onSubmit={(event) => { event.preventDefault(); void submit() }}>
      <fieldset disabled={pending}><legend>{isCustomer ? 'Shipping address' : 'Contact and shipping'}</legend>
        {!isCustomer && <label>Email for order updates<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>}
        {isCustomer && savedAddresses.length > 0 && <label>Use a saved address<select value={selectedAddress} onChange={(event) => setSelectedAddress(event.target.value)}>
          <option value="">Enter an address manually</option>
          {savedAddresses.map((address) => <option key={address.id} value={address.id}>{address.label}{address.isDefault ? ' (Default)' : ''}</option>)}
        </select></label>}
        <ShippingFields key={selectedAddress} address={savedAddresses.find((entry) => entry.id === selectedAddress)?.shipping} />
        <fieldset className="rc-delivery-choice"><legend>Delivery option</legend>
          <label><input type="radio" name="deliveryMethod" value="STANDARD_DEMO" required />
            <span><strong>Standard delivery (demo)</strong><small>Sample estimate: 5–7 business days; not guaranteed. No carrier service is connected.</small><small>Shipping charge: {money(0, cart.currency)}</small></span>
          </label>
        </fieldset>
      </fieldset>
    </form>
    <section className="order-detail-card rc-order-card rc-coupon-panel" aria-label="Promotion code">
      <label htmlFor="checkout-coupon">Demo promotion code</label>
      <div className="rc-coupon-controls"><input id="checkout-coupon" value={couponCode} maxLength={32}
        autoComplete="off" onChange={(event) => { setCouponCode(event.target.value); setCouponQuote(null); setCouponError(''); newAttempt() }} />
        <Button type="button" variant="secondary" disabled={couponPending || pending} onClick={() => void applyCoupon()}>{couponPending ? 'Checking…' : 'Apply code'}</Button></div>
      <p className="field-hint">Demo offer: AURORA10 gives 10% off eligible items, once per customer. Final eligibility is rechecked when the order is placed.</p>
      {couponError && <p role="alert">{couponError}</p>}
      {couponQuote?.applied && <p role="status">{couponQuote.message} {couponQuote.code}: −{money(couponQuote.discountAmount, couponQuote.currency)}.</p>}
    </section>
    <section className="order-detail-card rc-order-card" aria-busy={pending}>
      <div className="order-items rc-order-items">{cart.items.map((item) => <article className="order-line rc-order-line" key={item.itemId}>
        <div><strong>{item.name}</strong><small>{item.sku} · {item.quantity} × {money(item.unitPrice, item.currency)}</small>{(!item.productAvailable || item.availableQuantity < item.quantity) && <small className="availability-warning">Availability will be verified at checkout.</small>}</div>
        <strong>{money(item.lineTotal, item.currency)}</strong>
      </article>)}</div>
      {couponQuote?.applied && <div className="checkout-total rc-checkout-total"><strong>Promotion · {couponQuote.code}</strong><strong>−{money(couponQuote.discountAmount, cart.currency)}</strong></div>}
      <div className="checkout-total rc-checkout-total"><span><strong>Current estimated total</strong><small>Shipping {money(0, cart.currency)} · taxes are currently zero. The server recalculates the final amount.</small></span><strong>{money(couponQuote?.applied ? couponQuote.totalAfterDiscount : cart.subtotal, cart.currency)}</strong></div>
      <p className="field-hint rc-field-hint">The server calculates the final amount from current catalog prices. Shipping and taxes are currently zero; any eligible demo discount is shown above.</p>
      {pending && <p role="status" className="rc-refresh">Checking stock and simulating payment…</p>}
      <Button disabled={pending} type="submit" form="checkout-shipping">{pending ? 'Processing simulated payment…' : `Place order · ${money(couponQuote?.applied ? couponQuote.totalAfterDiscount : cart.subtotal, cart.currency)}`}</Button>
    </section>
  </div>
}

