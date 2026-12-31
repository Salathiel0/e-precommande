import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, MessageCircle, ReceiptText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Empty, ErrorState, Loading, StatusBadge, useStatusLabel } from '@/components/bits'
import { OrderItems } from '@/components/OrderBits'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/field'
import { Confirm } from '@/components/ui/overlay'
import { useShop } from '@/hooks/data'
import { api, ApiError, errorText } from '@/lib/api'
import { dateTime, dayDate, fcfa, fullDateTime, phone, wa } from '@/lib/format'
import type { Order, Paged, Status } from '@/lib/types'
import { Head, Panel, Table, useT } from './ui'

const STATUSES: Status[] = ['EN_ATTENTE', 'CONFIRMEE', 'PRETE', 'TERMINEE', 'ANNULEE']
const FILTERS = { statut: 'status', mode: 'mode', q: 'q', du: 'from', au: 'to', page: 'page' } as const

/** Recherche écrite dans l'adresse après une courte pause. */
export function useDebounced(value: string, apply: (v: string) => void) {
  const [text, setText] = useState(value)
  useEffect(() => setText((x) => (x.trim() === value ? x : value)), [value])
  useEffect(() => { if (text.trim() === value) return; const id = setTimeout(() => apply(text.trim()), 350); return () => clearTimeout(id) })
  return [text, setText] as const
}
export function Orders() {
  const t = useT()
  const { t: c } = useTranslation()
  const label = useStatusLabel()
  const [params, setParams] = useSearchParams()
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); if (k !== 'page') p.delete('page'); setParams(p, { replace: true, preventScrollReset: k !== 'page' }) }
  const [q, setQ] = useDebounced(params.get('q') ?? '', (v) => set('q', v))
  const query = new URLSearchParams()
  for (const [k, v] of Object.entries(FILTERS)) if (params.get(k)) query.set(v, params.get(k)!)
  const { data, error, refetch } = useQuery({ queryKey: ['admin', 'orders', query.toString()], queryFn: () => api.get<Paged<Order>>(`/admin/orders?${query}`), placeholderData: keepPreviousData, staleTime: 0 })
  const filtered = [...params.keys()].some((k) => k !== 'page')
  return (
    <>
      <Head title={t('nav.orders')} />
      <div className="mb-5 grid grid-cols-2 items-end gap-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr]">
        <Field label={t('orders.find')} className="col-span-2 lg:col-span-1"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('orders.search')} /></Field>
        <Field label={t('orders.status')}><Select value={params.get('statut') ?? ''} onChange={(e) => set('statut', e.target.value)}><option value="">{t('orders.all')}</option>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</Select></Field>
        <Field label={t('orders.mode')}><Select value={params.get('mode') ?? ''} onChange={(e) => set('mode', e.target.value)}><option value="">{t('orders.all')}</option>{['RETRAIT', 'LIVRAISON'].map((m) => <option key={m} value={m}>{t(`orders.${m}`)}</option>)}</Select></Field>
        <Field label={t('orders.from')}><Input type="date" value={params.get('du') ?? ''} onChange={(e) => set('du', e.target.value)} /></Field>
        <Field label={t('orders.to')}><Input type="date" value={params.get('au') ?? ''} onChange={(e) => set('au', e.target.value)} /></Field>
      </div>
      {error && !data ? <ErrorState error={error} retry={refetch} /> : !data ? <Loading /> : !data.items.length ? (
        <Empty title={t('orders.empty')} text={t(filtered ? 'orders.emptyText' : 'orders.emptyNone')}>{filtered && <Button variant="outline" onClick={() => setParams({})}>{t('orders.reset')}</Button>}</Empty>
      ) : (
        <>
          <div className="mb-3 flex min-h-6 flex-wrap items-center justify-between gap-3"><p role="status" className="num text-muted-foreground">{t('dash.count', { count: data.total })}</p>{filtered && <button type="button" className="link" onClick={() => setParams({})}>{t('orders.reset')}</button>}</div>
          <Table caption={t('nav.orders')} rows={data.items} columns={[
            { key: 'n', label: t('orders.number'), main: true, cell: (o) => <Link to={o.number} className="whitespace-nowrap font-semibold underline-offset-4 after:absolute after:inset-0 hover:underline">{o.number}</Link> },
            { key: 'c', label: t('orders.client'), cell: (o) => `${o.user.firstName} ${o.user.lastName}` },
            { key: 'd', label: t('orders.received'), cell: (o) => <span className="whitespace-nowrap">{dateTime(o.createdAt)}</span> },
            { key: 'm', label: t('orders.when'), cell: (o) => <>{t(`orders.${o.mode}`)}{o.pickupAt && <span className="block text-sm text-muted-foreground">{dateTime(o.pickupAt)}</span>}</> },
            { key: 's', label: t('orders.status'), cell: (o) => <StatusBadge status={o.status} mode={o.mode} /> },
            { key: 't', label: c('common.total'), right: true, cell: (o) => <span className="whitespace-nowrap font-semibold">{fcfa(o.total)}</span> },
          ]} />
          {data.pages > 1 && <div className="mt-5 flex items-center justify-center gap-4"><Button variant="outline" disabled={data.page <= 1} onClick={() => set('page', String(data.page - 1))}>{c('common.previous')}</Button><span className="num">{t('orders.page', { page: data.page, pages: data.pages })}</span><Button variant="outline" disabled={data.page >= data.pages} onClick={() => set('page', String(data.page + 1))}>{c('common.next')}</Button></div>}
        </>
      )}
    </>
  )
}

