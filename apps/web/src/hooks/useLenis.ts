import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useMotionGate } from './useMotionGate'

/** Lenis is scoped to marketing routes; touch momentum stays native (syncTouch: false). */
const SMOOTH_ROUTES = new Set(['/', '/platform'])

export function useLenis(): void {
  const { pathname } = useLocation()
  const motionAllowed = useMotionGate()
  const enabled = motionAllowed && SMOOTH_ROUTES.has(pathname)

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined

    let active = true
    let cleanup = () => undefined

    // Motion libraries are loaded after the route paints so the LCP text is not
    // blocked by the GSAP/Lenis chunks on mobile.
    void Promise.all([import('lenis'), import('gsap'), import('gsap/ScrollTrigger')])
      .then(([lenisModule, gsapModule, scrollTriggerModule]) => {
        if (!active) return
        const Lenis = lenisModule.default
        const gsap = gsapModule.default
        const { ScrollTrigger } = scrollTriggerModule

        const lenis = new Lenis({
          autoRaf: false,
          smoothWheel: true,
          syncTouch: false,
          wheelMultiplier: 1,
          touchMultiplier: 1,
        })

        // One global GSAP ticker drives Lenis; no private requestAnimationFrame loop.
        // gsap.ticker reports seconds, while Lenis.raf expects milliseconds.
        const onTick = (time: number) => lenis.raf(time * 1000)
        const onScroll = () => ScrollTrigger.update()
        lenis.on('scroll', onScroll)
        gsap.ticker.add(onTick)

        cleanup = () => {
          gsap.ticker.remove(onTick)
          lenis.off('scroll', onScroll)
          lenis.destroy()
        }
      })

    return () => {
      active = false
      cleanup()
    }
  }, [enabled])
}
