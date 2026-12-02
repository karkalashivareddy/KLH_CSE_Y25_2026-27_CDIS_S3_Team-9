import { useCallback, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LogOut, UserRound } from 'lucide-react'
import { useAuth } from '../../auth-context'
import { useCart } from '../../cart-context'
import { PROJECT_STATUS } from '../../content/projectStatus'
import { useTheme } from '../../theme-context'
import { useDocumentMeta } from '../../lib/useDocumentMeta'
import { BackToTop } from './BackToTop'
import { CartBadge } from './CartBadge'
import { Footer } from './Footer'
import { Header } from './Header'
import { MobileNav } from './MobileNav'
import { OfflineBanner } from './OfflineBanner'
import { ScrollProgress } from './ScrollProgress'
import { mainLinks } from './nav-items'

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation()
  const { user, loading, logout } = useAuth()
  const { cart } = useCart()
  const [menuOpen, setMenuOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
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
  const currentLabel = mainLinks.find((item) => isActive(item.href))?.label
    ?? (location.pathname === '/platform'
      ? 'Platform'
      : location.pathname.startsWith('/admin')
        ? 'Administration'
        : location.pathname.startsWith('/orders')
          ? 'Orders'
          : location.pathname.startsWith('/products')
            ? 'Product details'
            : 'Account')

  return <>
    <a className="skip-link" href="#main-content">Skip to main content</a>
    {location.pathname !== '/' && <ScrollProgress />}
    <Header menuOpen={menuOpen} onMenu={openMenu} />
    <div className="app-shell">
      <aside className="sidebar" aria-label="Workspace sidebar">
        <p className="nav-caption">WORKSPACE</p>
        <nav aria-label="Main navigation">
          {mainLinks.map(({ href, label, icon: Icon }) => (
            <Link key={href} className={`nav-link ${isActive(href) ? 'active' : ''}`} to={href} aria-current={isActive(href) ? 'page' : undefined}>
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />{label}
            </Link>
          ))}
          <Link className={`nav-link ${location.pathname === '/platform' ? 'active' : ''}`} to="/platform" aria-current={location.pathname === '/platform' ? 'page' : undefined}>
            Platform deep dive
          </Link>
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
              <Link className={`nav-link ${location.pathname.startsWith('/admin/orders') ? 'active' : ''}`} to="/admin/orders">Orders</Link>
            </>}
            <button className="nav-link nav-button" onClick={() => void handleLogout()} disabled={loading}><LogOut size={18} aria-hidden="true" />Sign out</button>
          </> : <>
            <Link className="nav-link" to="/login">Sign in</Link>
            <Link className="nav-link" to="/register">Create account</Link>
          </>}
        </nav>
        {logoutError && <p className="nav-error" role="alert">{logoutError}</p>}
        <div className="sidebar-note"><span className="status-dot" />{PROJECT_STATUS.implemented}<br /><small>{PROJECT_STATUS.inProgress}</small></div>
        <div className="profile">
          <span className="avatar" aria-hidden="true">{user ? `${user.firstName.charAt(0)}${user.lastName.charAt(0)}` : '—'}</span>
          <span><strong>{user ? `${user.firstName} ${user.lastName}` : 'Not signed in'}</strong><small>{user?.email ?? 'Guest session'}</small></span>
        </div>
      </aside>
      <div className="main-column">
        <div className="topbar"><span className="breadcrumb">CloudResilience <span aria-hidden="true">/</span> <strong>{currentLabel}</strong></span>{motionPaused && <span className="motion-pill" role="status">Motion paused{systemReducedMotion ? ' by system setting' : ''}</span>}<span className="env-pill" title={PROJECT_STATUS.environment}><span className="status-dot" aria-hidden="true" /><span className="env-pill-label">{PROJECT_STATUS.environment}</span></span></div>
        <OfflineBanner onRetry={() => window.location.reload()} />
        <main className="main-area" id="main-content" tabIndex={-1}><div className="route-enter" key={location.pathname}>{children}</div></main>
        <Footer />
      </div>
    </div>
    <MobileNav
      open={menuOpen}
      onClose={closeMenu}
      user={user}
      cartCount={cart?.totalQuantity ?? 0}
      logoutError={logoutError}
      onLogout={() => void handleLogout()}
    />
    <BackToTop />
  </>
}
