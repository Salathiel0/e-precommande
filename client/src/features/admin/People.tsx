import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, MessageCircle, Star, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { Empty, ErrorState, Loading, Photo, StatusBadge } from '@/components/bits'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/field'
import { Confirm, Dialog } from '@/components/ui/overlay'
import { useCategories, useShop } from '@/hooks/data'
import { api, errorText } from '@/lib/api'
import { dateTime, fcfa, longDate, phone, wa } from '@/lib/format'
import type { Status, Testimonial } from '@/lib/types'
import { Head, Panel, Table, UploadButton, useT } from './ui'

type Client = { id: number; firstName: string; lastName: string; whatsapp: string; residence: string; createdAt: string; orders: number; value: number }
type ClientDetail = Client & { history: { number: string; status: Status; mode: 'RETRAIT' | 'LIVRAISON'; total: number; createdAt: string }[] }
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const useGreeting = () => { const t = useT(); const shop = useShop(); return (c: Client) => wa(c.whatsapp, t('clients.msg', { name: c.firstName, shop: shop?.name ?? t('shop.name', { ns: 'common' }) })) }

export function Clients() {
  const t = useT()
  const greet = useGreeting()
  const [q, setQ] = useState('')
  const { data, error, refetch } = useQuery({ queryKey: ['admin', 'clients'], queryFn: () => api.get<Client[]>('/admin/clients') })
  if (error && !data) return <ErrorState error={error} retry={refetch} />
  if (!data) return <Loading />
  const digits = q.replace(/\D/g, '')
  const rows = data.filter((c) => plain(`${c.firstName} ${c.lastName} ${c.residence}`).includes(plain(q.trim())) || (digits.length > 2 && c.whatsapp.includes(digits)))
  return (
    <>
      <Head title={t('nav.clients')} />
      {!data.length ? <Empty title={t('clients.empty')} text={t('clients.emptyText')} /> : (
        <>
          <Input className="mb-4 max-w-md" value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('clients.search')} placeholder={t('clients.search')} />
          {rows.length ? <Table caption={t('nav.clients')} rows={rows} columns={[
            { key: 'n', label: t('clients.name'), main: true, cell: (c) => <Link to={String(c.id)} className="inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline">{c.firstName} {c.lastName}</Link> },
            { key: 'r', label: t('clients.residence'), cell: (c) => c.residence },
            { key: 'd', label: t('clients.since'), cell: (c) => <span className="whitespace-nowrap">{longDate(c.createdAt)}</span> },
            { key: 'o', label: t('clients.orders'), right: true, cell: (c) => c.orders },
            { key: 'v', label: t('clients.value'), right: true, cell: (c) => <span className="whitespace-nowrap">{fcfa(c.value)}</span> },
            { key: 'w', label: t('clients.whatsapp'), cell: (c) => <a href={greet(c)} target="_blank" rel="noreferrer" aria-label={`${t('clients.contact')} : ${c.firstName} ${c.lastName}`} className="link inline-flex min-h-11 items-center gap-2 whitespace-nowrap"><MessageCircle className="size-4" aria-hidden />{phone(c.whatsapp)}</a> },
          ]} /> : <p className="py-8">{t('clients.noMatch')}</p>}
        </>
      )}
    </>
  )
}
export function ClientPage() {
  const { id } = useParams()
  const t = useT()
  const greet = useGreeting()
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const { data: c, error, refetch } = useQuery({ queryKey: ['admin', 'client', id], queryFn: () => api.get<ClientDetail>(`/admin/clients/${id}`) })
  if (error && !c) return <ErrorState error={error} retry={refetch} />
  if (!c) return <Loading />
  const create = async () => { setBusy(true); try { setLink((await api.post<{ link: string }>(`/admin/clients/${id}/reset-link`)).link) } catch (e) { toast.error(errorText(e)) } setBusy(false) }
  const facts = [['whatsapp', phone(c.whatsapp)], ['residence', c.residence], ['since', longDate(c.createdAt)], ['orders', c.orders], ['value', fcfa(c.value)]] as const
  return (
    <>
      <Link to="/admin/clientes" className="link mb-3 inline-flex min-h-11 items-center gap-2"><ArrowLeft className="size-4" aria-hidden />{t('clients.back')}</Link>
      <Head title={`${c.firstName} ${c.lastName}`}><Button asChild><a href={greet(c)} target="_blank" rel="noreferrer"><MessageCircle />{t('clients.contact')}</a></Button></Head>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.5fr]">
        <div className="grid gap-6">
          <Panel><dl className="num grid gap-3">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-muted-foreground">{t(`clients.${k}`)}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl></Panel>
          <Panel title={t('clients.resetTitle')} hint={t('clients.resetText')}>
            {link ? <div role="status"><p>{t('clients.resetReady')}</p><p className="mt-2 break-all bg-surface p-3 text-sm">{link}</p><Button asChild className="mt-3 w-full"><a href={wa(c.whatsapp, t('clients.resetMsg', { name: c.firstName, link, interpolation: { escapeValue: false } }))} target="_blank" rel="noreferrer"><MessageCircle />{t('clients.resetSend')}</a></Button></div>
              : <Button variant="outline" loading={busy} onClick={create}>{t('clients.resetCreate')}</Button>}
          </Panel>
        </div>
        <Panel title={t('clients.history')}>
          {c.history.length ? <ul className="divide-y border-t">{c.history.map((o) => <li key={o.number}><Link to={`/admin/precommandes/${o.number}`} className="num flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 hover:bg-surface"><span><span className="font-semibold">{o.number}</span><span className="block text-sm text-muted-foreground">{dateTime(o.createdAt)}</span></span><StatusBadge status={o.status} mode={o.mode} /><span className="font-semibold">{fcfa(o.total)}</span></Link></li>)}</ul> : <p className="text-muted-foreground">{t('clients.noHistory')}</p>}
        </Panel>
      </div>
    </>
  )
}

