import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

/** SVG attribute progress line: no inline CSS, so production `style-src 'self'` stays intact. */
export function ScrollProgress() {
  const { pathname } = useLocation()
  const lineRef = useRef<SVGLineElement>(null)
  const enabled = pathname === '/' || pathname === '/platform'

  useEffect(() => {
    if (!enabled) return undefined
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      lineRef.current?.setAttribute('stroke-dashoffset', String(1 - progress))
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [enabled])

  if (!enabled) return null

  return <svg className="scroll-progress" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
    <line ref={lineRef} x1="0" y1="0.5" x2="1" y2="0.5" pathLength={1} strokeDasharray="1" strokeDashoffset="1" />
  </svg>
}
