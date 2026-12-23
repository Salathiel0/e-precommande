import { Bell, Heart, House, Search, Shirt, ShoppingBag, Store, UserRound, WifiOff } from 'lucide-react'
import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet } from 'react-router'
import { Loading, Missing } from '@/components/bits'
import { Logo } from '@/components/Logo'
import { SocialIcon } from '@/components/SocialIcon'
import { Select } from '@/components/ui/field'
import { useAuth, useNotifications, useShop, useShopTheme } from '@/hooks/data'
import { LANGUAGES, setLanguage } from '@/i18n'
import { api } from '@/lib/api'
import { useCartCount } from '@/lib/cart'
import { phone, wa } from '@/lib/format'
import { setTheme, useTheme, type Theme } from '@/lib/theme'
import { mapOpen, shopPlace } from '@/lib/maps'
import { cn } from '@/lib/utils'

const Count = ({ n }: { n: number }) => n > 0 && (
  <span key={n} aria-hidden className="num absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">{n > 99 ? '99' : n}</span>
)
const IconLink = ({ to, label, children, className, ...rest }: { to: string; label: string; children: ReactNode; className?: string }) => (
  <NavLink to={to} aria-label={label} title={label} {...rest} className={({ isActive }) => cn('relative grid size-11 place-items-center rounded-control hover:bg-surface [&_svg]:size-6', isActive && 'text-brand', className)}>{children}</NavLink>
)

function Header() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const count = useCartCount()
  const unread = useNotifications(!!user).data?.unread ?? 0
  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="wrap flex h-16 items-center gap-2 lg:h-20">
        <Link to="/" className="-ml-1 flex min-h-11 min-w-0 items-center p-1"><Logo /></Link>
        <nav aria-label={t('nav.main')} className="ml-8 hidden md:block">
          <NavLink to="/catalogue" className={({ isActive }) => cn('inline-flex min-h-11 items-center px-3 font-semibold underline-offset-8 hover:underline', isActive && 'text-brand underline decoration-2')}>{t('nav.catalog')}</NavLink>
        </nav>
        <div className="ml-auto flex items-center">
          <IconLink to="/catalogue?recherche" label={t('catalog.search')}><Search /></IconLink>
          <IconLink to="/favoris" label={t('nav.favorites')}><Heart /></IconLink>
          {user?.role === 'ADMIN' && <IconLink to="/admin" label={t('nav.admin')}><Store /></IconLink>}
          {user && user.role !== 'ADMIN' && <IconLink to="/compte/notifications" label={unread ? t('nav.unread', { count: unread }) : t('nav.notifications')}><Bell /><Count n={unread} /></IconLink>}
          {user?.role !== 'ADMIN' && <IconLink to={user ? '/compte' : '/connexion'} label={t(user ? 'nav.account' : 'nav.login')} className="hidden md:grid"><UserRound /></IconLink>}
          <IconLink to="/panier" label={count ? t('nav.cartCount', { count }) : t('nav.cart')} className="hidden md:grid" data-cart-target><ShoppingBag /><Count n={count} /></IconLink>
        </div>
      </div>
    </header>
  )
}
/** Barre du bas sur téléphone : les quatre endroits utiles restent sous le pouce. */
function TabBar() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const count = useCartCount()
  const tabs: [string, string, typeof House][] = [
    ['/', t('nav.home'), House], ['/catalogue', t('nav.catalog'), Shirt], ['/panier', t('nav.cart'), ShoppingBag],
    user?.role === 'ADMIN' ? ['/admin', t('footer.shop'), Store] : [user ? '/compte' : '/connexion', t('nav.account'), UserRound],
  ]
  return (
    <nav aria-label={t('nav.main')} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
      {tabs.map(([to, label, Icon]) => (
        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cn('flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold text-muted-foreground', isActive && 'text-brand')} {...(to === '/panier' && { 'data-cart-target': true, 'aria-label': count ? t('nav.cartCount', { count }) : label })}>
          <span className="relative"><Icon className="size-6" aria-hidden />{to === '/panier' && count > 0 && <span className="num absolute -right-3 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-primary-foreground">{count > 99 ? 99 : count}</span>}</span>
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
function Footer() {
  const { t, i18n } = useTranslation()
  const shop = useShop()
  const { user } = useAuth()
  const theme = useTheme()
  const a = 'inline-flex min-h-11 items-center underline-offset-4 hover:underline'
  const place = shop ? shopPlace(shop) : null
  return (
    <footer className="bg-surface pb-24 pt-14 md:pb-10 lg:pt-20">
      <div className="wrap grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div><Logo className="text-2xl" />{shop?.slogan && <p className="mt-3 max-w-xs text-muted-foreground">{shop.slogan}</p>}</div>
        <div>
          <h2 className="text-lg">{t('footer.visit')}</h2>
          <p className="mt-3 max-w-xs">{shop?.address ?? <Missing>{t('shop.address')}</Missing>}</p>
          {place && <a href={mapOpen(shop!, place)} target="_blank" rel="noreferrer" className={a}>{t('home.openMap')}</a>}
        </div>
        <div className="flex flex-col items-start">
          <h2 className="mb-3 text-lg">{t('footer.help')}</h2>
          {shop?.whatsapp ? <a href={wa(shop.whatsapp)} target="_blank" rel="noreferrer" className={cn(a, 'num')}>WhatsApp {phone(shop.whatsapp)}</a> : <Missing>{t('shop.phone')}</Missing>}
          {shop?.socials.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className={cn(a, 'gap-2.5')}><SocialIcon url={s.url} />{s.label}</a>)}
          <Link to="/mentions-legales" className={a}>{t('footer.legal')}</Link>
          <Link to="/confidentialite" className={a}>{t('footer.privacy')}</Link>
        </div>
        <div className="grid max-w-56 content-start gap-4">
          <label className="grid gap-1.5 font-semibold">{t('footer.language')}
            <Select value={i18n.language} onChange={(e) => { setLanguage(e.target.value); if (user) void api.patch('/account/preferences', { locale: e.target.value }).catch(() => {}) }}>
              {Object.entries(LANGUAGES).map(([k, v]) => <option key={k} value={k} lang={k}>{v}</option>)}
            </Select>
          </label>
          <label className="grid gap-1.5 font-semibold">{t('footer.theme')}
            <Select value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>{(['auto', 'light', 'dark'] as const).map((k) => <option key={k} value={k}>{t(`footer.${k}`)}</option>)}</Select>
          </label>
        </div>
      </div>
    </footer>
  )
}
export function OfflineNote() {
  const { t } = useTranslation()
  const [off, setOff] = useState(!navigator.onLine)
  useEffect(() => {
    const f = () => setOff(!navigator.onLine)
    addEventListener('online', f); addEventListener('offline', f)
    return () => { removeEventListener('online', f); removeEventListener('offline', f) }
  }, [])
  return off ? <p role="status" className="flex items-center justify-center gap-2 bg-veil px-4 py-2 text-center text-sm font-medium"><WifiOff className="size-4 shrink-0" aria-hidden />{t('offline')}</p> : null
}
export function ShopLayout() {
  const { t } = useTranslation()
  useShopTheme()
  return (
    <>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-background focus:px-4 focus:py-3">{t('common.skip')}</a>
      <OfflineNote />
      <Header />
      <main id="contenu" tabIndex={-1} className="min-h-dvh outline-none"><Suspense fallback={<Loading className="wrap" />}><Outlet /></Suspense></main>
      <Footer />
      <TabBar />
    </>
  )
}
