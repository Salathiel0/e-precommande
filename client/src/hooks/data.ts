import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { toast } from 'sonner'
import i18n from '@/i18n'
import { api, ApiError, initial } from '@/lib/api'
import { themeVars } from '@/lib/color'
import { useDark } from '@/lib/theme'
import type { Category, Notif, Shop, User } from '@/lib/types'

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, gcTime: 30 * 60_000, refetchOnWindowFocus: false, retry: (n, e) => n < 2 && (!(e instanceof ApiError) || e.status === 0 || e.status >= 500) } },
})
export const useShop = () => useQuery({ queryKey: ['shop'], queryFn: () => api.get<Shop>('/shop'), initialData: () => initial<Shop>('shop') }).data
export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: () => api.get<Category[]>('/categories') })

export function useAuth() {
  const q = useQuery({
    queryKey: ['me'], staleTime: Infinity,
    queryFn: async () => {
      const r = await api.get<{ user: User | null; replaced?: boolean }>('/auth/me')
      if (r.replaced) replacedNotice()
      return r.user
    },
  })
  return { user: q.data ?? null, loading: q.isPending, error: q.error, refetch: q.refetch }
}
/** Toute donnée personnelle est oubliée quand on change de compte. */
export function setSession(user: User | null) {
  queryClient.removeQueries({ predicate: (q) => !['shop', 'categories', 'home', 'products', 'product', 'me'].includes(String(q.queryKey[0])) })
  queryClient.setQueryData(['me'], user)
  if (user && user.locale !== i18n.language) void api.patch('/account/preferences', { locale: i18n.language }).catch(() => {})
}
addEventListener('session-expired', () => { if (queryClient.getQueryData(['me'])) setSession(null) })
/** Un seul appareil connecté à la fois : le message ne s'affiche qu'une fois, même si plusieurs requêtes échouent. */
function replacedNotice() { toast.warning(i18n.t('errors.SESSION_REPLACED'), { id: 'session-replaced', duration: 12_000 }) }
addEventListener('session-replaced', () => {
  if (!queryClient.getQueryData(['me'])) return
  replacedNotice()
  setSession(null)
})
export const useNotifications = (enabled: boolean) =>
  useQuery({ queryKey: ['notifications'], queryFn: () => api.get<{ items: Notif[]; unread: number }>('/account/notifications'), enabled })
export function useMarkRead() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (id?: number) => api.post('/account/notifications/read', { id }), onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }) })
}

export function useShopTheme(override?: { siteColor: string | null; buttonColor: string | null }) {
  const shop = useShop()
  const dark = useDark()
  const { siteColor = null, buttonColor = null } = override ?? shop ?? {}
  useEffect(() => {
    const vars = themeVars(siteColor, buttonColor, dark)
    const style = document.documentElement.style
    for (const [k, v] of Object.entries(vars)) style.setProperty(k, v)
    return () => { for (const k of Object.keys(vars)) style.removeProperty(k) }
  }, [siteColor, buttonColor, dark])
}
export function useTitle(title?: string) {
  const name = useShop()?.name ?? 'Boutique'
  useEffect(() => { document.title = title ? `${title} : ${name}` : name }, [title, name])
}
