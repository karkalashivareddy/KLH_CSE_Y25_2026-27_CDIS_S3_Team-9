import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, PackageCheck, ReceiptText, ShoppingBag } from 'lucide-react'
import '../styles/auth.css'
import { ApiError } from '../api'
import { useAuth } from '../auth-context'
import { AuthLayout } from '../components/layout/AuthLayout'
import { Button } from '../components/ui/Button'
import { safeReturnPath } from '../lib/safe-redirect'
function AccountBenefits() {
  const benefits = [
    { icon: ShoppingBag, title: 'Your bag', detail: 'Pick up where you left off' },
    { icon: ReceiptText, title: 'Your orders', detail: 'Keep purchases together' },
    { icon: PackageCheck, title: 'Your details', detail: 'Ready for your next visit' },
  ]
  return <ul className="auth-benefits" aria-label="Account features">
    {benefits.map(({ icon: Icon, title, detail }) => <li key={title}><Icon size={18} aria-hidden="true"/><span><strong>{title}</strong><small>{detail}</small></span></li>)}
  </ul>
}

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

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const submitting = useRef(false)
  const routeNotice = (location.state as { notice?: string } | null)?.notice
  // Password changes invalidate the authenticated session before the protected
  // route can navigate to /login. Preserve that success message across the
  // guard redirect without placing credentials or recovery tokens in storage.
  // Read the one-time notice from session storage during render so a login page
  // instance retained across a protected-route redirect still sees a message
  // written immediately before navigation. Route notices cover registration
  // and password recovery, which do not need session storage.
  const sessionNotice = typeof window === 'undefined' ? '' : window.sessionStorage.getItem('cloudresilience.auth-notice') ?? ''
  const notice = sessionNotice || routeNotice
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setError(''); setPending(true)
    window.sessionStorage.removeItem('cloudresilience.auth-notice')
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
  return <AuthLayout title="Sign in" description="Pick up where you left off. Your bag, orders and account details are here when you need them." image="/images/auth/signin-editorial.webp" imageAlt="A warm, quiet workspace with headphones, a forest desk mat and a blank notebook" imageKicker="AURORA SIGNATURE" imageTitle={<>Make room<br/>for focus.</>} imageDescription="Thoughtful objects for work, travel and the everyday in between.">
    {notice && <p className="form-notice" role="status">{notice}</p>}
    <form className="auth-form" onSubmit={submit}>
      <label htmlFor="login-email">Email</label>
      <input id="login-email" type="email" autoComplete="email" inputMode="email" required maxLength={254} value={email} aria-invalid={error ? true : undefined} aria-describedby={error ? 'login-error' : undefined} onChange={(event) => setEmail(event.target.value)} />
      <PasswordField id="login-password" label="Password" autoComplete="current-password" value={password} onChange={setPassword} errorId={error ? 'login-error' : undefined} />
      {error && <p id="login-error" className="form-error" role="alert">{error}</p>}
      <Button type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</Button>
    </form>
    <AccountBenefits />
    <p className="auth-switch"><Link to="/forgot-password">Forgot your password?</Link></p>
    <p className="auth-switch">New here? <Link to="/register">Create an account</Link></p>
  </AuthLayout>
}

type RegisterField = 'firstName' | 'lastName' | 'email' | 'password'

export function RegisterPage() {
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
  return <AuthLayout title="Create customer account" description="Create an account to keep your details and future orders together." image="/images/auth/registration-editorial.webp" imageAlt="Unbranded canvas travel tote and everyday essentials in warm afternoon light" imageKicker="AURORA SIGNATURE" imageTitle={<>Ready for<br/>everyday.</>} imageDescription="A considered collection for wherever the day takes you.">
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
      {error && <p id="login-error" className="form-error" role="alert">{error}</p>}
      <Button type="submit" disabled={pending}>{pending ? 'Creating account…' : 'Create account'}</Button>
    </form>
    <AccountBenefits />
    <p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p>
  </AuthLayout>
}
