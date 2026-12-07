import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearAccountWishlistCache, loadAccountWishlist, readAccountWishlistCache, readWishlistProductIds, setWishlistItem, updateAccountWishlistCache, wishlistStorageKey } from './wishlist'

afterEach(() => { window.localStorage.clear(); clearAccountWishlistCache() })

describe('browser-scoped customer wishlist', () => {
  it('keeps products scoped to the signed-in account', () => {
    setWishlistItem('customer:one', 'product-a', true)
    setWishlistItem('customer:two', 'product-b', true)

    expect(readWishlistProductIds('customer:one')).toEqual(['product-a'])
    expect(readWishlistProductIds('customer:two')).toEqual(['product-b'])
    expect(wishlistStorageKey('customer:one', 'product-a')).toContain(encodeURIComponent('customer:one'))
  })

  it('removes saved products and notifies active account views', () => {
    const changed = vi.fn()
    window.addEventListener('cloudresilience:wishlist-change', changed)
    setWishlistItem('guest', 'product-a', true)
    setWishlistItem('guest', 'product-a', false)
    window.removeEventListener('cloudresilience:wishlist-change', changed)

    expect(readWishlistProductIds('guest')).toEqual([])
    expect(changed).toHaveBeenCalledTimes(2)
  })

  it('shares one in-flight account fetch and updates the cache only after a confirmed mutation', async () => {
    const load = vi.fn().mockResolvedValue([{ productId: 'product-a' }])
    const [first, second] = await Promise.all([
      loadAccountWishlist('customer-a', load),
      loadAccountWishlist('customer-a', load),
    ])
    expect(load).toHaveBeenCalledTimes(1)
    expect(first.has('product-a')).toBe(true)
    expect(second.has('product-a')).toBe(true)

    const changed = vi.fn()
    window.addEventListener('cloudresilience:wishlist-change', changed)
    updateAccountWishlistCache('customer-a', 'product-b', true)
    window.removeEventListener('cloudresilience:wishlist-change', changed)
    expect(readAccountWishlistCache('customer-a')).toEqual(new Set(['product-a', 'product-b']))
    expect(changed).toHaveBeenCalledTimes(1)
  })
})
