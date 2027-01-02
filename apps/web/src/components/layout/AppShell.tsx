import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigationType } from 'react-router-dom'
import { LogOut, UserRound } from 'lucide-react'
import { useAuthActions, useAuthUser } from '../../auth-context'
import { useCart } from '../../cart-context'
import { useTheme } from '../../theme-context'
import { useDocumentMeta } from '../../lib/useDocumentMeta'
import '../../styles/aurora.css'
import { BackToTop } from './BackToTop'
import { CartBadge } from './CartBadge'
import { Footer } from './Footer'
import { Header } from './Header'
import { OfflineBanner } from './OfflineBanner'
import { ScrollProgress } from './ScrollProgress'
import { workspaceNavigation } from './nav-items'

const MobileNav = lazy(() => import('./MobileNav').then(module => ({ default: module.MobileNav })))

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation()
  const [initialLocationKey] = useState(location.key)
  const navigationType = useNavigationType()
  const previousRoute = useRef<{ key: string; pathname: string } | null>(null)
  const scrollPositions = useRef(new Map<string, number>())
  const navigation = workspaceNavigation(location.pathname)
  const user = useAuthUser()
  const { logout } = useAuthActions()
  const { cart } = useCart()
  const [menuOpen, setMenuOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [atmosphereMood, setAtmosphereMood] = useState('cream')
  const { motion, systemReducedMotion } = useTheme()
  const motionPaused = motion === 'off' || systemReducedMotion

  useDocumentMeta()

  const openMenu = useCallback(() => setMenuOpen(true), [])
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const handleLogout = useCallback(async () => {
    setLogoutError('')
    try { await logout() } catch { setLogoutError('Could not end the session. Please try again.') }
  }, [logout])

  const isActive = (href: string) => href === '/'
    ? location.pathname === href
    : location.pathname === href || location.pathname.startsWith(`${href}/`)
  const currentLabel = navigation.links.find((item) => isActive(item.href))?.label
    ?? (location.pathname.startsWith('/admin')
        ? 'Administration'
        : location.pathname.startsWith('/orders')
          ? 'Orders'
          : location.pathname.startsWith('/products')
            ? 'Product details'
            : 'Account')

  const store = navigation.label === 'Store'
  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'
  }, [])

  useLayoutEffect(() => {
    const previous = previousRoute.current
    if (!previous) {
      if (location.hash) {
        requestAnimationFrame(() => document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView())
      } else if (window.scrollY !== 0) {
        window.scrollTo(0, 0)
      }
    } else if (previous.pathname !== location.pathname) {
      scrollPositions.current.set(previous.key, window.scrollY)
      if (navigationType === 'POP') {
        const target = scrollPositions.current.get(location.key) ?? 0
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (window.scrollY !== target) window.scrollTo(0, target)
        }))
      } else if (window.scrollY !== 0) {
        window.scrollTo(0, 0)
      }
    }
    previousRoute.current = { key: location.key, pathname: location.pathname }
  }, [location.hash, location.key, location.pathname, navigationType])

  useEffect(() => {
    if (!store) return undefined
    if (!('IntersectionObserver' in window)) return undefined
    let active = true
    const observed = new WeakSet<Element>()
    const observer = new IntersectionObserver((entries) => {
      const candidates = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
      const mood = candidates[0]?.target.getAttribute('data-atmosphere')
      if (active && mood) setAtmosphereMood((current) => current === mood ? current : mood)
    }, { rootMargin: '-18% 0px -48% 0px', threshold: [0.05, 0.2, 0.45, 0.7] })
    const observeAtmospheres = () => {
      document.querySelectorAll('[data-atmosphere]').forEach((section) => {
        if (observed.has(section)) return
        observed.add(section)
        observer.observe(section)
      })
    }
    observeAtmospheres()
    const mutations = new MutationObserver(observeAtmospheres)
    mutations.observe(document.querySelector('.main-area') ?? document.body, { childList: true, subtree: true })
    return () => {
      active = false
      observer.disconnect()
      mutations.disconnect()
    }
  }, [location.pathname, store])

  return <div className={store ? 'aurora-store' : 'workspace-layout'} data-atmosphere-mood={store ? atmosphereMood : undefined}>
    {store && <div className="store-scroll-atmosphere" aria-hidden="true" />}
    <a className="skip-link" href="#main-content">Skip to main content</a>
    {location.pathname !== '/' && <ScrollProgress />}
    <Header store={store} cartCount={cart?.totalQuantity ?? 0} user={user} onLogout={() => void handleLogout()} logoutError={logoutError} menuOpen={menuOpen} onMenu={openMenu} />
    <div className="app-shell">
      {!store && <aside className="sidebar" aria-label="Administration sidebar">
        <p className="nav-caption">{navigation.label}</p>
        <nav aria-label="Main navigation">
          {navigation.links.map(({ href, label, icon: Icon }) => (
            <Link key={href} className={`nav-link ${isActive(href) ? 'active' : ''}`} to={href} aria-current={isActive(href) ? 'page' : undefined}>
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />{label}
            </Link>
          ))}
        </nav>
        <p className="nav-caption auth-nav-caption">ACCOUNT</p>
        <nav aria-label="Account navigation">
          {user ? <>
            <Link className={`nav-link ${location.pathname === '/account' ? 'active' : ''}`} to="/account" aria-current={location.pathname === '/account' ? 'page' : undefined}><UserRound size={18} aria-hidden="true" />My account</Link>
            {user.roles.includes('CUSTOMER') && <>
              <Link className={`nav-link ${location.pathname === '/cart' ? 'active' : ''}`} to="/cart" aria-current={location.pathname === '/cart' ? 'page' : undefined}>Cart <CartBadge count={cart?.totalQuantity ?? 0} /></Link>
              <Link className={`nav-link ${location.pathname.startsWith('/orders') ? 'active' : ''}`} to="/orders">My orders</Link>
            </>}
            {user.roles.includes('ADMIN') && <>
              <Link className={`nav-link ${location.pathname.startsWith('/admin/catalog') ? 'active' : ''}`} to="/admin/catalog">Admin catalog</Link>
              <Link className={`nav-link ${location.pathname.startsWith('/admin/product-media') ? 'active' : ''}`} to="/admin/product-media">Product media</Link>
              <Link className={`nav-link ${location.pathname.startsWith('/admin/customers') ? 'active' : ''}`} to="/admin/customers">Customers</Link>
              <Link className={`nav-link ${location.pathname.startsWith('/admin/orders') ? 'active' : ''}`} to="/admin/orders">Orders</Link>
            </>}
            <button className="nav-link nav-button" onClick={() => void handleLogout()}><LogOut size={18} aria-hidden="true" />Sign out</button>
          </> : <>
            <Link className="nav-link" to="/login">Sign in</Link>
            <Link className="nav-link" to="/register">Create account</Link>
          </>}
        </nav>
        {logoutError && <p className="nav-error" role="alert">{logoutError}</p>}
        <div className="profile">
          <span className="avatar" aria-hidden="true">{user ? `${user.firstName.charAt(0)}${user.lastName.charAt(0)}` : '—'}</span>
          <span><strong>{user ? `${user.firstName} ${user.lastName}` : 'Not signed in'}</strong><small>{user?.email ?? 'Guest session'}</small></span>
        </div>
      </aside>}
      <div className="main-column">
        <div className="topbar"><span className="breadcrumb">CloudResilience <span aria-hidden="true">/</span> <strong>{currentLabel}</strong></span>{motionPaused && <span className="motion-pill" role="status">Motion paused{systemReducedMotion ? ' by system setting' : ''}</span>}</div>
        <OfflineBanner onRetry={() => window.location.reload()} />
        <main className="main-area" id="main-content" tabIndex={-1}><div className={location.key === initialLocationKey ? 'route-enter route-enter-initial' : 'route-enter'} key={location.pathname}>{children}</div></main>
        <Footer />
      </div>
    </div>
    {menuOpen && <Suspense fallback={<div className="mobile-nav-loading" role="status">Opening navigation…</div>}>
      <MobileNav open={menuOpen} onClose={closeMenu} user={user} cartCount={cart?.totalQuantity ?? 0} logoutError={logoutError} onLogout={() => void handleLogout()} />
    </Suspense>}
    <BackToTop />
  </div>
}
