import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ApiError, requestPasswordRecovery, resetPassword } from '../api'
import { useAuth } from '../auth-context'
import { AuthLayout } from '../components/layout/AuthLayout'
import { Button } from '../components/ui/Button'
import '../styles/auth.css'

const minimumPasswordLength = 12

function NewPasswordFields() {
  return <>
    <label htmlFor="new-password">New password</label>
    <input id="new-password" name="password" type="password" autoComplete="new-password" required
      minLength={minimumPasswordLength} maxLength={72} aria-describedby="password-requirement" />
    <small id="password-requirement" className="field-hint">Use at least 12 characters.</small>
    <label htmlFor="confirm-password">Confirm new password</label>
    <input id="confirm-password" name="confirmation" type="password" autoComplete="new-password" required />
  </>
}

function passwordFrom(form: FormData): string {
  const password = String(form.get('password') ?? '')
  if (password !== form.get('confirmation')) throw new Error('The new passwords do not match.')
  if (new TextEncoder().encode(password).length > 72) throw new Error('Use a password of at most 72 UTF-8 bytes.')
  return password
}

export function RequestPasswordRecoveryPage() {
  const [pending, setPending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim()
    setPending(true)
    setError('')
    try {
      await requestPasswordRecovery(email)
      setSent(true)
    } catch (reason) {
      setError(reason instanceof ApiError && [403, 404, 503].includes(reason.status)
        ? 'Password recovery email is unavailable on this server.'
        : reason instanceof Error ? reason.message : 'Unable to request a recovery email.')
    } finally { setPending(false) }
  }

  return <AuthLayout title="Recover your account" description="Enter the email address you use to sign in.">
    {sent ? <p role="status">If an eligible account uses that email, look for a recovery link in your inbox.</p>
      : <form className="auth-form" onSubmit={(event) => void submit(event)}>
        <label htmlFor="recovery-email">Email</label>
        <input id="recovery-email" name="email" type="email" autoComplete="email" maxLength={254} required />
        {error && <p role="alert" className="form-error">{error}</p>}
        <Button type="submit" disabled={pending}>{pending ? 'Requesting…' : 'Request recovery link'}</Button>
      </form>}
    <p className="auth-switch"><Link to="/login">Back to sign in</Link></p>
  </AuthLayout>
}

export function ResetPasswordPage() {
  const { hash } = useLocation()
  const token = new URLSearchParams(hash.slice(1)).get('token') ?? ''
  const valid = /^[A-Za-z0-9_-]{43}$/.test(token)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || !valid) return
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    try {
      await resetPassword(token, passwordFrom(form))
      navigate('/login', { replace: true, state: { notice: 'Password reset. Sign in with your new password.' } })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Password could not be reset.')
    } finally { setPending(false) }
  }

  return <AuthLayout title="Choose a new password" description="A recovery link expires after 30 minutes.">
    {valid ? <form className="auth-form" onSubmit={(event) => void submit(event)}>
      <NewPasswordFields />
      {error && <p role="alert" className="form-error">{error}</p>}
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Reset password'}</Button>
    </form> : <p role="alert">This recovery link is incomplete. Request a new one below.</p>}
    <p className="auth-switch"><Link to="/forgot-password">Request another link</Link></p>
  </AuthLayout>
}

export function AccountSecurityPage() {
  const { changePassword } = useAuth()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    try {
      await changePassword(String(form.get('currentPassword') ?? ''), passwordFrom(form))
      window.sessionStorage.setItem('cloudresilience.auth-notice', 'Password changed. Sign in with your new password.')
      navigate('/login', { replace: true, state: { notice: 'Password changed. Sign in with your new password.' } })
    } catch (reason) {
      setError(reason instanceof ApiError && [403, 404].includes(reason.status)
        ? 'Password changes are unavailable on this server.'
        : reason instanceof Error ? reason.message : 'Password could not be changed.')
    } finally { setPending(false) }
  }

  return <AuthLayout title="Account security" description="Changing your password signs you out on all devices.">
    <form className="auth-form" onSubmit={(event) => void submit(event)}>
      <label htmlFor="current-password">Current password</label>
      <input id="current-password" name="currentPassword" type="password" autoComplete="current-password" required maxLength={72} />
      <NewPasswordFields />
      {error && <p role="alert" className="form-error">{error}</p>}
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Change password'}</Button>
    </form>
    <p className="auth-switch"><Link to="/account">Back to account</Link></p>
  </AuthLayout>
}
