import clsx from 'clsx'
import type { ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'

/** Effects that only appear in deferred below-fold sections or dev gallery routes. */

export function TiltCard({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx('cr-visual-tilt', className)}>{children}</div>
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
