import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme, type ThemeSetting } from '../../theme-context'
import { Button } from '../ui/Button'

const nextTheme: Record<ThemeSetting, ThemeSetting> = { dark: 'light', light: 'system', system: 'dark' }

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const next = nextTheme[theme]
  const label = `Theme: ${theme}. Switch to ${next}.`
  const Icon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor

  return <Button variant="ghost" size="sm" className="icon-button theme-toggle" aria-label={label} title={label} onClick={toggleTheme}>
    <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
    <span className="toggle-label" aria-hidden="true">{theme === 'dark' ? 'Dark' : theme === 'light' ? 'Light' : 'System'}</span>
  </Button>
}
