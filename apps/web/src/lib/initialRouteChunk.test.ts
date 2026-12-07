import { describe, expect, it } from 'vitest'
import { initialRouteChunk } from './initialRouteChunk'

describe('direct route preloading', () => {
  it.each([
    ['/catalog', 'catalog'],
    ['/products/CR-01-01-01', 'catalog'],
    ['/account/wishlist', 'catalog'],
    ['/cart', 'cart'],
    ['/checkout', 'checkout'],
    ['/guest-order', 'orders'],
    ['/orders', 'orders'],
    ['/orders/123', 'orders'],
    ['/login', 'auth'],
    ['/register', 'auth'],
    ['/account', 'auth'],
  ] as const)('preloads only the direct route module for %s', (pathname, expected) => {
    expect(initialRouteChunk(pathname)).toBe(expected)
  })

  it.each(['/', '/about', '/admin', '/admin/catalog', '/account/addresses'])('does not preload a non-target route for %s', (pathname) => {
    expect(initialRouteChunk(pathname)).toBeUndefined()
  })
})
