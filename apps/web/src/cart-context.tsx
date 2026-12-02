import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { addCartItem, clearCart as clearApiCart, getCart, removeCartItem, updateCartItem, type Cart } from './api'
import { useAuth } from './auth-context'

type CartContextValue = {
  cart: Cart | null
  loading: boolean
  error: string
  refresh: () => Promise<void>
  add: (productId: string, quantity?: number) => Promise<void>
  update: (itemId: string, quantity: number) => Promise<void>
  remove: (itemId: string) => Promise<void>
  clear: () => Promise<void>
}

const CartContext = createContext<CartContextValue | null>(null)

/** Provider only: kept out of the cart page chunk so the landing route stays small. */
export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const [cart, setCart] = useState<Cart | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const isCustomer = Boolean(user?.roles.includes('CUSTOMER'))

  const refresh = useCallback(async () => {
    if (!isCustomer) { setCart(null); setError(''); return }
    setLoading(true)
    try { setCart(await getCart()); setError('') }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Your cart could not be loaded.') }
    finally { setLoading(false) }
  }, [isCustomer])

  useEffect(() => { if (!authLoading) void Promise.resolve().then(refresh) }, [authLoading, refresh])

  useEffect(() => {
    const clear = () => { setCart(null); setError('') }
    window.addEventListener('cloudresilience:unauthorized', clear)
    window.addEventListener('cloudresilience:logout', clear)
    return () => { window.removeEventListener('cloudresilience:unauthorized', clear); window.removeEventListener('cloudresilience:logout', clear) }
  }, [])

  const value = useMemo<CartContextValue>(() => ({
    cart, loading, error, refresh,
    async add(productId, quantity = 1) { setCart(await addCartItem(productId, quantity)); setError('') },
    async update(itemId, quantity) { setCart(await updateCartItem(itemId, quantity)); setError('') },
    async remove(itemId) { setCart(await removeCartItem(itemId)); setError('') },
    async clear() { setCart(await clearApiCart()); setError('') },
  }), [cart, loading, error, refresh])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const value = useContext(CartContext)
  if (!value) throw new Error('useCart must be used within CartProvider')
  return value
}
