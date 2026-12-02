import { useEffect, type ReactNode } from 'react'
import { useTheme } from '../theme-context'
import { getMotionPolicy } from './motionPolicy'

/**
 * Keeps the public motion preference observable without pulling `motion/react`
 * into the landing bundle. No source component reads MotionConfig context.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const { motion, systemReducedMotion } = useTheme()
  const policy = getMotionPolicy(motion, systemReducedMotion)

  useEffect(() => {
    document.documentElement.dataset.motionPolicy = policy
    return () => { delete document.documentElement.dataset.motionPolicy }
  }, [policy])

  return <>{children}</>
}
