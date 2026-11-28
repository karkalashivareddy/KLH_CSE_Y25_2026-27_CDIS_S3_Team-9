import { useId, useState, type ReactNode } from 'react'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'

export function OfflineNotice({ onRetry, testId = 'offline-notice' }: { onRetry?: () => void; testId?: string }) {
  return <section className="rc-offline" role="status" data-testid={testId}>
    <span>You are offline. Showing only information already on this device; live data may be out of date.</span>
    {onRetry ? <Button size="sm" variant="secondary" onClick={onRetry}>Retry</Button> : null}
  </section>
}

export function RefreshBadge({ label = 'Refreshing live data…', testId }: { label?: string; testId?: string }) {
  return <p className="rc-refresh" role="status" data-testid={testId}>{label}</p>
}

export function SkeletonGrid({ testId }: { testId?: string }) {
  return <div className="rc-skeleton-grid" aria-hidden="true" data-testid={testId}>{Array.from({ length: 6 }, (_, index) => <div className="rc-skeleton-card" key={index}>
    <div className="rc-skeleton-image" /><div className="rc-skeleton-line rc-skeleton-line-wide" /><div className="rc-skeleton-line" /><div className="rc-skeleton-line rc-skeleton-line-short" />
  </div>)}</div>
}

export function SkeletonLines({ rows = 4, testId }: { rows?: number; testId?: string }) {
  return <div className="rc-skeleton-lines" aria-hidden="true" data-testid={testId}>{Array.from({ length: rows }, (_, index) => <div className="rc-skeleton-line rc-skeleton-line-wide" key={index} />)}</div>
}

export function ErrorPanel({ message, detail, onRetry, testId }: { message: string; detail?: string; onRetry?: () => void; testId?: string }) {
  return <section className="rc-error-panel" role="alert" data-testid={testId}>
    <p>{message}</p>
    {detail ? <p>{detail}</p> : null}
    {onRetry ? <Button size="sm" variant="secondary" onClick={onRetry}>Retry</Button> : null}
  </section>
}

export function ConfirmDialog({ open, label, title, description, confirmLabel, onClose, onConfirm, pending = false, requireReason = false, reasonLabel = 'Reason' }: {
  open: boolean
  label: string
  title: string
  description?: ReactNode
  confirmLabel: string
  onClose: () => void
  onConfirm: (reason: string) => void | Promise<void>
  pending?: boolean
  requireReason?: boolean
  reasonLabel?: string
}) {
  const reasonId = useId()
  const errorId = useId()
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  function close() {
    setReason('')
    setError('')
    onClose()
  }

  function confirm() {
    if (requireReason && !reason.trim()) {
      setError(`A ${reasonLabel.toLowerCase()} is required.`)
      return
    }
    setReason('')
    setError('')
    void onConfirm(reason.trim())
  }

  return <Dialog open={open} onClose={close} label={label}>
    <h2 className="rc-dialog-title">{title}</h2>
    <div className="rc-dialog-copy">{description}</div>
    {requireReason ? <>
      <div className="rc-dialog-field">
        <label htmlFor={reasonId}>{reasonLabel}</label>
        <textarea id={reasonId} value={reason} maxLength={500} required
          aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined}
          onChange={(event) => { setReason(event.target.value); setError('') }} />
      </div>
      {error ? <p className="rc-inline-error" id={errorId} role="alert">{error}</p> : null}
    </> : null}
    <div className="rc-dialog-actions">
      <Button variant="ghost" onClick={close}>Keep current state</Button>
      <Button variant="danger" disabled={pending} onClick={confirm}>{pending ? 'Working…' : confirmLabel}</Button>
    </div>
  </Dialog>
}
