import { Suspense, lazy, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from './auth'
import { useAuth } from './auth-context'
import { ErrorBoundary } from './components/ErrorBoundary'
import { AuthLayout } from './components/layout/AuthLayout'
import { AppShell } from './components/layout/AppShell'
import { HomeCampaign } from './components/commerce/HomeCampaign'
import { CartProvider } from './cart-context'
import { MotionProvider } from './motion/MotionProvider'
import { ThemeProvider } from './ThemeProvider'
import { ToastProvider } from './components/ui/ToastProvider'
import { safeReturnPath } from './lib/safe-redirect'

export { ErrorBoundary }

const subscribeToNothing = () => () => undefined
const routeHydrationComplete = () => false

// Landing route is the only eager page. All non-landing routes, including auth
// and cart surfaces, are fetched as separate chunks on demand.
const CatalogPage = lazy(() => import('./catalog').then((module) => ({ default: module.CatalogPage })))
const CollectionsPage = lazy(() => import('./pages/CollectionsPage').then((module) => ({ default: module.CollectionsPage })))
const JournalPage = lazy(() => import('./pages/Journal').then((module) => ({ default: module.JournalPage })))
const JournalArticlePage = lazy(() => import('./pages/Journal').then((module) => ({ default: module.JournalArticlePage })))
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage').then((module) => ({ default: module.ProductDetailPage })))
const AdminCatalogPage = lazy(async () => {
  await import('./styles.css')
  return import('./pages/AdminCatalogPage').then((module) => ({ default: module.AdminCatalogPage }))
})
const AdminProductVariantsPage = lazy(async () => {
  await import('./styles.css')
  return import('./pages/AdminProductVariantsPage').then((module) => ({ default: module.AdminProductVariantsPage }))
})
const AdminProductMediaPage = lazy(async () => {
  await import('./styles.css')
  return import('./pages/AdminProductMediaPage').then((module) => ({ default: module.AdminProductMediaPage }))
})
const AdminCustomersPage = lazy(async () => {
  await import('./styles.css')
  return import('./pages/AdminCustomersPage').then((module) => ({ default: module.AdminCustomersPage }))
})
const AdminCustomerDetailPage = lazy(async () => {
  await import('./styles.css')
  return import('./pages/AdminCustomersPage').then((module) => ({ default: module.AdminCustomerDetailPage }))
})
const AdminReviewsPage = lazy(async () => {
  await import('./styles.css')
  return import('./pages/AdminReviewsPage').then((module) => ({ default: module.AdminReviewsPage }))
})
const AccountReviewsPage = lazy(() => import('./pages/AccountReviewsPage').then((module) => ({ default: module.AccountReviewsPage })))
const CheckoutPage = lazy(() => import('./checkout').then((module) => ({ default: module.CheckoutPage })))
const GuestOrderAccessPage = lazy(() => import('./orders').then((module) => ({ default: module.GuestOrderAccessPage })))
const OrderHistoryPage = lazy(() => import('./orders').then((module) => ({ default: module.OrderHistoryPage })))
const OrderDetailPage = lazy(() => import('./orders').then((module) => ({ default: module.OrderDetailPage })))
const AdminOrdersPage = lazy(async () => {
  await import('./styles.css')
  return import('./orders').then((module) => ({ default: module.AdminOrdersPage }))
})
const AdminOrderDetailPage = lazy(async () => {
  await import('./styles.css')
  return import('./orders').then((module) => ({ default: module.AdminOrderDetailPage }))
})
const AdminPromotionsPage = lazy(async () => {
  await import('./styles.css')
  return import('./pages/AdminPromotionsPage').then((module) => ({ default: module.AdminPromotionsPage }))
})
const AdminReturnsPage = lazy(async () => {
  await import('./styles.css')
  return import('./pages/AdminReturnsPage').then((module) => ({ default: module.AdminReturnsPage }))
})
const AdminAnalyticsPage = lazy(async () => {
  await import('./styles.css')
  return import('./pages/AdminAnalyticsPage').then((module) => ({ default: module.AdminAnalyticsPage }))
})
const AdminAuditPage = lazy(async () => {
  await import('./styles.css')
  return import('./pages/AdminAuditPage').then((module) => ({ default: module.AdminAuditPage }))
})
const AdminSupportPage = lazy(async () => {
  await import('./styles.css')
  return import('./pages/AdminSupportPage').then((module) => ({ default: module.AdminSupportPage }))
})
const SupportTicketsPage = lazy(() => import('./pages/SupportTicketsPage').then((module) => ({ default: module.SupportTicketsPage })))
const CartPage = lazy(() => import('./cart').then((module) => ({ default: module.CartPage })))
const LoginPage = lazy(() => import('./pages/SignInRoutes').then((module) => ({ default: module.LoginPage })))
const RegisterPage = lazy(() => import('./pages/SignInRoutes').then((module) => ({ default: module.RegisterPage })))
const AccountPage = lazy(() => import('./pages/AuthRoutes').then((module) => ({ default: module.AccountPage })))
const NotificationsPage = lazy(() => import('./pages/AuthRoutes').then((module) => ({ default: module.NotificationsPage })))
const AccountAddresses = lazy(() => import('./pages/AccountAddresses').then((module) => ({ default: module.AccountAddresses })))
const AccountSecurityPage = lazy(() => import('./pages/AccountCredentials').then((module) => ({ default: module.AccountSecurityPage })))
const RequestPasswordRecoveryPage = lazy(() => import('./pages/AccountCredentials').then((module) => ({ default: module.RequestPasswordRecoveryPage })))
const ResetPasswordPage = lazy(() => import('./pages/AccountCredentials').then((module) => ({ default: module.ResetPasswordPage })))
const ComparePage = lazy(() => import('./pages/Compare').then((module) => ({ default: module.ComparePage })))
const WishlistPage = lazy(() => import('./pages/WishlistPage').then((module) => ({ default: module.WishlistPage })))
const AdminPage = lazy(async () => {
  await import('./styles.css')
  return import('./pages/AuthRoutes').then((module) => ({ default: module.AdminPage }))
})
const NotFound = lazy(() => import('./components/NotFound').then((module) => ({ default: module.NotFound })))
function CatalogRouteHeading({ title }: { title: string }) {
  return <header className="rc-page-heading">
    <nav aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true"> / </span><Link to="/catalog">Shop</Link></nav>
    <h1>{title}</h1>
    <p>Products for work, travel and everyday use.</p>
  </header>
}

function CatalogRouteLoading() {
  return <div className="route-loading" data-testid="catalog-route-loading">
    <p role="status">Loading catalog…</p>
    <div className="skeleton" aria-hidden="true" />
  </div>
}

function CatalogRouteShell({ title }: { title: string }) {
  return <div className="page-content catalog-page rc-catalog shop-listing" data-testid="catalog-page">
    <CatalogRouteHeading title={title} />
    <Suspense fallback={<CatalogRouteLoading />}>
      <CatalogPage embedded omitHeading />
    </Suspense>
  </div>
}

function CatalogRoute() {
  const { search } = useLocation()
  const params = new URLSearchParams(search)
  const query = params.get('q')?.trim() ?? ''
  if (params.has('categoryId') && !query) return <CatalogPage />
  return <CatalogRouteShell title={query ? `Results for “${query}”` : 'Explore products'} />
}

function RouteFallback() {
  const { pathname } = useLocation()
  // Nginx serves the same pre-rendered /catalog document for query-string
  // variants. Keep this exact shell during hydration; category/search-specific
  // content is rendered by CatalogRoute once the live route tree is mounted.
  if (pathname === '/catalog') return <CatalogRouteShell title="Explore products" />
  const routeTitle = pathname === '/catalog' ? 'Explore products'
    : pathname === '/collections' || pathname.startsWith('/collections/') ? 'Considered collections'
    : pathname === '/journal' || pathname.startsWith('/journal/') ? 'The AURORA Journal'
    : pathname === '/cart' ? 'Your cart'
      : pathname === '/checkout' ? 'Checking your account'
          : pathname === '/login' ? 'Welcome back'
            : pathname === '/register' ? 'Create your account'
            : pathname.startsWith('/products/') ? 'Product details'
              : pathname === '/orders' ? 'Your orders'
                : pathname.startsWith('/account') ? 'Your account'
                  : 'CloudResilience'

  return <div className="page-content route-loading">
    <span className="eyebrow">CLOUDRESILIENCE</span>
    <h1>{routeTitle}</h1>
    <p role="status">Loading page content…</p>
    <div className="skeleton" aria-hidden="true" />
  </div>
}

/** Keep the campaign responsive first; mount the heavier home catalogue as the visitor reaches it. */
function HomeDiscovery() {
  const anchor = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const target = anchor.current
    if (!target || !('IntersectionObserver' in window)) {
      setVisible(true)
      return
    }
    let activated = false
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return
      activate()
    }, { rootMargin: '0px 0px -160px 0px', threshold: 0 })
    const activate = () => {
      if (activated) return
      activated = true
      setVisible(true)
      observer.disconnect()
      window.removeEventListener('scroll', checkPosition)
      window.removeEventListener('resize', checkPosition)
    }
    const checkPosition = () => {
      const bounds = target.getBoundingClientRect()
      if (bounds.top < window.innerHeight - 160 && bounds.bottom > 0) activate()
    }
    observer.observe(target)
    window.addEventListener('scroll', checkPosition, { passive: true })
    window.addEventListener('resize', checkPosition, { passive: true })
    const frame = window.requestAnimationFrame(checkPosition)
    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', checkPosition)
      window.removeEventListener('resize', checkPosition)
    }
  }, [])

  return <div ref={anchor} id="home-departments" className="home-discovery-anchor" tabIndex={-1}>
    {!visible && <section className="home-discovery-prompt" aria-label="Explore the CloudResilience collection">
      <span className="home-kicker">A CONSIDERED EDIT</span>
      <p>Explore objects for work, travel and home.</p>
      <Link to="/catalog">Browse all products <span aria-hidden="true">↗</span></Link>
    </section>}
    {visible && <Suspense fallback={<section className="home-discovery-loading" aria-busy="true"><span className="home-kicker">CURATING THE COLLECTION</span></section>}>
      <CatalogPage storefront omitCampaign />
    </Suspense>}
  </div>
}

