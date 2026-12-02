import { useEffect, useRef, useState } from 'react'

/**
 * One-way activation plus continuous visibility for deferred below-fold work.
 * `activated` mounts content once; `visible` drives animation pausing. When
 * IntersectionObserver is unavailable, everything is active immediately.
 */
export function useDeferredGate<T extends HTMLElement>(
  rootMargin = '0px 0px -18% 0px',
): readonly [React.RefObject<T | null>, boolean, boolean] {
  const sentinelRef = useRef<T | null>(null)
  const [activated, setActivated] = useState(() => typeof IntersectionObserver === 'undefined')
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined
    const node = sentinelRef.current
    if (!node) return undefined

    const observer = new IntersectionObserver((entries) => {
      const isVisible = entries.some((entry) => entry.isIntersecting)
      setVisible(isVisible)
      if (isVisible) setActivated(true)
    }, { rootMargin })

    observer.observe(node)
    return () => observer.disconnect()
  }, [rootMargin])

  return [sentinelRef, activated, visible] as const
}
