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

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}
