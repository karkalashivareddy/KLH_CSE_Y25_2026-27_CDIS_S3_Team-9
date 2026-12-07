import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ThemeContext, type MotionSetting, type ResolvedTheme, type ThemeSetting, type ThemeState } from './theme-context'

const THEME_KEY = 'cr-theme'
const MOTION_KEY = 'cr-motion'
function readTheme(): ThemeSetting {
  try {
    const value = window.localStorage.getItem(THEME_KEY)
    return value === 'light' || value === 'dark' || value === 'system' ? value : 'dark'
  } catch {
    return 'dark'
  }
}

function readMotion(): MotionSetting {
  try {
    return window.localStorage.getItem(MOTION_KEY) === 'off' ? 'off' : 'on'
  } catch {
    return 'on'
  }
}

function mediaMatches(query: string): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches
}

function subscribeToMedia(query: string, listener: (matches: boolean) => void): (() => void) | undefined {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
  const media = window.matchMedia(query)
  const handler = (event: MediaQueryListEvent) => listener(event.matches)
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', handler)
    return () => media.removeEventListener('change', handler)
  }
  media.addListener(handler)
  return () => media.removeListener(handler)
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Keep server and hydration output identical. theme-init.js sets the root
  // theme attributes before CSS paints, so synchronizing React's control state
  // can run after paint instead of forcing a synchronous full-tree rerender.
  const [theme, setThemeState] = useState<ThemeSetting>('dark')
  const [motion, setMotionState] = useState<MotionSetting>('on')
  const [prefersLight, setPrefersLight] = useState(false)
  const [systemReducedMotion, setSystemReducedMotion] = useState(false)
  const [settingsReady, setSettingsReady] = useState(false)

  const resolvedTheme: ResolvedTheme = theme === 'system' ? (prefersLight ? 'light' : 'dark') : theme

  const setTheme = useCallback((next: ThemeSetting) => {
    setThemeState(next)
    try { window.localStorage.setItem(THEME_KEY, next) } catch { /* storage unavailable */ }
  }, [])

  const toggleTheme = useCallback(() => {
    const next: ThemeSetting = theme === 'dark' ? 'light' : theme === 'light' ? 'system' : 'dark'
    setTheme(next)
  }, [theme, setTheme])

  const setMotion = useCallback((next: MotionSetting) => {
    setMotionState(next)
    try { window.localStorage.setItem(MOTION_KEY, next) } catch { /* storage unavailable */ }
  }, [])

  const toggleMotion = useCallback(() => {
    setMotion(motion === 'on' ? 'off' : 'on')
  }, [motion, setMotion])

  useEffect(() => {
    // Defer the nonvisual React settings synchronization until after the
    // browser's first paint. theme-init.js has already applied these values
    // directly to <html>, so this does not create a theme flash.
    const timer = window.setTimeout(() => {
      setThemeState(readTheme())
      setMotionState(readMotion())
      setPrefersLight(mediaMatches('(prefers-color-scheme: light)'))
      setSystemReducedMotion(mediaMatches('(prefers-reduced-motion: reduce)'))
      setSettingsReady(true)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => subscribeToMedia('(prefers-color-scheme: light)', setPrefersLight), [])
  useEffect(() => subscribeToMedia('(prefers-reduced-motion: reduce)', setSystemReducedMotion), [])

  useEffect(() => {
    if (!settingsReady) return undefined
    const root = document.documentElement
    const previous = root.getAttribute('data-theme')
    root.setAttribute('data-theme', resolvedTheme)
    root.setAttribute('data-theme-setting', theme)

    if (!previous || previous === resolvedTheme || systemReducedMotion || motion === 'off') return undefined
    root.setAttribute('data-theme-transition', '')
    const timer = window.setTimeout(() => root.removeAttribute('data-theme-transition'), 250)
    return () => {
      window.clearTimeout(timer)
      root.removeAttribute('data-theme-transition')
    }
  }, [resolvedTheme, theme, systemReducedMotion, motion, settingsReady])

  useEffect(() => {
    if (!settingsReady) return
    document.documentElement.setAttribute('data-motion', motion === 'off' || systemReducedMotion ? 'off' : 'on')
  }, [motion, systemReducedMotion, settingsReady])

  const value = useMemo<ThemeState>(() => ({
    theme,
    resolvedTheme,
    motion,
    systemReducedMotion,
    setTheme,
    toggleTheme,
    setMotion,
    toggleMotion,
  }), [theme, resolvedTheme, motion, systemReducedMotion, setTheme, toggleTheme, setMotion, toggleMotion])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
