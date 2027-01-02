import { createContext, useContext } from 'react'
import type { LoginInput, RegisterInput, User } from './api'

export type AuthContextValue = {
  user: User | null
  loading: boolean
  login: (input: LoginInput) => Promise<User>
  register: (input: RegisterInput) => Promise<User>
  rename: (input: { firstName: string; lastName: string }) => Promise<User>
  changePassword: (current: string, replacement: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
const AuthUserContext = createContext<User | null | undefined>(undefined)
const AuthActionsContext = createContext<Pick<AuthContextValue, 'logout'> | null>(null)

export { AuthActionsContext, AuthUserContext }

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}

/** Subscribe to identity changes without rerendering for session-loading changes. */
export function useAuthUser() {
  const user = useContext(AuthUserContext)
  if (user === undefined) throw new Error('useAuthUser must be used within AuthProvider')
  return user
}

/** Subscribe to stable session actions without rerendering for identity or loading changes. */
export function useAuthActions() {
  const value = useContext(AuthActionsContext)
  if (!value) throw new Error('useAuthActions must be used within AuthProvider')
  return value
}
