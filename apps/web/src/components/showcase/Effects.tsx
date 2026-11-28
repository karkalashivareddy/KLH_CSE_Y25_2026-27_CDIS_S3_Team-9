import clsx from 'clsx'
import { useState, type ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { useScrollProgress } from '../../hooks/useScrollProgress'

export type VisualLabel = 'Illustrative simulation' | 'Sample data'

type VisualFrameProps = {
  label: VisualLabel
  title: string
  note?: string
  className?: string
  children: ReactNode
}

/** Every decorative diagram gets a visible honesty label and a text alternative. */
export function VisualFrame({ label, title, note, className, children }: VisualFrameProps) {
  return <figure className={clsx('cr-visual-frame', className)} data-cr-illustrative={label} role="group" aria-label={title}>
    <div className="cr-visual-stage" aria-hidden="true">{children}</div>
    <figcaption className="cr-visual-caption">
      <span className="cr-visual-label">{label}</span>
      {note ? <span className="cr-visual-note"> — {note}</span> : null}
    </figcaption>
  </figure>
}

export function Aurora({ className }: { className?: string }) {
  return <span className={clsx('cr-visual-aurora', className)} aria-hidden="true" />
}

export function GridBackdrop({ className }: { className?: string }) {
  return <span className={clsx('cr-visual-grid', className)} aria-hidden="true" />
}

export function Noise({ className }: { className?: string }) {
  return <span className={clsx('cr-visual-noise', className)} aria-hidden="true" />
}

export function Spotlight({ className }: { className?: string }) {
  return <span className={clsx('cr-visual-spotlight', className)} aria-hidden="true" />
}

export function GlowPulse({ className }: { className?: string }) {
  return <span className={clsx('cr-visual-glow-pulse', className)} aria-hidden="true" />
}

export function ShimmerLine({ className }: { className?: string }) {
  return <span className={clsx('cr-visual-shimmer', className)} aria-hidden="true" />
}

export function ParallaxField({ className }: { className?: string }) {
  return <span className={clsx('cr-visual-parallax', className)} aria-hidden="true" />
}

export function TiltCard({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx('cr-visual-tilt', className)}>{children}</div>
}

export function TextReveal({ children, className }: { className?: string; children: ReactNode }) {
  return <span className={clsx('cr-visual-text-reveal', className)}>{children}</span>
}

export function ImageReveal({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx('cr-visual-image-reveal', className)}>{children}</div>
}

export function MagneticLink({ className, children, ...props }: LinkProps & { children: ReactNode }) {
  return <Link className={clsx('cr-visual-magnetic', className)} {...props}>{children}</Link>
}

export function Marquee({ items, label }: { items: readonly string[]; label: string }) {
  return <div className="cr-visual-marquee">
    <ul aria-label={label}>
      {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
    <ul aria-hidden="true">
      {items.map((item) => <li key={`echo-${item}`}>{item}</li>)}
    </ul>
  </div>
}

/** Pointer glow uses SVG attributes; no inline style property is emitted. */
export function CursorGlow() {
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null)

  return <span
    className="cr-visual-cursor-glow"
    aria-hidden="true"
    onPointerMove={(event) => {
      const bounds = event.currentTarget.getBoundingClientRect()
      setPoint({ x: event.clientX - bounds.left, y: event.clientY - bounds.top })
    }}
    onPointerLeave={() => setPoint(null)}
  >
    <svg width="160" height="160" viewBox="0 0 160 160" focusable="false">
      {point ? <circle cx={point.x} cy={point.y} r="46" /> : null}
    </svg>
  </span>
}

export function ScrollProgressLine() {
  const progress = useScrollProgress()
  return <svg className="cr-visual-scroll-progress" width="100" height="1" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <line x1="0" y1="0.5" x2="100" y2="0.5" strokeDasharray="100" strokeDashoffset={100 - progress * 100} />
  </svg>
}
