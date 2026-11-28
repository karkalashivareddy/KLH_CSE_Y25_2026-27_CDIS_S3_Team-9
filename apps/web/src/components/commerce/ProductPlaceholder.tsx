import { useId } from 'react'

function palette(seed: string) {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) % 360
  const hue = (hash + 360) % 360
  return {
    background: `hsl(${hue} 42% 92%)`,
    shape: `hsl(${hue} 58% 46%)`,
    accent: `hsl(${(hue + 38) % 360} 68% 62%)`,
  }
}

/** Deterministic same-origin SVG for products without an API image. No external resources. */
export function ProductPlaceholder({ seed, label, compact = false }: { seed: string; label: string; compact?: boolean }) {
  const titleId = useId()
  const colors = palette(seed || label)
  return <figure className={compact ? 'rc-placeholder rc-placeholder-compact' : 'rc-placeholder'} data-testid="product-placeholder">
    <svg viewBox="0 0 320 200" role="img" aria-labelledby={titleId} focusable="false">
      <title id={titleId}>Illustrative placeholder for {label}</title>
      <rect width="320" height="200" fill={colors.background} />
      <rect x="34" y="28" width="252" height="144" rx="18" fill={colors.shape} opacity="0.18" />
      <circle cx="110" cy="88" r="38" fill={colors.accent} opacity="0.85" />
      <path d="M44 166 L138 82 L206 150 L242 116 L278 166 Z" fill={colors.shape} opacity="0.72" />
      <path d="M44 174 H276" stroke={colors.shape} strokeWidth="4" strokeLinecap="round" opacity="0.5" />
    </svg>
    <figcaption>Illustrative simulation</figcaption>
  </figure>
}
