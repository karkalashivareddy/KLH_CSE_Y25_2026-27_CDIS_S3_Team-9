import { useEffect, useState } from 'react'
import { useMotionAllowed } from '../motion/useMotionAllowed'

const MOTION_KEY = 'cr-motion'

function readDomPause(): boolean {
  if (typeof document === 'undefined') return false
  try {
    return document.documentElement.getAttribute('data-motion') === 'off'
      || window.localStorage.getItem(MOTION_KEY) === 'off'
  } catch {
    return false
  }
}

/**
 * Single eligibility gate for optional showcase motion.
 *
 * Context state comes from useMotionAllowed() (ThemeProvider + OS preference).
 * The DOM/storage check also honours the global MotionToggle when it is applied
 * outside React state. The observer is disconnected on unmount so repeated
 * route changes cannot accumulate listeners.
 */
export function useMotionGate(): boolean {
  const motionAllowed = useMotionAllowed()
  const [domPaused, setDomPaused] = useState(readDomPause)

  useEffect(() => {
    const update = () => setDomPaused(readDomPause())
    update()

    if (typeof MutationObserver === 'undefined') return undefined
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] })
    const onStorage = (event: StorageEvent) => {
      if (event.key === MOTION_KEY) update()
    }
    window.addEventListener('storage', onStorage)

    return () => {
      observer.disconnect()
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  return motionAllowed && !domPaused
}
