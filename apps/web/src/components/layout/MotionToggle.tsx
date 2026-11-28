import { Pause, Play } from 'lucide-react'
import { useTheme } from '../../theme-context'
import { Button } from '../ui/Button'

export function MotionToggle() {
  const { motion, systemReducedMotion, toggleMotion } = useTheme()
  const paused = motion === 'off' || systemReducedMotion
  const label = systemReducedMotion
    ? 'Animations paused by system settings'
    : paused ? 'Resume animations' : 'Pause animations'
  const Icon = paused ? Play : Pause

  return <Button
    variant="ghost"
    size="sm"
    className="icon-button motion-toggle"
    aria-label={label}
    aria-pressed={paused}
    title={label}
    disabled={systemReducedMotion}
    onClick={toggleMotion}
  >
    <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
    <span className="toggle-label" aria-hidden="true">{paused ? 'Paused' : 'Motion'}</span>
  </Button>
}
