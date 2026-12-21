import { CircleAlert, CircleCheck, CircleX, Clock, PackageCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { errorText } from '@/lib/api'
import type { Mode, Status } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'

const SIZES = [400, 600, 800, 1600]
/** Photo 4:5 : la place est réservée, la bonne taille est chargée, à la demande. */
export function Photo({ src, alt, sizes, eager, priority = eager, className, ratio = 'aspect-[4/5]' }: { src: string | null | undefined; alt: string; sizes: string; eager?: boolean; priority?: boolean; className?: string; ratio?: string }) {
  if (!src) return <div className={cn('bg-surface', ratio, className)} aria-hidden />
  return (
    <img src={`${src}-800.webp`} srcSet={SIZES.map((w) => `${src}-${w}.webp ${w}w`).join(', ')} sizes={sizes} alt={alt} draggable={false}
      loading={eager ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} decoding="async" className={cn('w-full bg-surface object-cover object-top', ratio, className)} />
  )
}
/** Information que la boutique n'a pas encore donnée. */
export const Missing = ({ children }: { children: ReactNode }) => {
  const { t } = useTranslation()
  return <span title={t('common.toComplete')} className="underline decoration-dotted decoration-1 underline-offset-4">[{children}]</span>
}
export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn('animate-wait bg-surface', className)} />
export function Loading({ className }: { className?: string }) {
  const { t } = useTranslation()
  return <div role="status" className={cn('grid min-h-[50vh] content-start gap-4 py-10', className)}><span className="sr-only">{t('common.loading')}</span><Skeleton className="h-10 w-2/3 max-w-sm" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
}
export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="flex flex-col items-start gap-4 py-12">
      <CircleAlert className="size-8 text-destructive" aria-hidden />
      <p className="max-w-prose text-lg">{errorText(error)}</p>
      {retry && <Button variant="outline" onClick={retry}>{t('common.retry')}</Button>}
    </div>
  )
}
/** `page` : ce message remplace la page entière, son titre devient le titre principal. */
export const Empty = ({ title, text, children, compact, page }: { title: string; text?: string; children?: ReactNode; compact?: boolean; page?: boolean }) => (
  <div className={cn('flex flex-col items-start gap-3', compact ? 'py-8' : 'py-14')}>
    {page ? <h1 className="text-3xl">{title}</h1> : <h2 className={compact ? 'text-xl' : 'text-3xl'}>{title}</h2>}
    {text && <p className="max-w-prose text-muted-foreground">{text}</p>}
    {children && <div className="mt-2 flex flex-wrap gap-3">{children}</div>}
  </div>
)
export function useStatusLabel() {
  const { t } = useTranslation()
  return (s: Status, mode?: Mode) => t(s === 'PRETE' || s === 'TERMINEE' ? `status.${s}_${mode ?? 'ANY'}` : `status.${s}`)
}
const LOOK: Record<Status, [typeof Clock, string]> = {
  EN_ATTENTE: [Clock, 'text-warning'], CONFIRMEE: [CircleCheck, 'text-brand'], PRETE: [PackageCheck, 'text-success'], TERMINEE: [CircleCheck, 'text-muted-foreground'], ANNULEE: [CircleX, 'text-destructive'],
}
export function StatusBadge({ status, mode, className }: { status: Status; mode?: Mode; className?: string }) {
  const label = useStatusLabel()
  const [Icon, color] = LOOK[status]
  return <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap font-semibold', color, className)}><Icon className="size-4.5 shrink-0" aria-hidden />{label(status, mode)}</span>
}
export const PageTitle = ({ children, aside }: { children: ReactNode; aside?: ReactNode }) => (
  <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><h1 className="text-4xl sm:text-5xl">{children}</h1>{aside}</div>
)
