import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import type { User } from '@/lib/types'
import { syncPush } from './push'

const SOUND = 'admin-sound'
export const soundOn = () => { try { return localStorage.getItem(SOUND) !== 'off' } catch { return true } }
export const setSound = (on: boolean) => { try { localStorage.setItem(SOUND, on ? 'on' : 'off') } catch { /* stockage bloqué */ } }
let audio: AudioContext | undefined
/** Deux notes courtes, produites par le navigateur : aucun fichier à télécharger. */
export function chime() {
  try {
    audio ??= new AudioContext()
    void audio.resume()
    ;[660, 880].forEach((f, i) => {
      const o = audio!.createOscillator(), g = audio!.createGain(), t = audio!.currentTime + i * 0.16
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
      o.connect(g).connect(audio!.destination); o.start(t); o.stop(t + 0.4)
    })
  } catch { /* son indisponible */ }
}

/** Flux temps réel. EventSource se reconnecte seul ; s'il abandonne, on le rouvre et on rattrape ce qui manque. */
export function useLive(user: User | null) {
  const qc = useQueryClient()
  const go = useNavigate()
  const { t } = useTranslation()
  const id = user?.id, admin = user?.role === 'ADMIN'
  useEffect(() => {
    if (!id) return
    void syncPush().catch(() => {})
    let source: EventSource | undefined, timer: number, opened = false
    const refresh = () => { for (const k of ['orders', 'order', 'notifications', 'admin']) void qc.invalidateQueries({ queryKey: [k] }) }
    const open = () => {
      if (source && source.readyState !== EventSource.CLOSED) return
      source = new EventSource('/api/events')
      source.onopen = () => { if (opened) refresh(); opened = true }
      source.onerror = () => { if (source?.readyState === EventSource.CLOSED) { clearTimeout(timer); timer = window.setTimeout(open, 10_000) } }
      source.addEventListener('order', refresh)
      // Le compte vient de s'ouvrir sur un autre appareil : le serveur a coupé ce flux.
      source.addEventListener('session-ended', () => { close(); dispatchEvent(new Event('session-replaced')) })
      source.addEventListener('notification', (e) => {
        const n = JSON.parse(e.data) as { title: string; message: string; link: string }
        void qc.invalidateQueries({ queryKey: ['notifications'] })
        // Nouvel avis ou nouvelle précommande : les compteurs de l'admin se mettent à jour.
        if (admin) void qc.invalidateQueries({ queryKey: ['admin'] })
        toast(n.title, { description: n.message, duration: admin ? 15_000 : 8000, action: { label: t('common.see'), onClick: () => go(n.link) } })
        // Un son pour la boutique comme pour les clientes ; on peut le couper (cloche barrée).
        if (soundOn()) chime()
      })
    }
    // Un navigateur n'ouvre que 6 connexions par site : une page quittée, ou l'onglet caché d'une cliente, libère la sienne.
    const close = () => { clearTimeout(timer); source?.close() }
    const visibility = () => { if (!admin) (document.hidden ? close : open)() }
    open()
    addEventListener('pagehide', close); addEventListener('pageshow', open); document.addEventListener('visibilitychange', visibility)
    return () => { close(); removeEventListener('pagehide', close); removeEventListener('pageshow', open); document.removeEventListener('visibilitychange', visibility) }
  }, [id, admin, qc, go, t])
}
