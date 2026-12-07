import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ApiError, changePassword, getCurrentUser, login as apiLogin, logout as apiLogout, register as apiRegister, updateProfile, type User } from './api'
import { AuthContext, type AuthContextValue } from './auth-context'
import { clearAccountWishlistCache } from './lib/wishlist'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const bootstrap = useRef<Promise<User> | null>(null)
  const authChanged = useRef(false)

  useEffect(() => {
    let active = true
    const clearOnUnauthorized = () => {
      if (!active) return
      authChanged.current = true
      clearAccountWishlistCache()
      setUser(null)
      window.dispatchEvent(new Event('cloudresilience:session-expired'))
    }
    window.addEventListener('cloudresilience:unauthorized', clearOnUnauthorized)
    bootstrap.current ??= getCurrentUser()
    bootstrap.current.then((current) => { if (active && !authChanged.current) setUser(current) })
      .catch((error: unknown) => { if (active && !authChanged.current && !(error instanceof ApiError && error.status === 401)) setUser(null) })
      .finally(() => { if (active) setLoading(false) })
    return () => {
      active = false
      window.removeEventListener('cloudresilience:unauthorized', clearOnUnauthorized)
    }
  }, [])

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    async login(input) {
      const authenticated = await apiLogin(input)
      authChanged.current = true
      setUser(authenticated)
      return authenticated
    },
    async register(input) { return apiRegister(input) },
    async rename(input) {
      const updated = await updateProfile(input)
      setUser((current) => current?.id === updated.id ? updated : current)
      return updated
    },
    async changePassword(current, replacement) {
      await changePassword(current, replacement)
      authChanged.current = true
      clearAccountWishlistCache()
      setUser(null)
      window.dispatchEvent(new Event('cloudresilience:logout'))
    },
    async logout() {
      await apiLogout()
      authChanged.current = true
      clearAccountWishlistCache()
      setUser(null)
      window.dispatchEvent(new Event('cloudresilience:logout'))
    },
  }), [user, loading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
