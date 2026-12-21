import { useTranslation } from 'react-i18next'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { ErrorState, Loading } from '@/components/bits'
import { Button } from '@/components/ui/button'
import { setSession, useAuth } from '@/hooks/data'
import { disablePush } from '@/hooks/push'
import { api, errorText } from '@/lib/api'
import { cn } from '@/lib/utils'

export function useLogout() {
  const go = useNavigate()
  return async () => {
    try {
      // L'appareil ne doit plus recevoir les notifications de ce compte.
      await disablePush().catch(() => {})
      await api.post('/auth/logout')
      await go('/')
      setSession(null)
    } catch (e) { toast.error(errorText(e)) }
  }
}
/** Réservé aux personnes connectées ; la page demandée est retrouvée après la connexion. */
export function RequireUser() {
  const { user, loading, error, refetch } = useAuth()
  const { pathname } = useLocation()
  if (error && !user) return <div className="wrap"><ErrorState error={error} retry={refetch} /></div>
  if (loading) return <Loading className="wrap" />
  if (!user) return <Navigate to={`/connexion?retour=${encodeURIComponent(pathname)}`} replace />
  return <Outlet />
}
export function AccountLayout() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const logout = useLogout()
  const tabs = [['/compte', 'orders'], ['/compte/avis', 'reviews'], ['/compte/notifications', 'notifications'], ['/compte/profil', 'profile']] as const
  return (
    <div className="wrap pb-20 pt-8 lg:pb-32 lg:pt-14">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">{t('account.title', { name: user!.firstName })}</p><Button variant="quiet" onClick={logout}>{t('account.logout')}</Button></div>
      <nav aria-label={t('nav.account')} className="no-bar -mx-4 mt-6 flex overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">
        {tabs.map(([to, k]) => <NavLink key={to} to={to} end={k !== 'orders'} className={({ isActive }) => cn('mr-6 inline-flex min-h-12 shrink-0 items-center border-b-2 border-transparent font-semibold text-muted-foreground', (k === 'orders' ? !/avis|notifications|profil/.test(location.pathname) : isActive) && 'border-brand text-foreground')}>{t(`account.${k}`)}</NavLink>)}
      </nav>
      <div className="mt-10"><Outlet /></div>
    </div>
  )
}
