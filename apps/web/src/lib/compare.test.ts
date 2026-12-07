import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { addComparison, clearComparison, removeComparison, useComparison } from './compare'

const item = (id: string, categoryId = 'audio') => ({ id, name: `Product ${id}`, categoryId })

afterEach(() => {
  clearComparison()
  vi.restoreAllMocks()
})

describe('product comparison', () => {
  it('persists a distinct, department-scoped selection across mounts', () => {
    expect(addComparison(item('first'))).toBeUndefined()
    expect(addComparison(item('first'))).toBeUndefined()
    expect(addComparison(item('outside', 'travel'))).toContain('same department')
    const { result } = renderHook(useComparison)
    expect(result.current).toEqual([item('first')])
    act(() => { removeComparison('first') })
    expect(result.current).toEqual([])
  })

  it('keeps all three selections when a fourth is rejected', () => {
    for (const id of ['first', 'second', 'third']) addComparison(item(id))
    expect(addComparison(item('fourth'))).toContain('up to three')
    expect(renderHook(useComparison).result.current).toEqual([item('first'), item('second'), item('third')])
  })

  it('keeps same-tab selections usable when local storage writes fail', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('storage unavailable') })
    expect(addComparison(item('memory-only'))).toBeUndefined()
    expect(renderHook(useComparison).result.current).toEqual([item('memory-only')])
  })

  it('refreshes the current tab when another tab changes the stored selection', () => {
    const { result } = renderHook(useComparison)
    act(() => {
      localStorage.setItem('cr-product-comparison', JSON.stringify([item('other-tab')]))
      window.dispatchEvent(new StorageEvent('storage', { key: 'cr-product-comparison' }))
    })
    expect(result.current).toEqual([item('other-tab')])
  })
})
