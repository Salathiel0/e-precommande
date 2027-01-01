import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Empty, ErrorState, Loading, Photo, StatusBadge } from '@/components/bits'
import { Code, OrderItems, Tracking } from '@/components/OrderBits'
import { InstallCard } from '@/components/InstallCard'
import { PushCard } from '@/components/PushCard'
import { Button } from '@/components/ui/button'
import { Field, Input, PasswordInput, Textarea, Toggle } from '@/components/ui/field'
import { Confirm } from '@/components/ui/overlay'
import { useAuth, useMarkRead, useNotifications, useTitle } from '@/hooks/data'
import { syncPush } from '@/hooks/push'
import { api, ApiError, errorText } from '@/lib/api'
import { cart } from '@/lib/cart'
import { dateTime, dayDate, fcfa, fullDateTime, longDate, phone } from '@/lib/format'
import type { Order, Quote, ReviewState, User } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Strength } from '../Auth'

export function Orders() {
  const { t } = useTranslation()
  useTitle(t('account.orders'))
  const { data, error, refetch } = useQuery({ queryKey: ['orders'], queryFn: () => api.get<Order[]>('/account/orders') })
  if (error && !data) return <ErrorState error={error} retry={refetch} />
  if (!data) return <Loading className="py-0" />
  if (!data.length) return <Empty compact title={t('account.noOrders')} text={t('account.noOrdersText')}><Button asChild><Link to="/catalogue">{t('home.browse')}</Link></Button></Empty>
  return (
    <><h1 className="sr-only">{t('account.orders')}</h1>
      <ul className="border-t">
        {data.map((o) => (
          <li key={o.id}>
            <Link to={`/compte/precommandes/${o.number}`} className="flex items-center gap-4 border-b py-4 hover:bg-surface sm:gap-6">
              <span className="flex w-20 shrink-0 -space-x-10 sm:w-28">{o.items.slice(0, 2).map((i) => <Photo key={i.id} src={i.image} alt="" sizes="80px" className="w-16 border-2 border-background" />)}</span>
              <span className="grid min-w-0 flex-1 gap-0.5 sm:grid-cols-[1fr_auto_8rem] sm:items-center sm:gap-6">
                <span><span className="num block font-semibold">{o.number}</span><span className="text-sm text-muted-foreground">{longDate(o.createdAt)}</span></span>
                <StatusBadge status={o.status} mode={o.mode} /><span className="num sm:text-right">{fcfa(o.total)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul></>
  )
}

export function OrderDetail() {
  const { number } = useParams()
  const { t } = useTranslation()
  useTitle(number)
  const qc = useQueryClient()
  const go = useNavigate()
  const [ask, setAsk] = useState(false)
  const { data: o, error, refetch } = useQuery({ queryKey: ['order', number], queryFn: () => api.get<Order>(`/account/orders/${number}`) })
  if (error && !o) return <ErrorState error={error} retry={refetch} />
  if (!o) return <Loading className="py-0" />
  // Les mêmes articles repartent dans le panier ; le serveur dit lesquels sont encore proposés.
  const again = async () => {
    const items = o.items.filter((i) => i.productId).map((i) => ({ productId: i.productId!, size: i.size, quantity: i.quantity }))
    try {
      const { lines } = items.length ? await api.post<Quote>('/cart/quote', { items }) : { lines: [] }
      const ok = lines.filter((l) => !l.issue)
      ok.forEach((l) => cart.add({ productId: l.productId, size: l.size, quantity: l.quantity }))
      if (!ok.length) return void toast.error(t('account.againNone'))
      const gone = o.items.length - ok.length
      toast.success(t(gone ? 'account.againSome' : 'account.againAll', { count: gone }))
      void go('/panier')
    } catch (e) { toast.error(errorText(e)) }
  }
  const cancel = async () => {
    try { qc.setQueryData(['order', number], await api.post<Order>(`/account/orders/${number}/cancel`)); toast.success(t('account.cancelled')) }
    catch (e) { toast.error(errorText(e)); void refetch() }
    setAsk(false)
    void qc.invalidateQueries({ queryKey: ['orders'] })
  }
  return (
    <div className="grid gap-x-20 gap-y-12 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <h1 className="num text-3xl sm:text-4xl">{t('account.orderTitle', { number: o.number })}</h1>
        <p className="mt-2 text-muted-foreground">{t('account.placed', { date: dateTime(o.createdAt) })}</p>
        <h2 className="mb-3 mt-8 text-xl">{t('account.items')}</h2>
        <OrderItems order={o} />
        {o.note && <><h2 className="mt-8 text-xl">{t('account.note')}</h2><p className="mt-1 whitespace-pre-line">{o.note}</p></>}
      </div>
      <div className="grid content-start gap-8">
        <div className="bg-surface p-5 sm:p-7">
          <h2 className="mb-5 text-2xl">{t('account.tracking')}</h2>
          <Tracking order={o} />
          <div className="mt-7 border-t pt-5"><p className="font-semibold">{t(o.mode === 'RETRAIT' ? 'account.pickup' : 'account.delivery')}</p><p className="mt-1 first-letter:uppercase">{o.pickupAt ? fullDateTime(o.pickupAt) : o.address}</p>{o.readyOn && (o.status === 'EN_ATTENTE' || o.status === 'CONFIRMEE') && <p className="mt-3 font-medium">{t('account.ready', { date: dayDate(o.readyOn) })}</p>}</div>
        </div>
        {o.code && o.status !== 'TERMINEE' && o.status !== 'ANNULEE' && <Code code={o.code} mode={o.mode} className="mt-0" />}
        {o.status === 'TERMINEE' && <Review inline />}
        <div className="flex flex-wrap gap-3">
          {o.whatsappUrl && !(o.whatsappSentAt && o.status === 'EN_ATTENTE') && o.status !== 'TERMINEE' && o.status !== 'ANNULEE' && <Button asChild><a href={o.whatsappUrl} target="_blank" rel="noreferrer">{t(o.status === 'EN_ATTENTE' ? 'confirm.send' : 'home.whatsapp')}</a></Button>}
          {o.receiptUrl && <Button asChild variant="outline"><a href={o.receiptUrl} target="_blank" rel="noreferrer">{t('confirm.receipt')}</a></Button>}
          {(o.status === 'TERMINEE' || o.status === 'ANNULEE') && <Button variant="outline" onClick={again}>{t('account.again')}</Button>}
          {o.status === 'EN_ATTENTE' && <Button variant="danger" onClick={() => setAsk(true)}>{t('account.cancel')}</Button>}
        </div>
        {(o.status === 'CONFIRMEE' || o.status === 'PRETE') && <p className="text-muted-foreground">{t('account.cannotCancel')}</p>}
      </div>
      <Confirm open={ask} onOpenChange={setAsk} title={t('account.cancelTitle')} description={t('account.cancelText')} action={t('account.cancel')} onConfirm={cancel} />
    </div>
  )
}
const useReview = () => useQuery({ queryKey: ['review'], queryFn: () => api.get<ReviewState>('/account/testimonial'), staleTime: 0 })
/** Onglet « Mon avis » : le formulaire quand il est permis, sinon la raison, puis les avis déjà envoyés. */
export function Reviews() {
  const { t } = useTranslation()
  useTitle(t('account.reviews'))
  const { user } = useAuth()
  const { data, error, refetch } = useReview()
  if (error && !data) return <ErrorState error={error} retry={refetch} />
  if (!data) return <Loading className="py-0" />
  return (
    <div className="grid gap-x-20 gap-y-12 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <h1 className="text-3xl">{t('account.reviews')}</h1>
        {user?.role === 'ADMIN' ? <p className="mt-3 max-w-prose">{t('account.reviewAdmin')}</p> : data.allowed ? <Review /> : <p className="mt-3 max-w-prose">{t('account.reviewPending')}</p>}
      </div>
      {data.mine.length > 0 && (
        <section>
          <h2 className="text-2xl">{t('account.myReviews')}</h2>
          <ul className="mt-4 border-t">
            {data.mine.map((x) => (
              <li key={x.id} className="border-b py-4">
                <p className="flex flex-wrap items-center gap-x-3"><span role="img" aria-label={t('account.stars', { count: x.rating })} className="flex text-brand">{[1, 2, 3, 4, 5].map((n) => <Star key={n} className="size-4" fill={n <= x.rating ? 'currentColor' : 'none'} aria-hidden />)}</span><span className="text-sm text-muted-foreground">{t(`account.reviewStatus.${x.status}`)}, {longDate(x.createdAt)}</span></p>
                <p className="mt-2 whitespace-pre-line">{x.text}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
function Review({ inline }: { inline?: boolean }) {
  const { t } = useTranslation()
  const { data, refetch } = useReview()
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const save = useMutation({ mutationFn: () => api.post('/account/testimonial', { rating, text }), onSuccess: () => { toast.success(t('account.reviewSent')); void refetch() }, onError: (e) => setError(errorText(e)) })
  if (!data?.allowed) return null
  return (
    <form className={inline ? 'border-t pt-6' : 'mt-3'} onSubmit={(e) => { e.preventDefault(); if (!rating || !text.trim()) return setError(t('account.reviewRequired')); save.mutate() }}>
      {inline ? <h2 className="text-2xl">{t('account.review')}</h2> : <p className="text-lg font-semibold">{t('account.review')}</p>}<p className="mt-2 text-muted-foreground">{t('account.reviewText')}</p>
      <fieldset className="mt-4"><legend className="font-semibold">{t('account.rating')}</legend><StarInput value={rating} onChange={(n) => { setRating(n); setError('') }} /></fieldset>
      <Field className="mt-3" label={t('account.reviewLabel')} error={error}><Textarea maxLength={600} value={text} onChange={(e) => { setText(e.target.value); setError('') }} /></Field>
      <Button type="submit" className="mt-4" loading={save.isPending}>{t('account.sendReview')}</Button>
    </form>
  )
}
function StarInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { t } = useTranslation()
  return (
    <div className="-ml-2.5 flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className="grid size-11 place-items-center text-brand has-focus-visible:outline-2 has-focus-visible:outline-brand">
          <input type="radio" name="note" className="sr-only" checked={value === n} onChange={() => onChange(n)} aria-label={t('account.stars', { count: n })} /><Star className="size-7" fill={n <= value ? 'currentColor' : 'none'} aria-hidden />
        </label>
      ))}
    </div>
  )
}

export function Notifications() {
  const { t } = useTranslation()
  useTitle(t('account.notifications'))
  const { user } = useAuth()
  const { data, error, refetch } = useNotifications(true)
  const read = useMarkRead()
  if (error && !data) return <ErrorState error={error} retry={refetch} />
  if (!data) return <Loading className="py-0" />
  return (
    <div className="grid gap-x-20 gap-y-12 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-3"><h1 className="text-3xl">{t('account.notifications')}</h1>{data.unread > 0 && <Button variant="link" size="bare" onClick={() => read.mutate(undefined)}>{t('account.readAll')}</Button>}</div>
        {!data.items.length ? <Empty compact title={t('account.noNotifs')} text={t('account.noNotifsText')} /> : <NotifList items={data.items} onOpen={(id) => read.mutate(id)} />}
      </div>
      <div className="grid content-start gap-10">
        <PushCard />
        <InstallCard />
        {user && <Preferences user={user} />}
      </div>
    </div>
  )
}
export function NotifList({ items, onOpen }: { items: { id: number; title: string; message: string; link: string | null; image?: string | null; read: boolean; createdAt: string }[]; onOpen: (id: number) => void }) {
  return (
    <ul className="mt-4 border-t">
      {items.map((n) => (
        <li key={n.id} className="border-b">
          <Link to={n.link ?? '#'} onClick={() => !n.read && onOpen(n.id)} className="grid grid-cols-[0.75rem_1fr] gap-3 py-4 hover:bg-surface">
            <span aria-hidden className={cn('mt-2 size-2.5 rounded-full', !n.read && 'bg-brand')} />
            <span><span className={cn('block', n.read ? 'font-medium' : 'font-bold')}>{n.title}</span><span className="block">{n.message}</span>{n.image && <Photo src={n.image} alt="" sizes="(min-width: 1024px) 24rem, 80vw" ratio="aspect-[1.91/1]" className="my-2 max-w-sm object-center" />}<span className="num text-sm text-muted-foreground">{dateTime(n.createdAt)}</span></span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
function Preferences({ user }: { user: User }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const save = useMutation({ mutationFn: (d: Partial<User>) => api.patch<{ user: User }>('/account/preferences', d), onSuccess: (r) => qc.setQueryData(['me'], r.user), onError: (e) => toast.error(errorText(e)) })
  return (
    <section><h2 className="mb-3 text-2xl">{t('account.choose')}</h2>
      <div className="divide-y border-y">
        <Toggle label={t('account.prefStatus')} hint={t('account.prefStatusHint')} checked={user.prefStatus} onCheckedChange={(v) => save.mutate({ prefStatus: v })} />
        <Toggle label={t('account.prefNew')} checked={user.prefNew} onCheckedChange={(v) => save.mutate({ prefNew: v })} />
        <Toggle label={t('account.prefPromo')} hint={t('account.prefPromoHint')} checked={user.prefPromo} onCheckedChange={(v) => save.mutate({ prefPromo: v })} />
      </div>
    </section>
  )
}

export function Profile() {
  const { t } = useTranslation()
  useTitle(t('account.profile'))
  const { user } = useAuth()
  const qc = useQueryClient()
  const save = useMutation({ mutationFn: (d: object) => api.patch<{ user: User }>('/account/profile', d), onSuccess: (r) => { qc.setQueryData(['me'], r.user); toast.success(t('common.saved')) }, onError: (e) => toast.error(errorText(e)) })
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(Object.fromEntries(new FormData(e.currentTarget))) }
  return (
    <div className="grid gap-x-20 gap-y-14 lg:grid-cols-2"><h1 className="sr-only">{t('account.profile')}</h1>
      <form onSubmit={submit} className="grid content-start gap-5">
        <h2 className="text-3xl">{t('account.identity')}</h2>
        <Field label={t('auth.firstName')}><Input name="firstName" required maxLength={60} autoComplete="given-name" defaultValue={user!.firstName} /></Field>
        <Field label={t('auth.lastName')}><Input name="lastName" required maxLength={60} autoComplete="family-name" defaultValue={user!.lastName} /></Field>
        <Field label={t('auth.residence')}><Input name="residence" required maxLength={120} defaultValue={user!.residence} /></Field>
        <Button type="submit" className="justify-self-start" loading={save.isPending}>{t('common.save')}</Button>
      </form>
      <div className="grid content-start gap-14">
        <PhoneForm user={user!} />
        <PasswordForm />
      </div>
    </div>
  )
}
/** Le numéro sert à se connecter : on le change en redonnant son mot de passe. */
function PhoneForm({ user }: { user: User }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [whatsapp, setWhatsapp] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ whatsapp?: string; password?: string }>({})
  const save = useMutation({
    mutationFn: () => api.patch<{ user: User }>('/account/phone', { whatsapp, password }),
    onSuccess: (r) => { qc.setQueryData(['me'], r.user); setWhatsapp(''); setPassword(''); toast.success(t('account.phoneChanged')) },
    onError: (e) => { const m = errorText(e); setErrors(e instanceof ApiError && e.code === 'WRONG_PASSWORD' ? { password: m } : { whatsapp: m }) },
  })
  return (
    <form noValidate className="grid content-start gap-5" onSubmit={(e) => { e.preventDefault(); const x = { ...(!whatsapp.trim() && { whatsapp: t('form.required') }), ...(!password && { password: t('form.required') }) }; setErrors(x); if (!Object.keys(x).length) save.mutate() }}>
      <h2 className="text-3xl">{t('account.phoneTitle')}</h2>
      <p className="-mt-2 text-muted-foreground">{t('account.phoneCurrent', { phone: phone(user.whatsapp) })}</p>
      <Field label={t('account.newPhone')} hint={t('account.newPhoneHint')} error={errors.whatsapp}><Input type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={whatsapp} onChange={(e) => { setWhatsapp(e.target.value); setErrors({}) }} /></Field>
      <Field label={t('account.currentPassword')} error={errors.password}><PasswordInput autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setErrors({}) }} /></Field>
      <Button type="submit" className="justify-self-start" loading={save.isPending}>{t('account.changePhone')}</Button>
    </form>
  )
}
export function PasswordForm() {
  const { t } = useTranslation()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [errors, setErrors] = useState<{ current?: string; next?: string }>({})
  const save = useMutation({ mutationFn: () => api.post('/auth/password', { current, password: next }), onSuccess: () => { setCurrent(''); setNext(''); toast.success(t('account.passwordChanged')); void syncPush() }, onError: (e) => setErrors({ current: errorText(e) }) })
  return (
    <form noValidate className="grid content-start gap-5" onSubmit={(e) => { e.preventDefault(); const x = { ...(!current && { current: t('form.required') }), ...(next.length < 8 && { next: t('form.password') }) }; setErrors(x); if (!Object.keys(x).length) save.mutate() }}>
      <h2 className="text-3xl">{t('account.password')}</h2>
      <Field label={t('account.currentPassword')} error={errors.current}><PasswordInput autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
      <Field label={t('account.newPassword')} hint={<Strength value={next} />} error={errors.next}><PasswordInput autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
      <Button type="submit" className="justify-self-start" loading={save.isPending}>{t('account.changePassword')}</Button>
    </form>
  )
}
