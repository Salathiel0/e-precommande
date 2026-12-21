import { useSyncExternalStore } from 'react'
import type { Mode } from './types'

export type CartItem = { productId: number; size: string | null; quantity: number }
export type Draft = { mode: Mode; pickupDate: string; pickupTime: string; address: string; note: string }
type State = { items: CartItem[]; draft: Draft }
const KEY = 'cart-v1'
const EMPTY: State = { items: [], draft: { mode: 'RETRAIT', pickupDate: '', pickupTime: '', address: '', note: '' } }
export const MAX_QTY = 20

const load = (): State => {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return Array.isArray(s?.items) ? { items: s.items, draft: { ...EMPTY.draft, ...s.draft } } : EMPTY } catch { return EMPTY }
}
let state = load()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const set = (s: State) => { state = s; try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* stockage plein ou bloqué */ } emit() }
// Le panier reste le même dans deux onglets ouverts.
addEventListener('storage', (e) => { if (e.key === KEY) { state = load(); emit() } })

const same = (a: { productId: number; size: string | null }, b: { productId: number; size: string | null }) => a.productId === b.productId && a.size === b.size
const clamp = (n: number) => Math.min(MAX_QTY, Math.max(1, n))
export const cart = {
  add(item: CartItem) {
    const found = state.items.some((i) => same(i, item))
    set({ ...state, items: found ? state.items.map((i) => (same(i, item) ? { ...i, quantity: clamp(i.quantity + item.quantity) } : i)) : [...state.items, item] })
  },
  quantity: (item: Pick<CartItem, 'productId' | 'size'>, quantity: number) => set({ ...state, items: state.items.map((i) => (same(i, item) ? { ...i, quantity: clamp(quantity) } : i)) }),
  remove: (item: Pick<CartItem, 'productId' | 'size'>) => set({ ...state, items: state.items.filter((i) => !same(i, item)) }),
  draft: (d: Partial<Draft>) => set({ ...state, draft: { ...state.draft, ...d } }),
  clear: () => set(EMPTY),
}
export const useCart = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)
export const useCartCount = () => useCart().items.reduce((s, i) => s + i.quantity, 0)
