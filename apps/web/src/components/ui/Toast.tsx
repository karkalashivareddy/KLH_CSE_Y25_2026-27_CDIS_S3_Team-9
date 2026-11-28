import { useEffect, useRef, type FocusEvent, type MouseEvent } from 'react'
import { CheckCircle2, CircleAlert, Info, X } from 'lucide-react'
import { Button } from './Button'

export type ToastTone = 'success' | 'error' | 'info'
export type ToastMessage = { id: number; message: string; tone: ToastTone }

const dismissAfter = 5_000

function ToastItem({ toast, paused, onPauseChange, onDismiss }: {
  toast: ToastMessage
  paused: boolean
  onPauseChange: (paused: boolean) => void
  onDismiss: (id: number) => void
}) {
  const remaining = useRef(dismissAfter)
  const started = useRef(0)

  useEffect(() => {
    if (paused) return undefined
    started.current = Date.now()
    const timer = window.setTimeout(() => onDismiss(toast.id), remaining.current)
    return () => {
      window.clearTimeout(timer)
      remaining.current = Math.max(0, remaining.current - (Date.now() - started.current))
    }
  }, [paused, toast.id, onDismiss])

  const Icon = toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? CircleAlert : Info

  return <div className={`toast toast-${toast.tone}`} role="status">
    <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
    <p>{toast.message}</p>
    <Button
      variant="ghost"
      size="sm"
      aria-label={`Close notification: ${toast.message}`}
      onMouseEnter={() => onPauseChange(true)}
      onMouseLeave={() => onPauseChange(false)}
      onFocus={() => onPauseChange(true)}
      onBlur={() => onPauseChange(false)}
      onClick={() => onDismiss(toast.id)}
    >
      <X size={16} aria-hidden="true" />
    </Button>
  </div>
}

export function ToastViewport({ toasts, paused, onPauseChange, onDismiss }: {
  toasts: ToastMessage[]
  paused: boolean
  onPauseChange: (paused: boolean) => void
  onDismiss: (id: number) => void
}) {
  function handleMouseEnter(event: MouseEvent<HTMLDivElement>) { onPauseChange(true); event.stopPropagation() }
  function handleMouseLeave(event: MouseEvent<HTMLDivElement>) { onPauseChange(false); event.stopPropagation() }
  function handleFocus(event: FocusEvent<HTMLDivElement>) { onPauseChange(true); event.stopPropagation() }
  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onPauseChange(false)
  }

  return <div
    className="toast-viewport"
    aria-live="polite"
    aria-atomic="false"
    onMouseEnter={handleMouseEnter}
    onMouseLeave={handleMouseLeave}
    onFocusCapture={handleFocus}
    onBlurCapture={handleBlur}
  >
    {toasts.map((toast) => <ToastItem
      key={toast.id}
      toast={toast}
      paused={paused}
      onPauseChange={onPauseChange}
      onDismiss={onDismiss}
    />)}
  </div>
}
