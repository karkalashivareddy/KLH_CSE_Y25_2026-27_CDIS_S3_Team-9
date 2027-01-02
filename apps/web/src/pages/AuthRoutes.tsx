import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Bell, Heart, LogOut, PackageCheck, ReceiptText, ShoppingBag, UserRound } from 'lucide-react'
import '../styles/auth.css'
import { ApiError, getDependencyHealth, getNotifications, getOrders, getOutboxSummary, getWishlist, markNotificationRead, type InAppNotification, type Order, type OutboxSummary } from '../api'
import { useAuth } from '../auth-context'
import { useCart } from '../cart-context'
import { Button } from '../components/ui/Button'
import { formatCurrency } from '../lib/formatCurrency'
import { productMedia } from '../lib/merchandiseImage'
import { loadAccountWishlist, readAccountWishlistCache, readWishlistProductIds } from '../lib/wishlist'

export { LoginPage, RegisterPage } from './SignInRoutes'

export function AccountPage() {
  const { user, logout, rename } = useAuth()
  const { cart } = useCart()
  const [logoutPending, setLogoutPending] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [orders, setOrders] = useState<Order[]>([])
  const [orderCount, setOrderCount] = useState<number | null>(null)
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [ordersError, setOrdersError] = useState('')
  const [savedCount, setSavedCount] = useState<number | null>(null)
  const [savedCountLocal, setSavedCountLocal] = useState(false)
  const [editingProfile, setEditingProfile] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileNotice, setProfileNotice] = useState('')

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setSavingProfile(true)
    setProfileError('')
    try {
      await rename({ firstName: String(fields.get('firstName') ?? '').trim(), lastName: String(fields.get('lastName') ?? '').trim() })
      setEditingProfile(false)
      setProfileNotice('Profile updated.')
    } catch (reason) {
      setProfileError(reason instanceof ApiError && [403, 404].includes(reason.status)
        ? 'Profile editing is unavailable on this server.'
        : reason instanceof Error ? reason.message : 'Profile could not be updated.')
    } finally { setSavingProfile(false) }
  }

  useEffect(() => {
    let active = true
    async function loadOrders() {
      if (!user?.roles.includes('CUSTOMER')) {
        setOrders([]); setOrderCount(0); setOrdersLoading(false); return
      }
      setOrdersLoading(true)
      try {
        const page = await getOrders(0, 5)
        if (active) { setOrders(page.content); setOrderCount(page.totalElements); setOrdersError('') }
      } catch {
        if (active) setOrdersError('Orders could not be loaded. Retry to check the latest status.')
      } finally { if (active) setOrdersLoading(false) }
    }
    void loadOrders()
    return () => { active = false }
  }, [user?.id, user?.roles])

  useEffect(() => {
    if (!user) return undefined
    const update = () => {
      const cached = readAccountWishlistCache(user.id)
      if (cached) setSavedCount(cached.size)
      void loadAccountWishlist(user.id, getWishlist).then((ids) => { setSavedCount(ids.size); setSavedCountLocal(false) }).catch((reason: unknown) => {
        if (reason instanceof ApiError && (reason.status === 403 || reason.status === 404)) {
          setSavedCount(readWishlistProductIds(user.id).length)
          setSavedCountLocal(true)
        } else setSavedCount(null)
      })
    }
    update()
    window.addEventListener('cloudresilience:wishlist-change', update)
    window.addEventListener('storage', update)
    return () => { window.removeEventListener('cloudresilience:wishlist-change', update); window.removeEventListener('storage', update) }
  }, [user])

  if (!user) return null
  async function signOut() {
    setLogoutPending(true); setLogoutError('')
    try { await logout() }
    catch { setLogoutError('Your session could not be ended. Please try again.'); setLogoutPending(false) }
  }
  const initials = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase()
  const transitCount = orders.filter((order) => order.status === 'SHIPPED').length
  const latest = orders[0]
  return <div className="account-lounge-wrap page-content" data-testid="account-page">
    <header className="account-lounge-banner">
      <div className="account-lounge-avatar" aria-hidden="true">{initials}</div>
      <div><span>YOUR PERSONAL SPACE</span><h1>Welcome back, {user.firstName}.</h1><p>Your orders and everyday essentials, together.</p></div>
      <span className="account-lounge-mark" aria-hidden="true">A</span>
    </header>
    <div className="account-lounge-layout">
      <aside className="account-lounge-nav" aria-label="Customer account">
        <Link className="is-current" to="/account"><UserRound size={17} aria-hidden="true"/>Overview</Link>
        {user.roles.includes('CUSTOMER') && <>
          <Link to="/orders"><PackageCheck size={17} aria-hidden="true"/>My orders</Link>
          <Link to="/account/wishlist"><Heart size={17} aria-hidden="true"/>Wishlist</Link>
          <Link to="/account/notifications"><Bell size={17} aria-hidden="true"/>Notifications</Link>
          <Link to="/account/addresses"><PackageCheck size={17} aria-hidden="true"/>Saved addresses</Link>
          <Link to="/account/security"><UserRound size={17} aria-hidden="true"/>Account security</Link>
          <Link to="/account/support"><Bell size={17} aria-hidden="true"/>Support requests</Link>
          <Link to="/account/reviews"><ReceiptText size={17} aria-hidden="true"/>Your reviews</Link>
          <Link to="/cart"><ShoppingBag size={17} aria-hidden="true"/>Shopping bag</Link>
        </>}
        <a href="#account-details"><UserRound size={17} aria-hidden="true"/>Personal details</a>
        {user.roles.includes('ADMIN') && <Link to="/admin">Store administration <ArrowUpRight size={16} aria-hidden="true"/></Link>}
        <button type="button" onClick={() => void signOut()} disabled={logoutPending}><LogOut size={17} aria-hidden="true"/>{logoutPending ? 'Signing out…' : 'Sign out'}</button>
      </aside>
      <section className="account-lounge-main" aria-label="Account overview">
        <div className="account-lounge-heading"><span>THE AURORA EDIT</span><h2>Your account</h2><p>A clear view of your saved products and recent shopping.</p></div>
        <div className="account-summary-grid" aria-label="Account summary">
          <Link to="/orders" className="account-summary-card"><ReceiptText size={19} aria-hidden="true"/><strong>{ordersLoading ? '—' : orderCount ?? '—'}</strong><span>Orders</span></Link>
          <Link to="/orders" className="account-summary-card"><PackageCheck size={19} aria-hidden="true"/><strong>{ordersLoading ? '—' : transitCount}</strong><span>In transit</span></Link>
          <Link to="/account/wishlist" className="account-summary-card"><Heart size={19} aria-hidden="true"/><strong>{savedCount ?? '—'}</strong><span>Saved products{savedCountLocal && <small>in this browser</small>}</span></Link>
          <Link to="/cart" className="account-summary-card"><ShoppingBag size={19} aria-hidden="true"/><strong>{cart?.totalQuantity ?? 0}</strong><span>Bag items</span></Link>
        </div>
        <section className="account-recent-orders" aria-labelledby="account-recent-title">
          <div className="account-section-heading"><h3 id="account-recent-title">Your recent order</h3><Link to="/orders">View order history <ArrowUpRight size={15} aria-hidden="true"/></Link></div>
          {ordersLoading ? <p role="status">Loading your orders…</p> : ordersError ? <div className="account-inline-error"><p role="alert">{ordersError}</p><Button variant="secondary" size="sm" onClick={() => { setOrdersError(''); setOrdersLoading(true); void getOrders(0, 5).then(page => { setOrders(page.content); setOrderCount(page.totalElements) }).catch(() => setOrdersError('Orders could not be loaded. Retry to check the latest status.')).finally(() => setOrdersLoading(false)) }}>Retry</Button></div> : latest ? <article className="account-recent-order">
            {latest.items[0] && productMedia(latest.items[0].sku) ? <img src={productMedia(latest.items[0].sku)?.primary} alt={productMedia(latest.items[0].sku)?.alt ?? ''} width="88" height="110" loading="lazy"/> : <span className="account-order-image-empty" aria-label="No verified product photo available"><PackageCheck size={21} aria-hidden="true"/></span>}
            <div><span className="account-order-label">{latest.orderNumber}</span><strong>{latest.items[0]?.productName ?? 'Order details'}</strong><time dateTime={latest.createdAt}>{new Date(latest.createdAt).toLocaleDateString()}</time><span className="account-order-status">{latest.status.replaceAll('_', ' ').toLowerCase()}</span></div>
            <div className="account-recent-total"><strong>{formatCurrency(latest.totalAmount, latest.currency)}</strong><Link to={`/orders/${latest.id}`}>View order details</Link></div>
          </article> : <div className="account-empty-order"><p>{user.roles.includes('CUSTOMER') ? 'Your order history will appear here after your first purchase.' : 'No customer orders are available on this account.'}</p><Link to="/catalog">Explore the collection</Link></div>}
        </section>
        <section className="account-profile-details" id="account-details" aria-labelledby="account-details-title">
          <div><span className="account-eyebrow">PROFILE</span><h3 id="account-details-title">Personal details</h3><p>These are the details currently attached to your sign-in profile.</p></div>
          <dl className="account-details"><div><dt>Name</dt><dd>{user.firstName} {user.lastName}</dd></div><div className="account-email-row"><dt>Email</dt><dd className="account-email">{user.email}</dd></div></dl>
          {user.roles.includes('CUSTOMER') && (editingProfile
            ? <form className="auth-form" onSubmit={(event) => void saveProfile(event)}>
              <label htmlFor="profile-first-name">First name</label><input id="profile-first-name" name="firstName" autoComplete="given-name" maxLength={80} required defaultValue={user.firstName} disabled={savingProfile} />
              <label htmlFor="profile-last-name">Last name</label><input id="profile-last-name" name="lastName" autoComplete="family-name" maxLength={80} required defaultValue={user.lastName} disabled={savingProfile} />
              {profileError && <p role="alert">{profileError}</p>}
              <div className="rc-inline-actions"><Button type="submit" disabled={savingProfile}>Save profile</Button><Button type="button" variant="ghost" disabled={savingProfile} onClick={() => setEditingProfile(false)}>Cancel</Button></div>
            </form>
            : <Button variant="secondary" onClick={() => { setEditingProfile(true); setProfileError(''); setProfileNotice('') }}>Edit profile</Button>)}
          {profileNotice && <p role="status">{profileNotice}</p>}
        </section>
        {logoutError && <p role="alert" className="form-error">{logoutError}</p>}
      </section>
    </div>
  </div>
}

