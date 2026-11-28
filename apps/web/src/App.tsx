import { Suspense, lazy, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { ApiError, checkAdminAccess, getApiHealth, type ApiHealth } from './api'
import { AuthProvider } from './auth'
import { useAuth } from './auth-context'
import { ErrorBoundary } from './components/ErrorBoundary'
import { AppShell } from './components/layout/AppShell'
import { NotFound } from './components/NotFound'
import { Button } from './components/ui/Button'
import { CartPage, CartProvider } from './cart'
import { MotionProvider } from './motion/MotionProvider'
import { ThemeProvider } from './ThemeProvider'
import { ToastProvider } from './components/ui/ToastProvider'
import { safeReturnPath } from './lib/safe-redirect'

export { ErrorBoundary }

const CatalogPage = lazy(() => import('./catalog').then((module) => ({ default: module.CatalogPage })))
const ProductDetailPage = lazy(() => import('./catalog').then((module) => ({ default: module.ProductDetailPage })))
const AdminCatalogPage = lazy(() => import('./catalog').then((module) => ({ default: module.AdminCatalogPage })))
const CheckoutPage = lazy(() => import('./orders').then((module) => ({ default: module.CheckoutPage })))
const OrderHistoryPage = lazy(() => import('./orders').then((module) => ({ default: module.OrderHistoryPage })))
const OrderDetailPage = lazy(() => import('./orders').then((module) => ({ default: module.OrderDetailPage })))
const AdminOrdersPage = lazy(() => import('./orders').then((module) => ({ default: module.AdminOrdersPage })))
const AdminOrderDetailPage = lazy(() => import('./orders').then((module) => ({ default: module.AdminOrderDetailPage })))
const ArchitecturePage = lazy(() => import('./pages/Architecture').then((module) => ({ default: module.ArchitecturePage })))
const RecoveryPage = lazy(() => import('./pages/Recovery').then((module) => ({ default: module.RecoveryPage })))
const PlatformPage = lazy(() => import('./pages/Platform').then((module) => ({ default: module.PlatformPage })))

function RouteFallback() {
  return <div className="page-content route-loading">
    <span className="eyebrow">LOADING WORKSPACE</span>
    <h1>Loading workspace…</h1>
    <div className="skeleton" aria-hidden="true" />
  </div>
}

function Overview() {
  const [health, setHealth] = useState<ApiHealth | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { let active = true; getApiHealth().then((result) => { if (active) setHealth(result) }).catch(() => { if (active) setError('unavailable') }); return () => { active = false } }, [])

  return <div className="page-content">
    <section className="welcome reveal">
      <div>
        <span className="eyebrow">ENGINEERING WORKSPACE</span>
        <h1>Build resilience<br /><span className="gradient-text">by design.</span></h1>
        <p>A secure, cost-conscious foundation for exploring cloud-native commerce and disaster recovery. No cloud telemetry is shown.</p>
        <div className="cluster">
          <Link className="button button-primary button-lg" to="/catalog">Shop the demo</Link>
          <Link className="button button-secondary button-lg" to="/platform">Explore the platform</Link>
        </div>
      </div>
      <div className="welcome-art" aria-hidden="true">
        <span className="orbit orbit-one" /><span className="orbit orbit-two" />
        <span className="core">CR</span>
        <span className="orbit-node node-a">Plan</span><span className="orbit-node node-b">Build</span><span className="orbit-node node-c">Verify</span>
      </div>
    </section>
    <div className="section-heading"><div><h2>Foundation status</h2><p>Real application connectivity only; no invented operational metrics.</p></div><span className="status-label"><span className="status-dot" /> DEVELOPMENT</span></div>
    <section className="status-grid" aria-label="Foundation status">
      <article className="status-card"><div className="card-top"><span className="status-icon blue">API</span><span className="tag">BACKEND</span></div><h3>Application API</h3><p role="status" aria-live="polite">{health ? `Health endpoint: ${health.status}` : error ? 'API is not reachable' : 'Checking local API…'}</p><div className={`service-state ${health ? 'up' : error ? 'down' : ''}`}><span className="status-dot" />{health ? 'Connected' : error ? 'Unavailable' : 'Checking'}</div></article>
      <article className="status-card"><div className="card-top"><span className="status-icon teal">DB</span><span className="tag">STATE SERVICES</span></div><h3>Data services</h3><p>PostgreSQL owns durable business data and carts; Redis stores shared HTTP sessions.</p><div className="service-state planned"><span className="status-dot" />Runtime status: use API readiness</div></article>
      <article className="status-card"><div className="card-top"><span className="status-icon violet">☁</span><span className="tag">CLOUD</span></div><h3>Cloud providers</h3><p>No cloud account is connected in this phase.</p><div className="service-state planned"><span className="status-dot" />Not connected</div></article>
    </section>
    <section className="callout"><span className="callout-mark" aria-hidden="true">✳</span><div><strong>Designed for deliberate resilience</strong><p>Identity is protected by server-side sessions, backend authorization, and CSRF defenses.</p></div><Link to="/register">Create a customer account <span aria-hidden="true">→</span></Link></section>
    <footer className="page-footer">CloudResilience · Team 9 <span>Phase 4 · Distributed state</span></footer>
  </div>
}

