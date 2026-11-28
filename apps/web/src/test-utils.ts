import type { ThemeState } from './theme-context'

export function makeThemeState(overrides: Partial<ThemeState> = {}): ThemeState {
  return {
    theme: 'dark',
    resolvedTheme: 'dark',
    motion: 'on',
    systemReducedMotion: false,
    setTheme: () => undefined,
    toggleTheme: () => undefined,
    setMotion: () => undefined,
    toggleMotion: () => undefined,
    ...overrides,
  }
}
