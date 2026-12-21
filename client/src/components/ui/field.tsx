import { Checkbox as C, Switch as S } from 'radix-ui'
import { Check, ChevronDown, Eye, EyeOff } from 'lucide-react'
import { cloneElement, useId, useState, type ComponentProps, type ReactElement, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'

/** Étiquette visible, aide et erreur reliées au champ pour les lecteurs d'écran. */
export function Field({ label, error, hint, optional, children, className }: { label: ReactNode; error?: string; hint?: ReactNode; optional?: boolean; children: ReactElement<any>; className?: string }) {
  const id = useId()
  const { t } = useTranslation()
  const described = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined
  return (
    <div className={cn('grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-1.5', className)}>
      <label htmlFor={id} className="font-semibold">{label}{optional && <span className="font-normal text-muted-foreground"> ({t('common.optional')})</span>}</label>
      {cloneElement(children, { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': described })}
      {hint && <div id={`${id}-h`} className="text-sm text-muted-foreground">{hint}</div>}
      {error && <p id={`${id}-e`} role="alert" className="text-sm font-medium text-destructive">{error}</p>}
    </div>
  )
}
export const Input = ({ className, ...p }: ComponentProps<'input'>) => <input className={cn('control', className)} {...p} />
export const Textarea = ({ className, ...p }: ComponentProps<'textarea'>) => <textarea className={cn('control h-auto min-h-28 py-2.5', className)} {...p} />
export const Select = ({ className, wrapperClass, children, ...p }: ComponentProps<'select'> & { wrapperClass?: string }) => (
  <span className={cn('relative block', wrapperClass)}>
    <select className={cn('control appearance-none truncate pr-10', className)} {...p}>{children}</select>
    <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
  </span>
)
export function PasswordInput(p: ComponentProps<'input'>) {
  const [show, setShow] = useState(false)
  const { t } = useTranslation()
  return (
    <span className="relative block">
      <Input {...p} type={show ? 'text' : 'password'} className="pr-12" />
      <button type="button" onClick={() => setShow(!show)} aria-label={t(show ? 'auth.hidePassword' : 'auth.showPassword')} className="absolute right-0 top-0 grid size-12 place-items-center text-muted-foreground hover:text-foreground">
        {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </span>
  )
}
export function Checkbox({ label, hint, ...p }: ComponentProps<typeof C.Root> & { label: ReactNode; hint?: ReactNode }) {
  const id = useId()
  return (
    <div className="flex min-h-11 items-start gap-3 py-2">
      <C.Root id={id} {...p} className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-control border border-input bg-background text-primary-foreground data-[state=checked]:border-primary data-[state=checked]:bg-primary"><C.Indicator><Check className="size-4" strokeWidth={3} /></C.Indicator></C.Root>
      <label htmlFor={id}>{label}{hint && <span className="block text-sm text-muted-foreground">{hint}</span>}</label>
    </div>
  )
}
export function Toggle({ label, hint, className, ...p }: ComponentProps<typeof S.Root> & { label: ReactNode; hint?: ReactNode }) {
  const id = useId()
  return (
    <div className={cn('flex min-h-11 items-center justify-between gap-4 py-2', className)}>
      <label htmlFor={id} className="font-medium">{label}{hint && <span className="block text-sm font-normal text-muted-foreground">{hint}</span>}</label>
      <S.Root id={id} {...p} className="relative h-7 w-12 shrink-0 rounded-full border border-input bg-surface transition-colors after:absolute after:-inset-2 data-[state=checked]:border-primary data-[state=checked]:bg-primary disabled:opacity-55"><S.Thumb className="block size-5 translate-x-1 rounded-full bg-input transition-transform duration-150 data-[state=checked]:translate-x-[1.4rem] data-[state=checked]:bg-primary-foreground" /></S.Root>
    </div>
  )
}