export function OrderPage() {
  const { number } = useParams()
  const t = useT()
  const { t: c } = useTranslation()
  const label = useStatusLabel()
  const shop = useShop()
  const qc = useQueryClient()
  const [busy, setBusy] = useState<Status | null>(null)
  const [ask, setAsk] = useState(false)
  // Remise : la cliente (ou le livreur) donne son code à 4 chiffres, la boutique le saisit.
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState('')
  const { data: o, error, refetch } = useQuery({ queryKey: ['admin', 'order', number], queryFn: () => api.get<Order>(`/admin/orders/${number}`), staleTime: 0 })
  if (error && !o) return <ErrorState error={error} retry={refetch} />
  if (!o) return <Loading />
  // Le message suit le statut : confirmée, prête, récupérée ou annulée. La boutique n'a plus qu'à l'envoyer.
  const message = (x: Order) => wa(x.user.whatsapp, t(x.status === 'EN_ATTENTE' ? 'orders.msg' : x.status === 'PRETE' ? `orders.msg_PRETE_${x.mode}` : `orders.msg_${x.status}`, { name: x.user.firstName, number: x.number, shop: shop?.name ?? c('cart.theShop'), link: x.receiptUrl }))
  const change = async (status: Status) => {
    setBusy(status)
    setCodeError('')
    try { const next = await api.post<Order>(`/admin/orders/${number}/status`, { status, ...(status === 'TERMINEE' && o.code && { code }) }); setCode(''); qc.setQueryData(['admin', 'order', number], next); toast.success(t('orders.changed'), { duration: 10_000, action: { label: 'WhatsApp', onClick: () => window.open(message(next), '_blank', 'noopener') } }); void qc.invalidateQueries({ queryKey: ['admin'] }) }
    catch (e) { if (e instanceof ApiError && e.code === 'BAD_CODE') setCodeError(errorText(e)); else { toast.error(errorText(e)); void refetch() } }
    finally { setBusy(null); setAsk(false) }
  }
  const forward = o.next.find((s) => s !== 'ANNULEE')
  const action = (s: Status) => t(s === 'PRETE' || s === 'TERMINEE' ? `orders.to_${s}_${o.mode}` : `orders.to_${s}`)
  const contact = message(o)
  return (
    <>
      <Link to="/admin/precommandes" className="link mb-3 inline-flex min-h-11 items-center gap-2"><ArrowLeft className="size-4" aria-hidden />{t('orders.back')}</Link>
      <Head title={o.number}><StatusBadge status={o.status} mode={o.mode} className="text-lg" /></Head>
      <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Panel title={t('nav.products')}><OrderItems order={o} link={false} /></Panel>
        <div className="grid gap-6">
          <Panel>
            {o.next.length ? <div className="grid gap-2">{forward === 'TERMINEE' && o.code ? (
              <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); if (!/^\d{4}$/.test(code)) return setCodeError(t('orders.codeRequired')); void change('TERMINEE') }}>
                <Field label={t('orders.code')} hint={t(o.mode === 'RETRAIT' ? 'orders.codeHintShop' : 'orders.codeHintDelivery')} error={codeError}><Input inputMode="numeric" autoComplete="off" pattern="[0-9]*" maxLength={4} className="num text-2xl tracking-[0.3em]" value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 4)); setCodeError('') }} /></Field>
                <Button type="submit" size="lg" loading={busy === 'TERMINEE'} disabled={!!busy}>{action('TERMINEE')}</Button>
              </form>
            ) : forward && <Button size="lg" loading={busy === forward} disabled={!!busy} onClick={() => change(forward)}>{action(forward)}</Button>}<Button variant="danger" disabled={!!busy} onClick={() => setAsk(true)}>{action('ANNULEE')}</Button></div> : <p className="text-muted-foreground">{t('orders.final')}</p>}
          </Panel>
          <Panel title={t('orders.client')}>
            <Link to={`/admin/clientes/${o.user.id}`} className="link text-lg">{o.user.firstName} {o.user.lastName}</Link><p className="num mt-1">{phone(o.user.whatsapp)}</p><p className="text-muted-foreground">{o.user.residence}</p>
            <Button asChild variant="outline" className="mt-4 w-full"><a href={contact} target="_blank" rel="noreferrer"><MessageCircle />{t(o.status === 'EN_ATTENTE' ? 'orders.contact' : 'orders.tell')}</a></Button>{o.receiptUrl && <Button asChild variant="quiet" className="mt-2 w-full"><a href={o.receiptUrl} target="_blank" rel="noreferrer"><ReceiptText />{c('confirm.receipt')}</a></Button>}
          </Panel>
          <Panel title={t(o.mode === 'RETRAIT' ? 'orders.pickup' : 'orders.address')}><p className="whitespace-pre-line text-lg first-letter:uppercase">{o.pickupAt ? fullDateTime(o.pickupAt) : o.address}</p>{o.readyOn && <p className="mt-3 text-muted-foreground">{t('orders.ready', { date: dayDate(o.readyOn) })}</p>}{o.note && <><h3 className="mt-4 text-base">{t('orders.note')}</h3><p className="mt-1 whitespace-pre-line">{o.note}</p></>}</Panel>
          <Panel title={t('orders.history')}><ol className="grid gap-3">{o.history.map((h) => <li key={h.id}><span className="font-semibold">{label(h.status, o.mode)}</span> {t(`orders.by_${h.author}`)}<span className="num block text-sm text-muted-foreground">{dateTime(h.createdAt)}</span></li>)}</ol></Panel>
        </div>
      </div>
      <Confirm open={ask} onOpenChange={setAsk} title={t('orders.cancelTitle', { number: o.number })} description={t('orders.cancelText')} action={t('orders.to_ANNULEE')} onConfirm={() => change('ANNULEE')} />
    </>
  )
}
