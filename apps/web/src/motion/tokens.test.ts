import { describe, expect, it } from 'vitest'
import { durations, easings, springs, stagger } from './tokens'

describe('motion tokens', () => {
  it('uses the specified duration scale', () => {
    expect(durations).toEqual({ instant: 0.15, fast: 0.25, normal: 0.45, slow: 0.9 })
    expect(stagger).toEqual({ tight: 0.04, normal: 0.08, wide: 0.14 })
  })

  it('documents easings and springs', () => {
    expect(easings.out).toEqual([0.22, 1, 0.36, 1])
    expect(easings.inOut).toEqual([0.65, 0, 0.35, 1])
    expect(springs.gentle.type).toBe('spring')
    expect(springs.snappy.type).toBe('spring')
  })
})