function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return <div className="page-content">
    <section className="auth-card">
      <span className="eyebrow">CLOUDRESILIENCE ACCOUNT</span>
      <h1>{title}</h1>
      <div className="auth-aside" aria-hidden="true"><span className="aurora" /><span className="grid-backdrop" /><strong>Secure by construction.</strong><small>Server-managed sessions · CSRF-protected writes · Backend authorization</small></div>
      {children}
    </section>
  </div>
}

const SESSION_NOTICE = 'Your session has ended. Sign in again.'

function PasswordField({ id, label, autoComplete, value, onChange, hint, errorId }: {
  id: string
  label: string
  autoComplete: string
  value: string
  onChange: (value: string) => void
  hint?: string
  errorId?: string
}) {
  const [visible, setVisible] = useState(false)
  const describedBy = [hint ? `${id}-hint` : undefined, errorId].filter(Boolean).join(' ') || undefined
  return <>
    <label htmlFor={id}>{label}</label>
    <span className="password-field">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        required
        minLength={autoComplete === 'new-password' ? 12 : undefined}
        maxLength={72}
        value={value}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}
      />
      <Button
        className="password-toggle"
        variant="ghost"
        size="sm"
        aria-label={`${visible ? 'Hide' : 'Show'} password`}
        aria-controls={id}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </Button>
    </span>
    {hint && <small id={`${id}-hint`} className="field-hint">{hint}</small>}
  </>
}

function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const submitting = useRef(false)
  const notice = (location.state as { notice?: string } | null)?.notice
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setError(''); setPending(true)
    try {
      await login({ email, password })
      navigate(safeReturnPath((location.state as { from?: string } | null)?.from), { replace: true })
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 401 ? 'Email or password was not accepted.' : reason instanceof Error ? reason.message : 'Sign in failed.')
    } finally {
      submitting.current = false
      setPending(false)
    }
  }
  return <AuthLayout title="Sign in">
    {notice && <p className="form-notice" role="status">{notice}</p>}
    <form className="auth-form" onSubmit={submit}>
      <label htmlFor="login-email">Email</label>
      <input id="login-email" type="email" autoComplete="email" inputMode="email" required maxLength={254} value={email} aria-invalid={error ? true : undefined} aria-describedby={error ? 'login-error' : undefined} onChange={(event) => setEmail(event.target.value)} />
      <PasswordField id="login-password" label="Password" autoComplete="current-password" value={password} onChange={setPassword} errorId={error ? 'login-error' : undefined} />
      {error && <p id="login-error" className="form-error" role="alert">{error}</p>}
      <Button type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</Button>
    </form>
    <p className="auth-switch">New here? <Link to="/register">Create an account</Link></p>
  </AuthLayout>
}

type RegisterField = 'firstName' | 'lastName' | 'email' | 'password'

