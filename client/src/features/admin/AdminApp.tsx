import { useQuery } from '@tanstack/react-query'
import { Bell, LogOut, Menu, Volume2, VolumeX } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, NavLink, Outlet, Route, Routes } from 'react-router'
import { ErrorState, Loading } from '@/components/bits'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/overlay'
import { useAuth, useMarkRead, useNotifications, useShopTheme, useTitle } from '@/hooks/data'
import { chime, setSound, soundOn } from '@/hooks/live'
import { useLogout } from '@/layouts/AccountLayout'
import { OfflineNote } from '@/layouts/ShopLayout'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { NotifList, PasswordForm } from '@/pages/account/Account'
import { PushCard } from '@/components/PushCard'
import { Head, useT } from './ui'

const Dashboard = lazy(() => import('./Dashboard'))
const orders = () => import('./Orders'), catalog = () => import('./Catalog'), people = () => import('./People')
const Orders = lazy(async () => ({ default: (await orders()).Orders })), OrderPage = lazy(async () => ({ default: (await orders()).OrderPage }))
const Products = lazy(async () => ({ default: (await catalog()).Products })), ProductForm = lazy(async () => ({ default: (await catalog()).ProductForm })), Categories = lazy(async () => ({ default: (await catalog()).Categories }))
const Clients = lazy(async () => ({ default: (await people()).Clients })), ClientPage = lazy(async () => ({ default: (await people()).ClientPage }))
const Testimonials = lazy(async () => ({ default: (await people()).Testimonials })), Messages = lazy(async () => ({ default: (await people()).Messages }))
const ShopPage = lazy(() => import('./Shop'))

/** Garde d'affichage. La vraie protection est sur le serveur, à chaque route /api/admin. */
export default function AdminApp() {
  const { user, loading, error, refetch } = useAuth()
  if (error && !user) return <div className="wrap"><ErrorState error={error} retry={refetch} /></div>
  if (loading) return <Loading className="wrap" />
  if (!user) return <Navigate to={`/connexion?retour=${encodeURIComponent(location.pathname)}`} replace />
  if (user.role !== 'ADMIN') return <Navigate to="/" replace />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="precommandes" element={<Orders />} /><Route path="precommandes/:number" element={<OrderPage />} />
        <Route path="articles" element={<Products />} /><Route path="articles/:id" element={<ProductForm />} />
        <Route path="categories" element={<Categories />} />
        <Route path="clientes" element={<Clients />} /><Route path="clientes/:id" element={<ClientPage />} />
        <Route path="temoignages" element={<Testimonials />} /><Route path="messages" element={<Messages />} />
        <Route path="boutique" element={<ShopPage />} /><Route path="compte" element={<Settings />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  )
}
/** Nouvelles précommandes, en attente de réponse : la pastille se met à jour avec le flux temps réel (clé « admin »). */
const useCount = (what: 'orders' | 'testimonials') => useQuery({ queryKey: ['admin', 'pending', what], queryFn: () => api.get<{ count: number }>(`/admin/${what}/pending`), staleTime: 30_000, refetchInterval: 60_000 }).data?.count ?? 0
/** Précommandes en attente de réponse et avis à relire. */
const usePending = () => { const orders = useCount('orders'), reviews = useCount('testimonials'); return { orders, reviews, any: orders + reviews > 0 } }
const Badge = ({ n, label }: { n: number; label: string }) => n > 0 ? <span className="num grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-sm font-bold text-primary-foreground" aria-label={label}>{n > 99 ? '99+' : n}</span> : null
const LINKS = [['', 'dashboard'], ['/precommandes', 'orders'], ['/articles', 'products'], ['/categories', 'categories'], ['/clientes', 'clients'], ['/temoignages', 'testimonials'], ['/messages', 'messages'], ['/boutique', 'shop'], ['/compte', 'settings']] as const

