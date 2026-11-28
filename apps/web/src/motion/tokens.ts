/** Motion values shared by CSS tokens and Motion/GSAP animations. */
export const durations = {
  instant: 0.15,
  fast: 0.25,
  normal: 0.45,
  slow: 0.9,
} as const

export const easings = {
  out: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
} as const

export const springs = {
  gentle: { type: 'spring', stiffness: 180, damping: 24, mass: 0.8 },
  snappy: { type: 'spring', stiffness: 320, damping: 28, mass: 0.6 },
} as const

export const stagger = {
  tight: 0.04,
  normal: 0.08,
  wide: 0.14,
} as const

export const motionTokens = { durations, easings, springs, stagger } as const