export function NotificationsPage() {
  const [items, setItems] = useState<InAppNotification[]>([])
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function load(firstPage = true) {
    if (firstPage) setLoading(true)
    else setLoadingMore(true)
    setError('')
    const target = firstPage ? 0 : page + 1
    try {
      const result = await getNotifications(target, 50)
      setItems((current) => firstPage ? result.content : [...current, ...result.content])
      setPage(result.page)
      setTotalPages(result.totalPages)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Notifications could not be loaded.')
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  useEffect(() => {
    let active = true
    void getNotifications(0, 50).then((result) => {
      if (active) { setItems(result.content); setPage(result.page); setTotalPages(result.totalPages) }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : 'Notifications could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function markRead(item: InAppNotification) {
    if (item.readAt || pendingId) return
    setPendingId(item.id)
    setError('')
    try {
      await markNotificationRead(item.id)
      await load()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'This notification could not be marked as read.')
    } finally { setPendingId(null) }
  }

  const unreadCount = items.filter((item) => !item.readAt).length
  return <main className="page-content account-notifications">
    <header className="rc-page-heading"><div><span className="rc-eyebrow">YOUR ACCOUNT</span><h1>Notifications</h1><p>Order updates recorded for your account.</p></div><span className="account-notification-count" aria-label={`${unreadCount} unread notifications`}>{unreadCount} unread</span></header>
    {error && <div className="rc-inline-error" role="alert"><p>{error}</p><Button variant="secondary" size="sm" onClick={() => void load()}>Retry</Button></div>}
    {loading ? <section className="account-notification-list rc-skeleton-lines" aria-label="Loading notifications"><span className="rc-skeleton-line rc-skeleton-line-wide"/><span className="rc-skeleton-line rc-skeleton-line-short"/></section> : items.length ? <section className="account-notification-list" aria-label="Order notifications">
      {items.map((item) => <article key={item.id} className={`account-notification${item.readAt ? ' is-read' : ' is-unread'}`}>
        <span className="account-notification-icon" aria-hidden="true"><Bell size={18}/></span>
        <div className="account-notification-copy"><div><strong>{item.title}</strong>{!item.readAt && <span className="account-notification-dot" aria-label="Unread"/>}</div><p>{item.body}</p><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>{item.orderId && <Link to={`/orders/${item.orderId}`}>View order</Link>}</div>
        {!item.readAt && <Button variant="ghost" size="sm" disabled={pendingId === item.id} onClick={() => void markRead(item)}>{pendingId === item.id ? 'Saving…' : 'Mark read'}</Button>}
      </article>)}
      {page + 1 < totalPages && <Button variant="secondary" onClick={() => void load(false)} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'Load more'}</Button>}
    </section> : <section className="rc-empty-state"><Bell size={24} aria-hidden="true"/><h2>You’re all caught up</h2><p>Order notifications will appear here when there is an update to share.</p></section>}
  </main>
}

export function AdminPage() {
  const [summary, setSummary] = useState<OutboxSummary | null>(null)
  const [health, setHealth] = useState<Record<string, string>>({})
  const [error, setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function refresh() {
      try {
        const [result, dependencies] = await Promise.allSettled([getOutboxSummary(controller.signal), getDependencyHealth(controller.signal)])
        if (!controller.signal.aborted) {
          setHealth(dependencies.status === 'fulfilled' ? dependencies.value : {})
          setSummary(result.status === 'fulfilled' ? result.value : null)
          setError(result.status === 'rejected')
        }
      } catch {
        if (!controller.signal.aborted) setError(true)
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 15000)
      }
    }
    void refresh()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [])
  return <div className="page-content info-page">
    <h1>Administration</h1>
    <nav className="cluster" aria-label="Business operations">
      <Link className="button button-primary button-md" to="/admin/orders">Manage orders</Link>
      <Link className="button button-secondary button-md" to="/admin/catalog">Manage catalog and inventory</Link>
      <Link className="button button-secondary button-md" to="/admin/product-media">Manage product media</Link>
      <Link className="button button-secondary button-md" to="/admin/customers">Manage customers</Link>
      <Link className="button button-secondary button-md" to="/admin/product-variants">Manage product variants</Link>
      <Link className="button button-secondary button-md" to="/admin/reviews">Moderate product reviews</Link>
      <Link className="button button-secondary button-md" to="/admin/promotions">Manage promotions</Link>
      <Link className="button button-secondary button-md" to="/admin/returns">Manage returns and refunds</Link>
      <Link className="button button-secondary button-md" to="/admin/support">Manage support requests</Link>
    </nav>
    <section aria-labelledby="event-processing">
      <h2 id="event-processing">Event processing</h2>
      {error ? <p role="status">Event counts are unavailable. Retrying in 15 seconds.</p> : summary ?
        <dl className="account-details">{(['pending', 'processing', 'published', 'failed'] as const).map(status =>
          <div key={status}><dt>{status[0].toUpperCase() + status.slice(1)}</dt><dd>{summary[status]}</dd></div>)}
          {summary.oldestPendingAgeSeconds !== null && <div><dt>Oldest pending event</dt><dd>{summary.oldestPendingAgeSeconds} seconds</dd></div>}
        </dl> : <p role="status">Loading event counts?</p>}
    </section>
    <section aria-label="Service health">
      <h2>Service health</h2>
      <dl className="account-details">{Object.entries({ readiness: 'API readiness', db: 'PostgreSQL', redis: 'Redis sessions', rabbit: 'RabbitMQ' }).map(([key, label]) =>
        <div key={key}><dt>{label}</dt><dd>{health[key] ?? 'Unavailable'}</dd></div>)}</dl>
    </section>
  </div>
}
