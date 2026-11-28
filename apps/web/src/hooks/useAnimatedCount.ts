import { useEffect, useState } from 'react'
import { useMotionGate } from './useMotionGate'

type FrameState = { target: number; value: number }

/**
 * Count-up for values that exist in repository evidence only. When the global
 * pause control or OS reduced-motion is active the final value is returned
 * without starting any frame loop.
 */
export function useAnimatedCount(target: number, durationMs = 1600): number {
  const motionAllowed = useMotionGate()
  const [frame, setFrame] = useState<FrameState | null>(null)

  useEffect(() => {
    if (!motionAllowed || typeof requestAnimationFrame !== 'function') return undefined

    const duration = Math.min(Math.max(durationMs, 1), 5000)
    let handle = 0
    let active = true
    let startedAt: number | null = null

    const tick = (time: number) => {
      if (!active) return
      if (startedAt === null) startedAt = time
      const progress = Math.min(1, (time - startedAt) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setFrame({ target, value: Math.round(target * eased) })
      if (progress < 1) handle = requestAnimationFrame(tick)
    }

    handle = requestAnimationFrame(tick)
    return () => {
      active = false
      cancelAnimationFrame(handle)
    }
  }, [motionAllowed, target, durationMs])

  if (!motionAllowed || typeof requestAnimationFrame !== 'function') return target
  return frame?.target === target ? frame.value : 0
}
