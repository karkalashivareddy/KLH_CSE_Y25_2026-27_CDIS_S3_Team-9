export type MotionPolicy = 'always' | 'user'

/** The motion/react vendor chunk is not needed: no component consumes MotionConfig context. */
export function getMotionPolicy(motion: 'on' | 'off', systemReducedMotion: boolean): MotionPolicy {
  return motion === 'off' || systemReducedMotion ? 'always' : 'user'
}
