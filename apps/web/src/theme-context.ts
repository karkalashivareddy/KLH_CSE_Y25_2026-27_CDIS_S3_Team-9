import { createContext, useContext } from 'react'

export type ThemeSetting = 'dark' | 'light' | 'system'
export type ResolvedTheme = 'dark' | 'light'
export type MotionSetting = 'on' | 'off'

export type ThemeState = {
  theme: ThemeSetting
  resolvedTheme: ResolvedTheme
  motion: MotionSetting
  systemReducedMotion: boolean
  setTheme: (theme: ThemeSetting) => void
  toggleTheme: () => void
  setMotion: (motion: MotionSetting) => void
  toggleMotion: () => void
}

export const ThemeContext = createContext<ThemeState | null>(null)

export function useTheme(): ThemeState {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used within ThemeProvider')
  return value
}
