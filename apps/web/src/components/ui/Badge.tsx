import clsx from 'clsx'
import type { HTMLAttributes } from 'react'
import type { VariantProps } from 'class-variance-authority'
import { badgeStyles } from './styles'

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeStyles>

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={clsx(badgeStyles({ tone }), className)} {...props} />
}
