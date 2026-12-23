import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'

type State = 'loading' | 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on'
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

export async function disablePush() {
  if (!supported()) return
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
  if (!sub) return
  await api.del('/account/push', { endpoint: sub.endpoint }).catch(() => {})
  await sub.unsubscribe()
}
/** Le serveur retire les abonnements des autres appareils à chaque connexion : celui-ci se réenregistre. */
export async function syncPush() {
  if (!supported() || Notification.permission !== 'granted') return
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
  if (sub) await api.post('/account/push', sub.toJSON()).catch(() => {})
}
export function usePush() {
  const [state, setState] = useState<State>('loading')
  const check = useCallback(async () => {
    if (isIos() && !installed()) return setState('ios-install')
    if (!supported()) return setState('unsupported')
    if (Notification.permission === 'denied') return setState('denied')
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
    setState(sub && Notification.permission === 'granted' ? 'on' : 'off')
  }, [])
  useEffect(() => { void check() }, [check])
  /** Appelé depuis un clic : le navigateur n'affiche sa demande qu'à cette condition. */
  const enable = async () => {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') { await check(); return false }
    const { key } = await api.get<{ key: string | null }>('/push/key')
    if (!key) throw new Error('VAPID')
    // En développement, ou si la cliente clique avant la fin de l'enregistrement, le service worker n'existe pas encore :
    // on l'enregistre ici, sinon « ready » n'aboutirait jamais.
    if (!(await navigator.serviceWorker.getRegistration())) await navigator.serviceWorker.register('/sw.js')
    const reg = await navigator.serviceWorker.ready
    const subscribe = () => reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) })
    // Un ancien abonnement, fait avec une autre clé, bloque le nouveau : on le remplace.
    const sub = await subscribe().catch(async (e) => { const old = await reg.pushManager.getSubscription(); if (!old) throw e; await old.unsubscribe(); return subscribe() })
    await api.post('/account/push', sub.toJSON())
    await check()
    return true
  }
  const disable = async () => { await disablePush(); await check() }
  return { state, enable, disable }
}