const SESSION_NOTICE = 'Your session has ended. Sign in again.'

function ProtectedRoute({ children, requiredRole }: { children: ReactNode; requiredRole?: 'ADMIN' | 'CUSTOMER' }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  const [sessionExpired, setSessionExpired] = useState(false)
  useEffect(() => {
    const onExpired = () => setSessionExpired(true)
    window.addEventListener('cloudresilience:session-expired', onExpired)
    return () => window.removeEventListener('cloudresilience:session-expired', onExpired)
  }, [])
  const from = safeReturnPath(`${location.pathname}${location.search}${location.hash}`)
  if (loading) return <main className="page-content session-check" aria-busy="true"><p className="eyebrow">AURORA SIGNATURE</p><h1>One moment</h1><p role="status">Verifying your account…</p></main>
  if (!user) return <Navigate to="/login" replace state={{ from, notice: sessionExpired ? SESSION_NOTICE : undefined }} />
  if (requiredRole && !user.roles.includes(requiredRole)) return <AuthLayout title="Access denied"><p role="alert">{requiredRole === 'ADMIN' ? 'Your account does not have administrator access.' : 'Your account does not have customer access.'}</p><Link to="/account">Return to your account</Link></AuthLayout>
  return children
}

export default function App({ prerenderedRoute = false }: { prerenderedRoute?: boolean } = {}) {
  // useSyncExternalStore keeps the static route shell in place for SSR hydration,
  // then switches to the live route after hydration without an effect-driven
  // synchronous state update (and its extra render).
  const showPrerenderedRoute = useSyncExternalStore(
    subscribeToNothing,
    routeHydrationComplete,
    () => prerenderedRoute,
  )
  return <ThemeProvider>
    <MotionProvider>
      <ToastProvider>
        <AuthProvider>
          <CartProvider prefetchGuestWhileAuth={typeof window !== 'undefined' && (window.location.pathname === '/cart' || window.location.pathname === '/checkout')}>
            <ErrorBoundary>
              <AppShell>
                {showPrerenderedRoute ? <RouteFallback /> : <Suspense fallback={<RouteFallback />}>
                  <Routes>
                    <Route path="/" element={<>
                      <div className="page-content catalog-page rc-catalog store-home"><HomeCampaign /></div>
                      <HomeDiscovery />
                    </>} />
                    <Route path="/catalog" element={<CatalogRoute />} />
                    <Route path="/collections" element={<CollectionsPage />} />
                    <Route path="/collections/:slug" element={<CollectionsPage />} />
                    <Route path="/journal" element={<JournalPage />} />
                    <Route path="/journal/:slug" element={<JournalArticlePage />} />
                    <Route path="/products/:id" element={<ProductDetailPage />} />
                    <Route path="/compare" element={<ComparePage />} />
                    <Route path="/cart" element={<CartPage />} />
                    <Route path="/checkout" element={<CheckoutPage />} />
                    <Route path="/guest-order" element={<GuestOrderAccessPage />} />
                    <Route path="/orders" element={<ProtectedRoute requiredRole="CUSTOMER"><OrderHistoryPage /></ProtectedRoute>} />
                    <Route path="/orders/:id" element={<ProtectedRoute requiredRole="CUSTOMER"><OrderDetailPage /></ProtectedRoute>} />
                    <Route path="/admin/catalog" element={<ProtectedRoute requiredRole="ADMIN"><AdminCatalogPage /></ProtectedRoute>} />
                    <Route path="/admin/product-variants" element={<ProtectedRoute requiredRole="ADMIN"><AdminProductVariantsPage /></ProtectedRoute>} />
                    <Route path="/admin/product-media" element={<ProtectedRoute requiredRole="ADMIN"><AdminProductMediaPage /></ProtectedRoute>} />
                    <Route path="/admin/customers" element={<ProtectedRoute requiredRole="ADMIN"><AdminCustomersPage /></ProtectedRoute>} />
                    <Route path="/admin/customers/:customerId" element={<ProtectedRoute requiredRole="ADMIN"><AdminCustomerDetailPage /></ProtectedRoute>} />
                    <Route path="/admin/reviews" element={<ProtectedRoute requiredRole="ADMIN"><AdminReviewsPage /></ProtectedRoute>} />
                    <Route path="/admin/orders" element={<ProtectedRoute requiredRole="ADMIN"><AdminOrdersPage /></ProtectedRoute>} />
                    <Route path="/admin/orders/:id" element={<ProtectedRoute requiredRole="ADMIN"><AdminOrderDetailPage /></ProtectedRoute>} />
                    <Route path="/admin/promotions" element={<ProtectedRoute requiredRole="ADMIN"><AdminPromotionsPage /></ProtectedRoute>} />
                    <Route path="/admin/returns" element={<ProtectedRoute requiredRole="ADMIN"><AdminReturnsPage /></ProtectedRoute>} />
                    <Route path="/admin/analytics" element={<ProtectedRoute requiredRole="ADMIN"><AdminAnalyticsPage /></ProtectedRoute>} />
                    <Route path="/admin/audit" element={<ProtectedRoute requiredRole="ADMIN"><AdminAuditPage /></ProtectedRoute>} />
                    <Route path="/admin/support" element={<ProtectedRoute requiredRole="ADMIN"><AdminSupportPage /></ProtectedRoute>} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/forgot-password" element={<RequestPasswordRecoveryPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                    <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
                    <Route path="/account/wishlist" element={<ProtectedRoute requiredRole="CUSTOMER"><WishlistPage /></ProtectedRoute>} />
                    <Route path="/account/notifications" element={<ProtectedRoute requiredRole="CUSTOMER"><NotificationsPage /></ProtectedRoute>} />
                    <Route path="/account/addresses" element={<ProtectedRoute requiredRole="CUSTOMER"><AccountAddresses /></ProtectedRoute>} />
                    <Route path="/account/security" element={<ProtectedRoute requiredRole="CUSTOMER"><AccountSecurityPage /></ProtectedRoute>} />
                    <Route path="/account/support" element={<ProtectedRoute requiredRole="CUSTOMER"><SupportTicketsPage /></ProtectedRoute>} />
                    <Route path="/account/reviews" element={<ProtectedRoute requiredRole="CUSTOMER"><AccountReviewsPage /></ProtectedRoute>} />
                    <Route path="/admin" element={<ProtectedRoute requiredRole="ADMIN"><AdminPage /></ProtectedRoute>} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>}
              </AppShell>
            </ErrorBoundary>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </MotionProvider>
  </ThemeProvider>
}
