import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { ToastViewport, type ToastMessage, type ToastTone } from './Toast'

type ToastContextValue = {
  notify: (message: string, tone?: ToastTone) => number
  dismiss: (id: number) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const [paused, setPaused] = useState(false)
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const notify = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = nextId.current++
    setToasts((current) => [...current, { id, message, tone }])
    return id
  }, [])

  const value = useMemo(() => ({ notify, dismiss }), [notify, dismiss])

  return <ToastContext.Provider value={value}>
    {children}
    <ToastViewport toasts={toasts} paused={paused} onPauseChange={setPaused} onDismiss={dismiss} />
  </ToastContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const value = useContext(ToastContext)
  if (!value) throw new Error('useToast must be used within ToastProvider')
  return value
}
