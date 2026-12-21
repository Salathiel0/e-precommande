import { useQuery } from '@tanstack/react-query'
import { CircleCheck, MessageCircle, ReceiptText } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams } from 'react-router'
import { ErrorState, Loading } from '@/components/bits'
import { PushCard } from '@/components/PushCard'
import { Button } from '@/components/ui/button'
import { useTitle } from '@/hooks/data'
import { api } from '@/lib/api'
import { dayDate, fcfa, fullDateTime } from '@/lib/format'
import type { Order } from '@/lib/types'

export default function Confirmation() {
  const { number } = useParams()
  const opened = !!useLocation().state?.opened
  const { t } = useTranslation()
  useTitle(t('confirm.title'))
  const { data: o, error, refetch } = useQuery({ queryKey: ['order', number], queryFn: () => api.get<Order>(`/account/orders/${number}`) })
  if (error && !o) return <div className="wrap"><ErrorState error={error} retry={refetch} /></div>
  if (!o) return <Loading className="wrap" />
  return (
    <div className="wrap pb-20 pt-10 lg:pb-32 lg:pt-20">
      <div className="max-w-3xl">
        <CircleCheck className="size-10 text-success" aria-hidden />
        <h1 className="title mt-4">{t('confirm.title')}</h1>
        <p className="num mt-6 font-display text-3xl font-semibold tracking-tight text-brand">{o.number}</p>
        <p className="mt-4 max-w-prose text-lg">{t(o.whatsappSentAt ? 'confirm.textSent' : !o.whatsappUrl ? 'confirm.textNone' : opened ? 'confirm.textOpened' : 'confirm.text')}</p>
        {o.whatsappUrl && !o.whatsappSentAt && <Button asChild size="lg" className="mt-6 w-full sm:w-auto"><a href={o.whatsappUrl} target="_blank" rel="noreferrer"><MessageCircle />{t(opened ? 'confirm.reopen' : 'confirm.send')}</a></Button>}
        <dl className="num mt-8 grid gap-x-8 gap-y-1 border-y py-5 sm:grid-cols-[auto_1fr]">
          <dt className="text-muted-foreground">{t('common.total')}</dt><dd className="font-semibold">{fcfa(o.total)}</dd>
          <dt className="text-muted-foreground">{t(o.mode === 'RETRAIT' ? 'account.pickup' : 'account.delivery')}</dt><dd className="font-semibold">{o.pickupAt ? fullDateTime(o.pickupAt) : o.address}</dd>
          {o.readyOn && <><dt className="text-muted-foreground">{t('confirm.ready')}</dt><dd className="font-semibold">{dayDate(o.readyOn)}</dd></>}
        </dl>
        {o.mode === 'LIVRAISON' && <p className="mt-3 text-muted-foreground">{t('cart.deliveryNote')}</p>}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {o.receiptUrl && <Button asChild size="lg" variant="outline"><a href={o.receiptUrl} target="_blank" rel="noreferrer"><ReceiptText />{t('confirm.receipt')}</a></Button>}
          <Button asChild size="lg" variant="outline"><Link to={`/compte/precommandes/${o.number}`}>{t('confirm.follow')}</Link></Button>
          <Button asChild size="lg" variant="quiet"><Link to="/catalogue">{t('confirm.continue')}</Link></Button>
        </div>
        <div className="mt-12"><PushCard prompt /></div>
      </div>
    </div>
  )
}
