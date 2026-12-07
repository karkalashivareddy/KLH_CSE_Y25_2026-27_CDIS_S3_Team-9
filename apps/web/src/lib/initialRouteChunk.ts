/**
 * Return the one lazy route module needed by a direct document request.
 * Calling this before React mounts starts that route's fetch alongside the
 * application bootstrap while leaving unrelated route modules deferred.
 */
export type InitialRouteChunk = 'catalog' | 'cart' | 'checkout' | 'orders' | 'auth'

export function initialRouteChunk(pathname: string): InitialRouteChunk | undefined {
  if (pathname === '/catalog' || pathname.startsWith('/products/') || pathname === '/account/wishlist') return 'catalog'
  if (pathname === '/cart') return 'cart'
  if (pathname === '/checkout') return 'checkout'
  if (pathname === '/guest-order' || pathname === '/orders' || pathname.startsWith('/orders/')) return 'orders'
  if (pathname === '/login' || pathname === '/register' || pathname === '/account') return 'auth'
  return undefined
}
