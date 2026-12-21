import { cva, type VariantProps } from 'class-variance-authority'
import { LoaderCircle } from 'lucide-react'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-control text-center font-semibold leading-tight transition-[background-color,color,opacity] duration-150 disabled:opacity-55 aria-disabled:opacity-55 [&_svg]:size-5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground hover:opacity-90 active:opacity-80',
        outline: 'border border-foreground bg-transparent text-foreground hover:bg-foreground hover:text-background',
        quiet: 'text-foreground hover:bg-surface',
        danger: 'border border-destructive text-destructive hover:bg-destructive hover:text-background',
        link: 'text-brand underline decoration-1 underline-offset-4 hover:decoration-2',
      },
      size: { md: 'min-h-11 px-3.5 py-2 sm:px-5', lg: 'min-h-13 px-4 py-3 text-lg sm:px-7', icon: 'size-11', bare: 'min-h-11 px-0' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)
type Props = ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean }
export function Button({ className, variant, size, asChild, loading, disabled, children, type = 'button', ...props }: Props) {
  if (asChild) return <Slot.Root className={cn(buttonVariants({ variant, size }), className)} {...(props as object)}>{children}</Slot.Root>
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <LoaderCircle className="animate-spin" aria-hidden />}
      {children}
    </button>
  )
}
