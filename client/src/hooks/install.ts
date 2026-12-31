import { useSyncExternalStore } from 'react'

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let deferred: PromptEvent | null = null
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

// Chrome et Edge proposent l'installation une seule fois, tôt : on garde la proposition pour le bouton.
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as PromptEvent; emit() })
addEventListener('appinstalled', () => { deferred = null; emit() })

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

type State = 'installed' | 'ready' | 'ios' | 'none'
const read = (): State => (isInstalled() ? 'installed' : deferred ? 'ready' : isIos() ? 'ios' : 'none')
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

/** « ready » : le navigateur peut installer l'application d'un clic. « ios » : il faut passer par Partager. */
export function useInstall() {
  const state = useSyncExternalStore(subscribe, read, () => 'none' as State)
  const install = async () => {
    if (!deferred) return false
    await deferred.prompt()
    const { outcome } = await deferred.userChoice
    deferred = null
    emit()
    return outcome === 'accepted'
  }
  return { state, install }
}