export function Testimonials() {
  const t = useT()
  const { t: c } = useTranslation()
  const qc = useQueryClient()
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['admin'] }); void qc.invalidateQueries({ queryKey: ['home'] }) }
  const { data, error, refetch } = useQuery({ queryKey: ['admin', 'testimonials'], queryFn: () => api.get<Testimonial[]>('/admin/testimonials') })
  const [del, setDel] = useState<Testimonial | null>(null)
  if (error && !data) return <ErrorState error={error} retry={refetch} />
  if (!data) return <Loading />
  const set = async (id: number, status: Testimonial['status']) => { try { await api.patch(`/admin/testimonials/${id}`, { status }) } catch (e) { toast.error(errorText(e)) } refresh() }
  const order = { EN_ATTENTE: 0, PUBLIE: 1, REFUSE: 2 }
  return (
    <>
      <Head title={t('nav.testimonials')} />
      {data.length > 0 && <p className="mb-5 text-muted-foreground">{t('testimonials.help')} <span className="num font-semibold text-foreground">{t('testimonials.shown', { shown: data.filter((x) => x.status === 'PUBLIE').length, total: data.length })}</span></p>}
      {!data.length ? <Empty title={t('testimonials.empty')} text={t('testimonials.emptyText')} /> : (
        <ul className="grid gap-px border bg-border">
          {[...data].sort((a, b) => order[a.status] - order[b.status]).map((x) => (
            <li key={x.id} className="grid gap-4 bg-background p-4 sm:p-5 lg:grid-cols-[1fr_auto]">
              <div><p className="flex flex-wrap items-center gap-x-3"><span className="font-semibold">{x.firstName}</span><span role="img" aria-label={c('account.stars', { count: x.rating })} className="flex text-brand">{[1, 2, 3, 4, 5].map((n) => <Star key={n} className="size-4" fill={n <= x.rating ? 'currentColor' : 'none'} aria-hidden />)}</span><span className="text-sm text-muted-foreground">{t(`testimonials.${x.status}`)}, {longDate(x.createdAt)}</span></p><p className="mt-2 max-w-prose whitespace-pre-line">{x.text}</p></div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><Checkbox label={t('testimonials.show')} checked={x.status === 'PUBLIE'} onCheckedChange={(v) => set(x.id, v === true ? 'PUBLIE' : 'REFUSE')} />{x.status === 'EN_ATTENTE' && <Button variant="outline" onClick={() => set(x.id, 'REFUSE')}>{t('testimonials.hide')}</Button>}<Button variant="quiet" size="icon" aria-label={t('testimonials.deleteTitle')} onClick={() => setDel(x)}><Trash2 /></Button></div>
            </li>
          ))}
        </ul>
      )}
      <Confirm open={!!del} onOpenChange={(o) => !o && setDel(null)} title={t('testimonials.deleteTitle')} description={t('testimonials.deleteText')} action={c('common.delete')} onConfirm={async () => { try { await api.del(`/admin/testimonials/${del!.id}`) } catch (e) { toast.error(errorText(e)) } setDel(null); refresh() }} />
    </>
  )
}

