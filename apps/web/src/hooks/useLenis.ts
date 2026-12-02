import { useEffect, useRef } from 'react'
import type Lenis from 'lenis'
import { useLocation } from 'react-router-dom'
import { useMotionGate } from './useMotionGate'

/** Lenis is scoped to marketing routes; touch momentum stays native (syncTouch: false). */
const SMOOTH_ROUTES = new Set(['/', '/platform'])

/**
 * Smooth scrolling starts with Lenis' own RAF immediately, but GSAP and
 * ScrollTrigger are imported only when the pinned order story is approached.
 * That keeps the landing LCP free of the GSAP chunk without changing the
 * user-visible smooth-scroll behavior.
 */
export function useLenis(gsapReady = false): void {
  const { pathname } = useLocation()
  const motionAllowed = useMotionGate()
  const enabled = motionAllowed && SMOOTH_ROUTES.has(pathname)
  const lenisRef = useRef<Lenis | null>(null)
  const scrollListenerRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined

    let active = true
    let cleanup = () => undefined

    void import('lenis').then(({ default: LenisConstructor }) => {
      if (!active) return
      const lenis = new LenisConstructor({
        autoRaf: true,
        smoothWheel: true,
        syncTouch: false,
        wheelMultiplier: 1,
        touchMultiplier: 1,
      })
      lenisRef.current = lenis
      if (scrollListenerRef.current) lenis.on('scroll', scrollListenerRef.current)

      cleanup = () => {
        if (scrollListenerRef.current) lenis.off('scroll', scrollListenerRef.current)
        lenis.destroy()
        lenisRef.current = null
      }
    })

    return () => {
      active = false
      cleanup()
      scrollListenerRef.current = null
    }
  }, [enabled])

  useEffect(() => {
    if (!enabled || !gsapReady) return undefined

    let active = true
    let cleanup = () => undefined

    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')])
      .then(([gsapModule, scrollTriggerModule]) => {
        if (!active) return
        const gsap = gsapModule.default
        const { ScrollTrigger } = scrollTriggerModule
        gsap.registerPlugin(ScrollTrigger)

        const onScroll = () => ScrollTrigger.update()
        scrollListenerRef.current = onScroll
        lenisRef.current?.on('scroll', onScroll)

        cleanup = () => {
          lenisRef.current?.off('scroll', onScroll)
          if (scrollListenerRef.current === onScroll) scrollListenerRef.current = null
        }
      })

    return () => {
      active = false
      cleanup()
    }
  }, [enabled, gsapReady])
}
