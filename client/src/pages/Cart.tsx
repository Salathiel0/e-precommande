import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, Info, Trash2, WifiOff } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Empty, ErrorState, Loading, PageTitle, Photo } from '@/components/bits'
import { ClosedNote } from '@/components/OrderBits'
import { Quantity } from '@/components/Quantity'
import { Button } from '@/components/ui/button'
import { Field, Input, Select, Textarea } from '@/components/ui/field'
import { useAuth, useShop, useTitle } from '@/hooks/data'
import { useOnline } from '@/hooks/online'
import { api, ApiError, errorText } from '@/lib/api'
import { cart, useCart } from '@/lib/cart'
import { dayDate, fcfa, ymd } from '@/lib/format'
import type { Mode, Order, Quote, QuoteLine, Shop } from '@/lib/types'
import { cn, uuid } from '@/lib/utils'
import { appLink, isPhone, openWaitingTab } from '@/lib/whatsapp'

/** Créneaux de 30 minutes dans les horaires du jour, sans ceux déjà passés. Abidjan est à UTC+0. */
function slots(shop: Shop, date: string) {
  const day = date && shop.hours[new Date(`${date}T00:00:00Z`).getUTCDay()]
  if (!day) return []
  const minutes = (s: string) => +s.slice(0, 2) * 60 + +s.slice(3)
  const now = new Date()
  const from = date === ymd(now) ? now.getUTCHours() * 60 + now.getUTCMinutes() : -1
  const out: string[] = []
  for (let m = minutes(day.open); m <= minutes(day.close); m += 30) if (m > from) out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
  return out
}

