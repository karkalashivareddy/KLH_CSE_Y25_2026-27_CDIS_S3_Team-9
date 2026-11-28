import { cva } from 'class-variance-authority'

export const buttonStyles = cva('button', {
  variants: {
    variant: {
      primary: 'button-primary',
      secondary: 'button-secondary',
      ghost: 'button-ghost',
      danger: 'button-danger',
    },
    size: {
      sm: 'button-sm',
      md: 'button-md',
      lg: 'button-lg',
    },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
})

export const badgeStyles = cva('badge', {
  variants: {
    tone: {
      neutral: 'badge-neutral',
      primary: 'badge-primary',
      success: 'badge-success',
      warning: 'badge-warning',
      danger: 'badge-danger',
    },
  },
  defaultVariants: { tone: 'neutral' },
})
