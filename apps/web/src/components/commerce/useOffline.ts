import { useEffect, useState } from 'react'

/** Tracks connectivity without blocking rendering; live requests still verify server data. */
export function useOffline() {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false)
  useEffect(() => {
    // Safari can dispatch an offline event while navigator.onLine still reads
    // true during the transition. The event itself is the signal; consulting
    // the stale property here can hide the recovery notice indefinitely.
    const onOnline = () => setOffline(false)
    const onOffline = () => setOffline(true)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])
  return offline
}