export function Messages() {
  const t = useT()
  const { data, error, refetch } = useQuery({ queryKey: ['admin', 'promo'], queryFn: () => api.get<{ audience: number }>('/admin/promo'), staleTime: 0 })
  const categories = useCategories().data ?? []
  const empty = { title: '', message: '', link: '/catalogue', image: null as string | null }
  const [d, setD] = useState(empty)
  const [ask, setAsk] = useState(false)
  const [bad, setBad] = useState(false)
  const [busy, setBusy] = useState(false)
  if (error && !data) return <ErrorState error={error} retry={refetch} />
  if (!data) return <Loading />
  const n = data.audience
  const send = async () => { setBusy(true); try { const { sent } = await api.post<{ sent: number }>('/admin/promo', d); toast.success(t('messages.sent', { count: sent })); setD(empty) } catch (e) { toast.error(errorText(e)) } setBusy(false); setAsk(false) }
  const required = (v: string) => (bad && !v.trim() ? t('form.required', { ns: 'common' }) : undefined)
  return (
    <>
      <Head title={t('nav.messages')} />
      <div className="max-w-2xl border bg-background p-5">
        <p>{t('messages.lead')}</p><p className="num mt-2 font-semibold">{n ? t('messages.audience', { count: n }) : t('messages.audience_zero')}</p>
        <form noValidate className="mt-6 grid gap-5" onSubmit={(e) => { e.preventDefault(); if (!d.title.trim() || !d.message.trim()) return setBad(true); setBad(false); setAsk(true) }}>
          <Field label={t('messages.title')} error={required(d.title)}><Input maxLength={60} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></Field>
          <Field label={t('messages.text')} error={required(d.message)}><Textarea maxLength={240} value={d.message} onChange={(e) => setD({ ...d, message: e.target.value })} /></Field>
          <Field label={t('messages.link')}><Select value={d.link} onChange={(e) => setD({ ...d, link: e.target.value })}><option value="/catalogue">{t('messages.linkCatalog')}</option>{categories.map((x) => <option key={x.id} value={`/catalogue?categorie=${x.slug}`}>{x.name}</option>)}</Select></Field>
          <Field label={t('messages.photo')} optional hint={t('messages.photoHint')}>
            {d.image ? (
              <div className="relative max-w-sm"><Photo src={d.image} alt="" sizes="24rem" ratio="aspect-[1.91/1]" className="object-center" /><Button type="button" variant="outline" size="icon" className="absolute right-2 top-2 bg-background" aria-label={t('messages.photoRemove')} onClick={() => setD({ ...d, image: null })}><X /></Button></div>
            ) : <UploadButton label={t('messages.photoAdd')} className="max-w-sm" onUploaded={([url]) => setD({ ...d, image: url })} />}
          </Field>
          <Button type="submit" size="lg" disabled={!n}>{t('messages.send')}</Button>
        </form>
      </div>
      <Dialog open={ask} onOpenChange={setAsk} title={t('messages.confirmTitle')} description={t('messages.confirmText', { count: n })}>{d.image && <Photo src={d.image} alt="" sizes="28rem" ratio="aspect-[1.91/1]" className="mb-3 object-center" />}<p className="font-semibold">{d.title}</p><p className="mt-1">{d.message}</p><Button className="mt-5 w-full" size="lg" loading={busy} onClick={send}>{t('messages.send')}</Button></Dialog>
    </>
  )
}
