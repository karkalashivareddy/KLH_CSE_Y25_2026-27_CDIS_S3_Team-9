import { MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'
import { useTheme } from '../theme-context'

export function MotionProvider({ children }: { children: ReactNode }) {
  const { motion, systemReducedMotion } = useTheme()
  const paused = motion === 'off' || systemReducedMotion
  return <MotionConfig reducedMotion={paused ? 'always' : 'user'}>{children}</MotionConfig>
}
