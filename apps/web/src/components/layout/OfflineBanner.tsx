import { useEffect, useState } from 'react'
import { RotateCcw, WifiOff, X } from 'lucide-react'
import { Button } from '../ui/Button'

export function OfflineBanner({ onRetry }: { onRetry: () => void }) {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const goOffline = () => { setOffline(true); setDismissed(false) }
    const goOnline = () => { setOffline(false); setDismissed(false) }
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [])

  if (!offline || dismissed) return null

  return <div className="offline-banner" role="status" aria-live="polite">
    <WifiOff size={18} aria-hidden="true" />
    <p><strong>You are offline.</strong> Cached views remain available; requests will resume when the connection returns.</p>
    <Button variant="secondary" size="sm" onClick={onRetry}><RotateCcw size={15} aria-hidden="true" /> Retry</Button>
    <Button variant="ghost" size="sm" aria-label="Dismiss offline notice" onClick={() => setDismissed(true)}><X size={16} aria-hidden="true" /></Button>
  </div>
}
