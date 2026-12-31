import { useSyncExternalStore } from 'react'

const listen = (f: () => void) => {
  addEventListener('online', f); addEventListener('offline', f)
  return () => { removeEventListener('online', f); removeEventListener('offline', f) }
}
/** false quand l'appareil n'a plus de réseau : précommander ou activer les notifications attend son retour. */
export const useOnline = () => useSyncExternalStore(listen, () => navigator.onLine, () => true)
