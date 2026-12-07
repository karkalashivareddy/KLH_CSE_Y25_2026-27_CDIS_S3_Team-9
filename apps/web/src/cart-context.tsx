import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { addCartItem, clearCart as clearApiCart, getCart, removeCartItem, updateCartItem, type Cart } from './api'
import { useAuth } from './auth-context'

type CartContextValue = {
  cart: Cart | null
  loading: boolean
  initialized: boolean
  error: string
  refresh: () => Promise<void>
  add: (productId: string, quantity?: number) => Promise<void>
  update: (itemId: string, quantity: number) => Promise<void>
  remove: (itemId: string) => Promise<void>
  clear: () => Promise<void>
}

const CartContext = createContext<CartContextValue | null>(null)
const guestCartMarker = 'cr-guest-cart'

function hasGuestCart() {
  try { return localStorage.getItem(guestCartMarker) === '1' }
  catch { return false }
}

function rememberGuestCart(cart: Cart) {
  try {
    if (cart.totalQuantity > 0) localStorage.setItem(guestCartMarker, '1')
    else localStorage.removeItem(guestCartMarker)
  } catch { /* The server session still owns the cart when local storage is unavailable. */ }
}

/** Provider only: kept out of the cart page chunk so the landing route stays small. */
export function CartProvider({ children, prefetchGuestWhileAuth = false }: { children: ReactNode; prefetchGuestWhileAuth?: boolean }) {
  const { user, loading: authLoading } = useAuth()
  const [cartResult, setCartResult] = useState<{ owner: string; cart: Cart } | null>(null)
  const [initializedOwner, setInitializedOwner] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const refreshRequest = useRef<{ owner: string; promise: Promise<void> } | null>(null)
  const guestCartPrefetch = useRef<Promise<Cart | null> | null>(null)
  const isCustomer = Boolean(user?.roles.includes('CUSTOMER'))
  const guest = !user
  const owner = user?.id ?? 'guest'
  const currentOwner = useRef(owner)
  useLayoutEffect(() => { currentOwner.current = owner }, [owner])
  const cart = cartResult?.owner === owner ? cartResult.cart : null

  const applyCart = useCallback((next: Cart) => {
    if (currentOwner.current !== owner) return
    if (guest) rememberGuestCart(next)
    else if (isCustomer) {
      try { localStorage.removeItem(guestCartMarker) } catch { /* Storage is optional. */ }
    }
    setCartResult({ owner, cart: next })
    setError('')
  }, [guest, isCustomer, owner])

  const refresh = useCallback(() => {
    if (refreshRequest.current?.owner === owner) return refreshRequest.current.promise
    if (!isCustomer && !guest) {
      setCartResult(null)
      setError('')
      setInitializedOwner(owner)
      return Promise.resolve()
    }
    setError('')
    setLoading(true)
    const promise = (async () => {
      try {
        const next = guest && guestCartPrefetch.current
          ? await guestCartPrefetch.current ?? await getCart(true)
          : await getCart(guest)
        guestCartPrefetch.current = null
        applyCart(next)
      }
      catch (reason) {
        if (currentOwner.current === owner) setError(reason instanceof Error ? reason.message : 'Your cart could not be loaded.')
      } finally {
        if (currentOwner.current === owner) {
          setLoading(false)
          setInitializedOwner(owner)
        }
      }
    })()
    const request = { owner, promise }
    refreshRequest.current = request
    void promise.finally(() => { if (refreshRequest.current === request) refreshRequest.current = null })
    return promise
  }, [applyCart, guest, isCustomer, owner])

  const initialized = initializedOwner === owner

  useEffect(() => {
    if (authLoading && prefetchGuestWhileAuth) {
      // A guest-cart read is safe while identity is checked and can overlap
      // /auth/me. The response is not exposed until auth state is resolved.
      guestCartPrefetch.current ??= getCart(true).catch(() => null)
      return
    }
    if (!guest) guestCartPrefetch.current = null
    if (!guest || hasGuestCart()) void Promise.resolve().then(refresh)
  }, [authLoading, guest, prefetchGuestWhileAuth, refresh])

  useEffect(() => {
    const clear = () => { setCartResult(null); setInitializedOwner(currentOwner.current); setError(''); setLoading(false) }
    window.addEventListener('cloudresilience:unauthorized', clear)
    window.addEventListener('cloudresilience:logout', clear)
    return () => { window.removeEventListener('cloudresilience:unauthorized', clear); window.removeEventListener('cloudresilience:logout', clear) }
  }, [])

  const value = useMemo<CartContextValue>(() => ({
    cart, loading, initialized, error, refresh,
    async add(productId, quantity = 1) { applyCart(await addCartItem(productId, quantity, guest)) },
    async update(itemId, quantity) { applyCart(await updateCartItem(itemId, quantity, guest)) },
    async remove(itemId) { applyCart(await removeCartItem(itemId, guest)) },
    async clear() { applyCart(await clearApiCart(guest)) },
  }), [applyCart, cart, guest, initialized, loading, error, refresh])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const value = useContext(CartContext)
  if (!value) throw new Error('useCart must be used within CartProvider')
  return value
}