function Nav({ onPick }: { onPick?: () => void }) {
  const t = useT()
  const logout = useLogout()
  const pending = usePending()
  const item = 'flex min-h-11 items-center rounded-control px-3 font-medium hover:bg-surface'
  return (
    <nav aria-label={t('nav.menu')} className="flex flex-1 flex-col gap-0.5">
      {LINKS.map(([to, k]) => (
        <NavLink key={k} to={`/admin${to}`} end={!to} onClick={onPick} className={({ isActive }) => cn(item, 'justify-between gap-2', isActive && 'bg-veil font-bold hover:bg-veil')}>
          {t(`nav.${k}`)}
          {k === 'orders' && <Badge n={pending.orders} label={t('nav.pending', { count: pending.orders })} />}
          {k === 'testimonials' && <Badge n={pending.reviews} label={t('nav.reviewsPending', { count: pending.reviews })} />}
        </NavLink>
      ))}
      <div className="mt-auto border-t pt-2"><Link to="/" className={item}>{t('nav.site')}</Link><button type="button" onClick={logout} className={cn(item, 'w-full gap-2')}><LogOut className="size-4" aria-hidden />{t('account.logout', { ns: 'common' })}</button></div>
    </nav>
  )
}
function Layout() {
  const t = useT()
  const { t: c } = useTranslation()
  useShopTheme()
  useTitle(c('nav.admin'))
  const [menu, setMenu] = useState(false)
  const [bell, setBell] = useState(false)
  const [sound, set] = useState(soundOn)
  const notifs = useNotifications(true).data
  const pending = usePending()
  const read = useMarkRead()
  const unread = notifs?.unread ?? 0
  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-[15rem_1fr]">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-background focus:p-3">{c('common.skip')}</a>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r bg-background p-4 lg:flex"><Link to="/admin" className="px-3 pt-2"><Logo /></Link><Nav /></aside>
      <div className="min-w-0">
        <OfflineNote />
        <header className="sticky top-0 z-30 flex h-16 items-center gap-1 border-b bg-background px-3 lg:px-8">
          <Button variant="quiet" size="icon" className="relative lg:hidden" aria-label={[t('nav.menu'), pending.orders && t('nav.pending', { count: pending.orders }), pending.reviews && t('nav.reviewsPending', { count: pending.reviews })].filter(Boolean).join(', ')} onClick={() => setMenu(true)}><Menu />{pending.any && <span aria-hidden className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-primary" />}</Button>
          <Link to="/admin" className="flex min-h-11 min-w-0 items-center lg:hidden"><Logo className="text-lg" /></Link>
          <div className="ml-auto flex items-center">
            <Button variant="quiet" size="icon" aria-pressed={sound} aria-label={t('bar.sound')} title={t(sound ? 'bar.soundOn' : 'bar.soundOff')} onClick={() => { setSound(!sound); set(!sound); if (!sound) chime() }}>{sound ? <Volume2 /> : <VolumeX />}</Button>
            <Button variant="quiet" size="icon" className="relative" aria-label={unread ? c('nav.unread', { count: unread }) : c('nav.notifications')} onClick={() => setBell(true)}><Bell />{unread > 0 && <span key={unread} aria-hidden className="num absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">{unread > 99 ? 99 : unread}</span>}</Button>
          </div>
        </header>
        <main id="contenu" tabIndex={-1} className="mx-auto max-w-7xl p-4 pb-16 outline-none sm:p-6 lg:p-8"><Suspense fallback={<Loading />}><Outlet /></Suspense></main>
      </div>
      <Dialog open={menu} onOpenChange={setMenu} title={t('nav.menu')}><Nav onPick={() => setMenu(false)} /></Dialog>
      <Dialog open={bell} onOpenChange={setBell} title={c('nav.notifications')}>
        {unread > 0 && <Button variant="link" size="bare" onClick={() => read.mutate(undefined)}>{c('account.readAll')}</Button>}
        {notifs?.items.length ? <div onClick={(e) => (e.target as HTMLElement).closest('a') && setBell(false)}><NotifList items={notifs.items.slice(0, 20)} onOpen={(id) => read.mutate(id)} /></div> : <p className="text-muted-foreground">{c('account.noNotifs')}</p>}
      </Dialog>
    </div>
  )
}
function Settings() {
  const t = useT()
  return <><Head title={t('nav.settings')} /><div className="grid gap-6"><PushCard /><div className="max-w-xl border bg-background p-5"><PasswordForm /></div></div></>
}
