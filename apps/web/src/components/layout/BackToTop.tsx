import { useEffect, useState } from 'react'
import { ArrowUp } from 'lucide-react'
import { useMotionAllowed } from '../../motion/useMotionAllowed'
import { Button } from '../ui/Button'

export function BackToTop() {
  const [visible, setVisible] = useState(false)
  const motionAllowed = useMotionAllowed()

  useEffect(() => {
    const update = () => setVisible(window.scrollY >= window.innerHeight * 1.5)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  if (!visible) return null

  return <Button
    className="back-to-top"
    variant="secondary"
    size="sm"
    aria-label="Back to top"
    onClick={() => window.scrollTo({ top: 0, behavior: motionAllowed ? 'smooth' : 'auto' })}
  >
    <ArrowUp size={18} aria-hidden="true" />
  </Button>
}
