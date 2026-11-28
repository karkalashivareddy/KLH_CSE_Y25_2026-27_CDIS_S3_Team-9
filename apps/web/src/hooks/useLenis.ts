import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import Lenis from 'lenis'
import { useMotionGate } from './useMotionGate'

/** Lenis is scoped to marketing routes; touch momentum stays native (syncTouch: false). */
const SMOOTH_ROUTES = new Set(['/', '/platform'])

export function useLenis(): void {
  const { pathname } = useLocation()
  const motionAllowed = useMotionGate()
  const enabled = motionAllowed && SMOOTH_ROUTES.has(pathname)

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') return undefined

    const lenis = new Lenis({
      autoRaf: false,
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 1,
      touchMultiplier: 1,
    })

    let frame = 0
    const raf = (time: number) => {
      lenis.raf(time)
      frame = requestAnimationFrame(raf)
    }
    frame = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(frame)
      lenis.destroy()
    }
  }, [enabled])
}
