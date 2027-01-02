import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ApiError, changePassword, getCurrentUser, login as apiLogin, logout as apiLogout, register as apiRegister, updateProfile, type User } from './api'
import { AuthActionsContext, AuthContext, AuthUserContext, type AuthContextValue } from './auth-context'
import { clearAccountWishlistCache } from './lib/wishlist'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const bootstrap = useRef<Promise<User> | null>(null)
  const authChanged = useRef(false)

  const login = useCallback(async (input: Parameters<typeof apiLogin>[0]) => {
    const authenticated = await apiLogin(input)
    authChanged.current = true
    setUser(authenticated)
    return authenticated
  }, [])
  const register = useCallback((input: Parameters<typeof apiRegister>[0]) => apiRegister(input), [])
  const rename = useCallback(async (input: { firstName: string; lastName: string }) => {
    const updated = await updateProfile(input)
    setUser((current) => current?.id === updated.id ? updated : current)
    return updated
  }, [])
  const changePasswordAction = useCallback(async (current: string, replacement: string) => {
    await changePassword(current, replacement)
    authChanged.current = true
    clearAccountWishlistCache()
    setUser(null)
    window.dispatchEvent(new Event('cloudresilience:logout'))
  }, [])
  const logout = useCallback(async () => {
    await apiLogout()
    authChanged.current = true
    clearAccountWishlistCache()
    setUser(null)
    window.dispatchEvent(new Event('cloudresilience:logout'))
  }, [])
  const actions = useMemo(() => ({ login, register, rename, changePassword: changePasswordAction, logout }), [login, register, rename, changePasswordAction, logout])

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

  const value = useMemo<AuthContextValue>(() => ({ user, loading, ...actions }), [user, loading, actions])

  return <AuthContext.Provider value={value}><AuthActionsContext.Provider value={actions}><AuthUserContext.Provider value={user}>{children}</AuthUserContext.Provider></AuthActionsContext.Provider></AuthContext.Provider>
}