export default function Cart() {
  const { t } = useTranslation()
  useTitle(t('cart.title'))
  const { items } = useCart()
  const quote = useQuery({ queryKey: ['quote', items], queryFn: () => api.post<Quote>('/cart/quote', { items }), enabled: items.length > 0, placeholderData: keepPreviousData, staleTime: 0 })
  if (!items.length) return <div className="wrap"><Empty page title={t('cart.emptyTitle')} text={t('cart.emptyText')}><Button asChild size="lg"><Link to="/catalogue">{t('home.browse')}</Link></Button></Empty></div>
  if (quote.error && !quote.data) return <div className="wrap"><ErrorState error={quote.error} retry={quote.refetch} /></div>
  if (!quote.data) return <Loading className="wrap" />
  // Une ligne retirée disparaît tout de suite, sans attendre le nouveau calcul.
  const lines = quote.data.lines.filter((l) => items.some((i) => i.productId === l.productId && i.size === l.size))
  return (
    <div className="wrap pb-20 pt-8 lg:pb-32 lg:pt-14">
      <PageTitle>{t('cart.title')}</PageTitle>
      <div className="mt-8 grid items-start gap-x-16 gap-y-12 lg:grid-cols-[1fr_28rem]">
        <ul className="border-t">{lines.map((l) => <Line key={`${l.productId}-${l.size}`} line={l} quantity={items.find((i) => i.productId === l.productId && i.size === l.size)!.quantity} />)}</ul>
        <Checkout total={quote.data.total} readyOn={quote.data.readyOn} blocked={lines.some((l) => l.issue)} refreshing={quote.isPlaceholderData} />
      </div>
    </div>
  )
}
function Line({ line: l, quantity }: { line: QuoteLine; quantity: number }) {
  const { t } = useTranslation()
  return (
    <li className="grid grid-cols-[5.5rem_1fr] gap-4 border-b py-5 sm:grid-cols-[7rem_1fr]">
      <Link to={`/article/${l.slug}`} tabIndex={-1} aria-hidden><Photo src={l.image} alt="" sizes="112px" className={cn(l.issue && 'opacity-50')} /></Link>
      <div className="flex min-w-0 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><Link to={`/article/${l.slug}`} className="text-lg font-semibold leading-snug underline-offset-4 hover:underline">{l.name}</Link>{l.size && <p>{t('common.size')} {l.size}</p>}<p className="num text-sm text-muted-foreground">{t('cart.unit', { price: fcfa(l.price) })}</p></div>
          <Button variant="quiet" size="icon" className="-mr-2 -mt-2" aria-label={`${t('common.remove')} ${l.name}`} onClick={() => cart.remove(l)}><Trash2 /></Button>
        </div>
        {l.issue ? <p role="alert" className="mt-2 font-medium text-destructive">{t(l.issue === 'SIZE' ? 'cart.sizeIssue' : 'cart.unavailable')}</p>
          : <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3"><Quantity value={quantity} onChange={(n) => cart.quantity(l, n)} /><span className="num text-lg font-semibold">{fcfa(l.price * quantity)}</span></div>}
      </div>
    </li>
  )
}

function Checkout({ total, readyOn, blocked, refreshing }: { total: number; readyOn: string | null; blocked: boolean; refreshing: boolean }) {
  const { t } = useTranslation()
  const { items, draft } = useCart()
  const shop = useShop()
  const { user } = useAuth()
  const qc = useQueryClient()
  const go = useNavigate()
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const key = useRef(uuid())
  // Un panier, une adresse ou une date modifiés font une autre précommande : nouvelle clé anti-doublon.
  useEffect(() => { key.current = uuid() }, [items, draft])
  const times = shop ? slots(shop, draft.pickupDate) : []
  const closed = !!shop && !!draft.pickupDate && !shop.hours[new Date(`${draft.pickupDate}T00:00:00Z`).getUTCDay()]
  const now = new Date()
  const early = !!readyOn && !!draft.pickupDate && draft.pickupDate < readyOn
  const dateIssue = closed ? t('cart.closedDay') : early ? t('cart.tooEarly', { date: dayDate(readyOn) }) : undefined
  const admin = user?.role === 'ADMIN'
  const online = useOnline()

  const validate = () => {
    const e: Record<string, string> = {}
    if (draft.mode === 'RETRAIT') {
      if (!draft.pickupDate) e.date = t('cart.dateRequired')
      else if (draft.pickupDate < ymd(now)) e.date = t('errors.PICKUP_PAST')
      else if (dateIssue) e.date = dateIssue
      else if (!times.length) e.date = t('cart.noSlot')
      else if (!times.includes(draft.pickupTime)) e.time = t('cart.timeRequired')
    } else if (!draft.address.trim()) e.address = t('cart.addressRequired')
    setErrors(e)
    return !Object.keys(e).length
  }
  const submit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const form = ev.currentTarget
    if (lock.current || blocked) return
    if (!validate()) { setTimeout(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); return }
    // Sans réseau, rien ne part : la cliente le sait tout de suite, et son panier reste intact.
    if (!navigator.onLine) return void toast.error(t('cart.offline'))
    lock.current = true
    setBusy(true)
    // WhatsApp s'ouvre dès l'envoi. Ordinateur : un onglet ouvert pendant le clic (sinon le navigateur le bloque),
    // qui rejoint la conversation une fois la précommande enregistrée. Téléphone : l'application, ouverte plus bas.
    const direct = !!shop?.whatsapp && !shop.whatsappAuto
    const phone = isPhone()
    const tab = direct && !phone ? openWaitingTab(t('cart.opening'), t('cart.openingText', { shop: shop?.name ?? t('cart.theShop') })) : null
    try {
      const order = await api.post<Order>('/account/orders', {
        idempotencyKey: key.current, items, mode: draft.mode, note: draft.note,
        ...(draft.mode === 'RETRAIT' ? { pickupDate: draft.pickupDate, pickupTime: draft.pickupTime } : { address: draft.address }),
      })
      qc.setQueryData(['order', order.number], order)
      void qc.invalidateQueries({ queryKey: ['orders'] })
      const send = direct && !!order.whatsappUrl && !order.whatsappSentAt
      if (tab && !tab.closed && send) tab.location.href = order.whatsappUrl!
      else tab?.close()
      // La page passe d'abord à « Précommande enregistrée » : en revenant de WhatsApp, la cliente la retrouve.
      await go(`/precommande/${order.number}`, { replace: true, state: { opened: send } })
      cart.clear()
      if (send && phone) location.href = appLink(order.whatsappUrl!)
    } catch (e) {
      tab?.close()
      toast.error(errorText(e))
      if (e instanceof ApiError && (e.code === 'CART_CHANGED' || e.code === 'PICKUP_EARLY')) void qc.invalidateQueries({ queryKey: ['quote'] })
    } finally { lock.current = false; setBusy(false) }
  }
  return (
    <form onSubmit={submit} noValidate className="bg-surface p-5 max-sm:-mx-4 sm:p-7 lg:sticky lg:top-28">
      <fieldset>
        <legend className="font-display text-2xl font-semibold leading-tight tracking-tight">{t('cart.how')}</legend>
        <div className="mt-4 grid gap-2">
          {(['RETRAIT', 'LIVRAISON'] as Mode[]).map((m) => (
            <label key={m} className={cn('flex min-h-16 items-center gap-3 rounded-control border bg-background px-4 py-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand', draft.mode === m ? 'border-primary ring-1 ring-primary' : 'border-input')}>
              <input type="radio" name="mode" checked={draft.mode === m} onChange={() => { cart.draft({ mode: m }); setErrors({}) }} className="size-5 accent-(--primary)" />
              <span><span className="block font-semibold">{t(`cart.${m}`)}</span><span className="text-sm text-muted-foreground">{t(`cart.${m}_hint`)}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-6 grid gap-5">
        {shop && <ClosedNote shop={shop} className="mt-0" />}
        {readyOn && <p className="flex gap-3 bg-veil p-4 font-medium"><CalendarClock className="mt-0.5 size-5 shrink-0" aria-hidden />{t('cart.ready', { date: dayDate(readyOn) })}</p>}
        {draft.mode === 'RETRAIT' ? (
          <fieldset>
            <legend className="mb-3 font-semibold">{t('cart.when')}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('cart.date')} error={errors.date ?? dateIssue}><Input type="date" required min={readyOn ?? ymd(now)} max={ymd(new Date(now.getTime() + 89 * 864e5))} value={draft.pickupDate} onChange={(e) => { cart.draft({ pickupDate: e.target.value, pickupTime: '' }); setErrors({}) }} /></Field>
              <Field label={t('cart.time')} error={errors.time}><Select required disabled={!times.length} value={times.includes(draft.pickupTime) ? draft.pickupTime : ''} onChange={(e) => { cart.draft({ pickupTime: e.target.value }); setErrors({}) }}><option value="">{t('cart.pickTime')}</option>{times.map((s) => <option key={s}>{s}</option>)}</Select></Field>
            </div>
          </fieldset>
        ) : (
          <>
            <p className="flex gap-3 bg-veil p-4 font-medium"><Info className="mt-0.5 size-5 shrink-0" aria-hidden />{t('cart.deliveryNote')}</p>
            <Field label={t('cart.address')} hint={t('cart.addressHint')} error={errors.address}><Textarea required maxLength={400} autoComplete="street-address" value={draft.address} onChange={(e) => { cart.draft({ address: e.target.value }); setErrors({}) }} /></Field>
          </>
        )}
        <Field label={t('cart.note')} optional><Textarea maxLength={500} className="min-h-20" value={draft.note} onChange={(e) => cart.draft({ note: e.target.value })} /></Field>
      </div>
      <p className="mt-6 flex items-baseline justify-between border-t pt-5 text-xl font-semibold"><span>{t('common.total')}</span><span className={cn('num text-2xl transition-opacity', refreshing && 'opacity-50')}>{fcfa(total)}</span></p>
      {user && !admin ? (
        <>{!online && <p role="alert" className="mt-5 flex gap-3 font-medium text-destructive"><WifiOff className="mt-0.5 size-5 shrink-0" aria-hidden />{t('cart.offline')}</p>}<Button type="submit" size="lg" className="mt-5 w-full" loading={busy} disabled={blocked || refreshing || !online}>{t('cart.send')}</Button><p className="mt-3 text-sm text-muted-foreground">{t(shop?.whatsapp ? (shop.whatsappAuto ? 'cart.sendHintAuto' : 'cart.sendHint') : 'cart.sendHintNone')}</p></>
      ) : admin ? <p className="mt-5 font-medium">{t('cart.adminNote')}</p> : (
        <div className="mt-5"><h2 className="text-xl">{t('cart.loginTitle')}</h2><p className="mt-1 text-muted-foreground">{t('cart.loginText')}</p>
          <div className="mt-4 grid gap-2"><Button asChild size="lg"><Link to="/inscription?retour=/panier">{t('auth.register')}</Link></Button><Button asChild size="lg" variant="outline"><Link to="/connexion?retour=/panier">{t('auth.login')}</Link></Button></div></div>
      )}
    </form>
  )
}
