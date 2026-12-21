import { useSyncExternalStore } from 'react'

/** Favoris gardés sur l'appareil : aucun compte n'est demandé. Le plus récent en premier. */
const KEY = 'favoris-v1'
const MAX = 60
const load = (): number[] => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => Number.isInteger(x) && x > 0).slice(0, MAX) : [] } catch { return [] }
}
let state = load()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
addEventListener('storage', (e) => { if (e.key === KEY) { state = load(); emit() } })

export function toggleFavorite(id: number) {
  const added = !state.includes(id)
  state = added ? [id, ...state].slice(0, MAX) : state.filter((x) => x !== id)
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* stockage plein ou bloqué */ }
  emit()
  return added
}
export const useFavorites = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)
