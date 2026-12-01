import React from 'react'
import { cva } from 'class-variance-authority'
import { cn } from '../../lib/utils.js'

const badgeVariants = cva(
  'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-medium leading-none transition-colors',
  {
    variants: {
      variant: {
        secondary: 'bg-surface text-muted-foreground',
        brand: 'border border-brand/25 bg-brand/10 text-brand',
        warn: 'border border-warn/30 bg-warn/10 text-warn',
        success: 'bg-success/12 text-success',
        danger: 'bg-danger/12 text-danger',
        outline: 'border border-line bg-background text-muted-foreground',
      },
    },
    defaultVariants: { variant: 'secondary' },
  },
)

export function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}
