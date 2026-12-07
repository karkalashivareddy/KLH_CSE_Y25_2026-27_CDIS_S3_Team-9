import { formatCurrency } from './lib/formatCurrency'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import './styles/routes-commerce.css'
import { type CartItem } from './api'
import { useAuth } from './auth-context'
import { useCart } from './cart-context'
import { Button } from './components/ui/Button'
import { ConfirmDialog, ErrorPanel, OfflineNotice, RefreshBadge } from './components/commerce/CommerceStates'
import { useOffline } from './components/commerce/useOffline'

// eslint-disable-next-line react-refresh/only-export-components
export { CartProvider, useCart } from './cart-context'

function CartThumbnail({ sku }: { sku: string }) {
  const [src, setSrc] = useState<string>()

  useEffect(() => {
    let active = true
    void import('./lib/merchandiseImage').then(({ merchandiseImage }) => {
      if (active) setSrc(merchandiseImage(sku))
    }).catch(() => undefined)
    return () => { active = false }
  }, [sku])

  return src
    ? <img className="cart-thumb" src={src} width="64" height="64" alt="" />
    : <span className="cart-product-mark rc-product-mark" aria-hidden="true">CR</span>
}

export function CartPage() {
  const { user, loading: authLoading } = useAuth()
  const offline = useOffline()
  const { cart, loading, initialized, error, refresh, update, remove, clear } = useCart()
  const [actionError, setActionError] = useState('')
  const [pending, setPending] = useState('')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [announcement, setAnnouncement] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const pendingRef = useRef(false)
  const committed = useRef<Record<string, number>>({})
  const previousCount = useRef<number | null>(null)

  useEffect(() => {
    if (!authLoading && !user && !initialized) void refresh()
  }, [authLoading, initialized, refresh, user])

  useEffect(() => {
    if (!cart) return
    const count = cart.totalQuantity
    if (previousCount.current === null) { previousCount.current = count; return }
    if (previousCount.current !== count) {
      previousCount.current = count
      setAnnouncement(`Cart updated. ${count} items in your cart.`)
    }
  }, [cart])

  async function run(key: string, action: () => Promise<void>) {
    if (pendingRef.current) return false
    pendingRef.current = true
    setPending(key)
    setActionError('')
    let succeeded = true
    try { await action() }
    catch (reason) {
      succeeded = false
      delete committed.current[key]
      setActionError(reason instanceof Error ? reason.message : 'Cart update failed.')
    } finally {
      setPending('')
      pendingRef.current = false
    }
    return succeeded
  }

  async function commitQuantity(item: CartItem) {
    const raw = drafts[item.itemId] ?? String(item.quantity)
    const quantity = Number(raw)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 9999 || quantity === item.quantity) return
    if (committed.current[item.itemId] === quantity) return
    committed.current[item.itemId] = quantity
    const succeeded = await run(item.itemId, () => update(item.itemId, quantity))
    if (succeeded) setDrafts((current) => {
      const next = { ...current }
      delete next[item.itemId]
      return next
    })
  }

  if (error && !cart) return <div className="page-content cart-page rc-cart" data-testid="cart-page"><header className="rc-page-heading"><span className="eyebrow">YOUR CART</span><h1>Cart unavailable</h1></header>{offline && <OfflineNotice onRetry={() => void refresh()} />}{!offline && <><p role="alert">{error}</p><Button variant="secondary" onClick={() => void refresh()}>Retry</Button></>}</div>
  if ((loading || authLoading || !initialized) && !cart) return <div className="page-content cart-page rc-cart" data-testid="cart-loading"><header className="rc-page-heading"><span className="eyebrow">YOUR CART</span><h1>Your shopping cart</h1><p className="page-lead" role="status">Checking your cart and current availability…</p></header><div className="cart-skeleton rc-skeleton-cart" aria-hidden="true" data-testid="cart-skeleton" /></div>

  const items = cart?.items ?? []
  return <div className="page-content cart-page rc-cart" data-testid="cart-page">
    <header className="rc-page-heading"><span className="eyebrow">YOUR SHOPPING CART</span><h1>Cart <span className="cart-count rc-count" aria-hidden="true" data-testid="cart-count">{cart?.totalQuantity ?? 0}</span></h1></header>
    <p className="rc-visually-hidden" role="status" aria-live="polite" data-testid="cart-announcement">{announcement}</p>
    {offline && <OfflineNotice onRetry={() => void refresh()} />}
    {(error || actionError) && <ErrorPanel message={actionError || error} testId="cart-error" onRetry={() => void refresh()} />}
    {loading && cart && <RefreshBadge label="Refreshing cart…" testId="cart-refreshing" />}
    {items.length === 0 ? <section className="empty-state cart-empty rc-empty" data-testid="cart-empty"><span aria-hidden="true">🛍</span><h2>Your cart is empty</h2><p>Browse the catalog and add products when you find something you like.</p><Link className="button-link" to="/catalog">Explore products</Link></section> : <div className="cart-layout rc-cart-layout">
      <section className="cart-items rc-cart-items" aria-label="Cart items" aria-busy={Boolean(pending)}>{items.map((item) => <article className="cart-line rc-cart-line" key={item.itemId} data-testid="cart-line">
        <div className="cart-product rc-cart-product"><CartThumbnail sku={item.sku} /><div><h2>{item.name}</h2><small>{item.sku}</small>{!item.productAvailable && <p className="availability-warning rc-availability-warning" role="status">This product is no longer active. Remove it before checkout.</p>}<p className={item.availableQuantity < item.quantity ? 'availability-warning rc-availability-warning' : 'availability-good rc-availability-good'}>{item.availableQuantity === 0 ? 'Currently unavailable' : 'In stock'}{item.availableQuantity < item.quantity && item.availableQuantity > 0 ? ' Quantity exceeds current availability.' : ''}</p></div></div>
        <div className="cart-line-price rc-line-price"><strong>{formatCurrency(item.lineTotal, item.currency)}</strong><small>{formatCurrency(item.unitPrice, item.currency)} each</small></div>
        <div className="rc-quantity-field">
          <label htmlFor={`cart-qty-${item.itemId}`}>Quantity</label>
          <input id={`cart-qty-${item.itemId}`} aria-label={`Quantity for ${item.name}`} aria-describedby={`cart-qty-hint-${item.itemId}`} type="number" min="1" max="9999" inputMode="numeric" autoComplete="off" value={drafts[item.itemId] ?? String(item.quantity)} disabled={pending === item.itemId}
            onChange={(event) => setDrafts((current) => ({ ...current, [item.itemId]: event.target.value }))}
            onBlur={() => { void commitQuantity(item) }}
            onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void commitQuantity(item) } }} />
          <small className="rc-field-hint" id={`cart-qty-hint-${item.itemId}`}>Press Enter or leave the field to save.</small>
        </div>
        <Button variant="ghost" size="sm" className="text-button remove-item rc-remove-item" disabled={pending === item.itemId} onClick={() => void run(item.itemId, () => remove(item.itemId))}>Remove</Button>
      </article>)}</section>
      <aside className="cart-summary rc-cart-summary"><h2>Order summary</h2><p className="rc-summary-status"><span className="rc-source-dot" aria-hidden="true" />Live API cart · no stock reserved</p><div><span>Items</span><span>{cart?.itemCount ?? 0} lines · {cart?.totalQuantity ?? 0} total</span></div><div className="cart-subtotal"><strong>Current subtotal</strong><strong>{formatCurrency(cart?.subtotal ?? 0, cart?.currency ?? 'INR')}</strong></div><p>Prices use the current catalog price.</p>
          <p>Availability and price will be checked again at checkout. Adding items does not reserve stock.</p>
          {!user || user.roles.includes('CUSTOMER') ? <Link className="button-link rc-primary-link" to="/checkout">Continue to checkout</Link>
            : <p className="field-hint" role="status">Checkout is available to customer accounts and guests. Sign out to continue as a guest.</p>}
          <Button variant="ghost" className="text-button clear-cart" disabled={Boolean(pending)} onClick={() => setConfirmClear(true)}>Clear cart</Button></aside>
    </div>}
    <ConfirmDialog open={confirmClear} label="Clear cart confirmation" title="Remove every item from your cart?"
      description={<p>This cannot be undone. Availability and price are checked again at checkout.</p>}
      confirmLabel="Clear cart" pending={pending === 'clear'} onClose={() => setConfirmClear(false)}
      onConfirm={() => { setConfirmClear(false); void run('clear', clear) }} />
  </div>
}
