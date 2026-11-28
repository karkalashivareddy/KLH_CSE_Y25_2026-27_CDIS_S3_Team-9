import { useTheme } from '../theme-context'

export function useMotionAllowed(): boolean {
  const { motion, systemReducedMotion } = useTheme()
  return motion === 'on' && !systemReducedMotion
}
