import { Check, Clock, KeyRound, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { dateTime, dayDate, fcfa } from '@/lib/format'
import { nextOpening, openState } from '@/lib/hours'
import type { Order, Shop, Status } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Photo, useStatusLabel } from './bits'

const STEPS: Status[] = ['EN_ATTENTE', 'CONFIRMEE', 'PRETE', 'TERMINEE']
/** Suivi par étapes. Une annulation arrête le fil à l'étape où elle est arrivée. */
export function Tracking({ order: o }: { order: Order }) {
  const label = useStatusLabel()
  const reached = new Map(o.history.map((h) => [h.status, h.createdAt]))
  const steps = o.status === 'ANNULEE' ? [...STEPS.filter((s) => reached.has(s)), 'ANNULEE' as const] : STEPS
  return (
    <ol className="relative">
      {steps.map((s, i) => {
        const date = reached.get(s)
        const current = s === o.status
        const cancelled = s === 'ANNULEE'
        return (
          <li key={s} aria-current={current ? 'step' : undefined} className="relative flex gap-4 pb-7 last:pb-0">
            {i < steps.length - 1 && <span aria-hidden className={cn('absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-0.5', reached.has(steps[i + 1]) ? 'bg-brand' : 'bg-border')} />}
            <span key={String(!!date)} aria-hidden
              className={cn('relative grid size-7 shrink-0 place-items-center rounded-full border-2', current && 'motion-safe:animate-pop', cancelled ? 'border-destructive bg-destructive text-background' : date ? 'border-brand bg-brand text-background' : 'border-input bg-background')}>
              {cancelled ? <X className="size-4" strokeWidth={3} /> : date && <Check className="size-4" strokeWidth={3} />}
            </span>
            <div className={cn(!date && 'text-muted-foreground')}><p className={cn(current ? 'text-lg font-bold' : 'font-medium')}>{label(s, o.mode)}</p>{date && <p className="num text-sm text-muted-foreground">{dateTime(date)}</p>}</div>
          </li>
        )
      })}
    </ol>
  )
}
export function OrderItems({ order: o, link = true }: { order: Order; link?: boolean }) {
  const { t } = useTranslation()
  return (
    <>
      <ul className="border-t">
        {o.items.map((i) => (
          <li key={i.id} className="grid grid-cols-[4.5rem_1fr_auto] gap-4 border-b py-4">
            <Photo src={i.image} alt="" sizes="72px" />
            <div className="min-w-0">{link ? <Link to={`/article/${i.slug}`} className="font-semibold underline-offset-4 hover:underline">{i.name}</Link> : <span className="font-semibold">{i.name}</span>}{i.size && <p>{t('common.size')} {i.size}</p>}<p className="num text-muted-foreground">{i.quantity} × {fcfa(i.price)}</p></div>
            <span className="num font-semibold">{fcfa(i.price * i.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex justify-between text-xl font-semibold"><span>{t('common.total')}</span><span className="num">{fcfa(o.total)}</span></p>
      {o.mode === 'LIVRAISON' && <p className="mt-1 text-muted-foreground">{t('cart.deliveryNote')}</p>}
    </>
  )
}

/** Le code à donner au livreur ou en boutique : une précommande ne peut pas être remise à la mauvaise personne. */
export function Code({ code, mode, className }: { code: string; mode: Order['mode']; className?: string }) {
  const { t } = useTranslation()
  return (
    <div className={cn('mt-8 flex items-center gap-4 bg-veil p-5', className)}>
      <KeyRound className="size-7 shrink-0 text-brand" aria-hidden />
      <div>
        <p className="font-semibold">{t('confirm.code')}</p>
        <p className="num font-display text-4xl font-semibold tracking-[0.3em]" aria-label={code.split('').join(' ')}>{code}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t(mode === 'RETRAIT' ? 'confirm.codeShop' : 'confirm.codeDelivery')}</p>
      </div>
    </div>
  )
}

/** Boutique fermée en ce moment : la précommande est enregistrée, elle sera traitée à la réouverture. */
export function ClosedNote({ shop, className }: { shop: Shop; className?: string }) {
  const { t } = useTranslation()
  const state = openState(shop)
  if (!state || state.open) return null
  const r = nextOpening(shop)
  return (
    <p role="status" className={cn('mt-6 flex max-w-prose gap-3 border-l-2 border-warning bg-background p-4', className)}>
      <Clock className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
      <span><span className="block font-semibold">{t('cart.closedNow')}</span>{t(r ? (r.in === 0 ? 'cart.closedToday' : r.in === 1 ? 'cart.closedTomorrow' : 'cart.closedLater') : 'cart.closedNext', { day: r && dayDate(r.date), time: r?.time })}</span>
    </p>
  )
}
