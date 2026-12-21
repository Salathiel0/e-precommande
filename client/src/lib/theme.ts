import { useSyncExternalStore } from 'react'

export type Theme = 'auto' | 'light' | 'dark'
const listeners = new Set<() => void>()
const media = matchMedia('(prefers-color-scheme: dark)')
media.addEventListener('change', () => listeners.forEach((l) => l()))
const read = (): Theme => { const t = document.documentElement.dataset.theme; return t === 'light' || t === 'dark' ? t : 'auto' }

export function setTheme(t: Theme) {
  try { if (t === 'auto') localStorage.removeItem('theme'); else localStorage.setItem('theme', t) } catch { /* stockage bloqué */ }
  if (t === 'auto') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = t
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l) }
export const useTheme = () => useSyncExternalStore(subscribe, read)
export const useDark = () => { const t = useTheme(); const sys = useSyncExternalStore(subscribe, () => media.matches); return t === 'auto' ? sys : t === 'dark' }