function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState({ firstName: '', lastName: '', email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<RegisterField, string>>>({})
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    const errors: Partial<Record<RegisterField, string>> = {}
    if (!values.firstName.trim()) errors.firstName = 'Enter your first name.'
    if (!values.lastName.trim()) errors.lastName = 'Enter your last name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = 'Enter a valid email address.'
    if (values.password.length < 12) errors.password = 'Use at least 12 characters.'
    setFieldErrors(errors)
    if (Object.values(errors).some(Boolean)) { setError('Review the highlighted fields.'); return }
    submitting.current = true
    setError(''); setPending(true)
    try {
      await register(values)
      navigate('/login', { replace: true, state: { notice: 'Account created. Sign in to continue.' } })
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 409 ? 'An account with this email already exists.' : reason instanceof Error ? reason.message : 'Account creation failed.')
    } finally {
      submitting.current = false
      setPending(false)
    }
  }
  return <AuthLayout title="Create customer account">
    <form className="auth-form" onSubmit={submit} noValidate>
      <label htmlFor="register-first-name">First name</label>
      <input id="register-first-name" autoComplete="given-name" required maxLength={80} value={values.firstName} aria-invalid={Boolean(fieldErrors.firstName)} aria-describedby={fieldErrors.firstName ? 'register-first-name-error' : undefined} onChange={(event) => setValues({ ...values, firstName: event.target.value })} />
      {fieldErrors.firstName && <small id="register-first-name-error" className="field-error">{fieldErrors.firstName}</small>}
      <label htmlFor="register-last-name">Last name</label>
      <input id="register-last-name" autoComplete="family-name" required maxLength={80} value={values.lastName} aria-invalid={Boolean(fieldErrors.lastName)} aria-describedby={fieldErrors.lastName ? 'register-last-name-error' : undefined} onChange={(event) => setValues({ ...values, lastName: event.target.value })} />
      {fieldErrors.lastName && <small id="register-last-name-error" className="field-error">{fieldErrors.lastName}</small>}
      <label htmlFor="register-email">Email</label>
      <input id="register-email" type="email" autoComplete="email" inputMode="email" required maxLength={254} value={values.email} aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'register-email-error' : undefined} onChange={(event) => setValues({ ...values, email: event.target.value })} />
      {fieldErrors.email && <small id="register-email-error" className="field-error">{fieldErrors.email}</small>}
      <PasswordField id="register-password" label="Password" autoComplete="new-password" value={values.password} onChange={(value) => setValues({ ...values, password: value })} hint="At least 12 characters. Use a unique passphrase." errorId={fieldErrors.password ? 'register-password-error' : undefined} />
      {fieldErrors.password && <small id="register-password-error" className="field-error">{fieldErrors.password}</small>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button type="submit" disabled={pending}>{pending ? 'Creating account…' : 'Create account'}</Button>
    </form>
    <p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p>
  </AuthLayout>
}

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

function AccountPage() {
  const { user } = useAuth()
  if (!user) return null
  return <AuthLayout title="Your account">
    <p className="account-lead">You are signed in with an active server-managed session.</p>
    <dl className="account-details"><div><dt>Name</dt><dd>{user.firstName} {user.lastName}</dd></div><div><dt>Email</dt><dd>{user.email}</dd></div><div><dt>Roles</dt><dd>{user.roles.join(', ')}</dd></div></dl>
    <p className="field-hint">Client role checks are UX only. The backend remains authoritative for every protected request.</p>
  </AuthLayout>
}

function AdminPage() {
  const [result, setResult] = useState('Checking backend authorization…')
  useEffect(() => { let active = true; checkAdminAccess().then((value) => { if (active) setResult(value.authorization) }).catch((error: unknown) => { if (active) setResult(error instanceof ApiError && error.status === 403 ? 'The backend denied administrator access.' : 'Administrator authorization could not be verified.') }); return () => { active = false } }, [])
  return <AuthLayout title="Administrator check"><p role="status">{result}</p><p className="field-hint">This display follows the API authorization response; frontend routing is not an access-control boundary.</p></AuthLayout>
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
                    <Route path="/" element={<Overview />} />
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
