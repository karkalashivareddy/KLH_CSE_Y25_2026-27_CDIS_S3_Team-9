import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from './auth'
import { useAuth } from './auth-context'
import { ErrorBoundary } from './components/ErrorBoundary'
import { AuthLayout } from './components/layout/AuthLayout'
import { AppShell } from './components/layout/AppShell'
import { CartProvider } from './cart-context'
import { MotionProvider } from './motion/MotionProvider'
import { ThemeProvider } from './ThemeProvider'
import { ToastProvider } from './components/ui/ToastProvider'
import { safeReturnPath } from './lib/safe-redirect'

export { ErrorBoundary }

// Landing route is the only eager page. All non-landing routes, including auth
// and cart surfaces, are fetched as separate chunks on demand.
const OverviewPage = lazy(() => import('./pages/Overview').then((module) => ({ default: module.OverviewPage })))
const CatalogPage = lazy(() => import('./catalog').then((module) => ({ default: module.CatalogPage })))
const ProductDetailPage = lazy(() => import('./catalog').then((module) => ({ default: module.ProductDetailPage })))
const AdminCatalogPage = lazy(() => import('./catalog').then((module) => ({ default: module.AdminCatalogPage })))
const CheckoutPage = lazy(() => import('./orders').then((module) => ({ default: module.CheckoutPage })))
const OrderHistoryPage = lazy(() => import('./orders').then((module) => ({ default: module.OrderHistoryPage })))
const OrderDetailPage = lazy(() => import('./orders').then((module) => ({ default: module.OrderDetailPage })))
const AdminOrdersPage = lazy(() => import('./orders').then((module) => ({ default: module.AdminOrdersPage })))
const AdminOrderDetailPage = lazy(() => import('./orders').then((module) => ({ default: module.AdminOrderDetailPage })))
const CartPage = lazy(() => import('./cart').then((module) => ({ default: module.CartPage })))
const ArchitecturePage = lazy(() => import('./pages/Architecture').then((module) => ({ default: module.ArchitecturePage })))
const RecoveryPage = lazy(() => import('./pages/Recovery').then((module) => ({ default: module.RecoveryPage })))
const PlatformPage = lazy(() => import('./pages/Platform').then((module) => ({ default: module.PlatformPage })))
const LoginPage = lazy(() => import('./pages/AuthRoutes').then((module) => ({ default: module.LoginPage })))
const RegisterPage = lazy(() => import('./pages/AuthRoutes').then((module) => ({ default: module.RegisterPage })))
const AccountPage = lazy(() => import('./pages/AuthRoutes').then((module) => ({ default: module.AccountPage })))
const AdminPage = lazy(() => import('./pages/AuthRoutes').then((module) => ({ default: module.AdminPage })))
const NotFound = lazy(() => import('./components/NotFound').then((module) => ({ default: module.NotFound })))
const DesignGalleryPage = import.meta.env.DEV
  ? lazy(() => import('./pages/DesignGallery').then((module) => ({ default: module.DesignGallery })))
  : () => null

function RouteFallback() {
  return <div className="page-content route-loading">
    <span className="eyebrow">LOADING WORKSPACE</span>
    <h1>Loading workspace…</h1>
    <div className="skeleton" aria-hidden="true" />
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
  if (loading) return <AuthLayout title="Checking your session"><p role="status">Verifying current account…</p></AuthLayout>
  if (!user) return <Navigate to="/login" replace state={{ from, notice: sessionExpired ? SESSION_NOTICE : undefined }} />
  if (requiredRole && !user.roles.includes(requiredRole)) return <AuthLayout title="Access denied"><p role="alert">{requiredRole === 'ADMIN' ? 'Your account does not have administrator access.' : 'Your account does not have customer access.'}</p><Link to="/account">Return to your account</Link></AuthLayout>
  return children
}

export default function App() {
  return <ThemeProvider>
    <MotionProvider>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <ErrorBoundary>
              <AppShell>
                <Suspense fallback={<RouteFallback />}>
                  <Routes>
                    <Route path="/" element={<CatalogPage storefront />} />
                    <Route path="/overview" element={<OverviewPage />} />
                    <Route path="/__design" element={<DesignGalleryPage />} />
                    <Route path="/platform" element={<PlatformPage />} />
                    <Route path="/architecture" element={<ArchitecturePage />} />
                    <Route path="/recovery" element={<RecoveryPage />} />
                    <Route path="/catalog" element={<CatalogPage />} />
                    <Route path="/products/:id" element={<ProductDetailPage />} />
                    <Route path="/cart" element={<ProtectedRoute requiredRole="CUSTOMER"><CartPage /></ProtectedRoute>} />
                    <Route path="/checkout" element={<ProtectedRoute requiredRole="CUSTOMER"><CheckoutPage /></ProtectedRoute>} />
                    <Route path="/orders" element={<ProtectedRoute requiredRole="CUSTOMER"><OrderHistoryPage /></ProtectedRoute>} />
                    <Route path="/orders/:id" element={<ProtectedRoute requiredRole="CUSTOMER"><OrderDetailPage /></ProtectedRoute>} />
                    <Route path="/admin/catalog" element={<ProtectedRoute requiredRole="ADMIN"><AdminCatalogPage /></ProtectedRoute>} />
                    <Route path="/admin/orders" element={<ProtectedRoute requiredRole="ADMIN"><AdminOrdersPage /></ProtectedRoute>} />
                    <Route path="/admin/orders/:id" element={<ProtectedRoute requiredRole="ADMIN"><AdminOrderDetailPage /></ProtectedRoute>} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
                    <Route path="/admin" element={<ProtectedRoute requiredRole="ADMIN"><AdminPage /></ProtectedRoute>} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </AppShell>
            </ErrorBoundary>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </MotionProvider>
  </ThemeProvider>
}
