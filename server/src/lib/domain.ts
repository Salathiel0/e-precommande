export const ORDER_STATUSES = ['EN_ATTENTE', 'CONFIRMEE', 'PRETE', 'TERMINEE', 'ANNULEE'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]
export const MODES = ['RETRAIT', 'LIVRAISON'] as const
export type Mode = (typeof MODES)[number]
export const LOCALES = ['fr', 'en', 'es', 'zh'] as const
export type Locale = (typeof LOCALES)[number]

/** Transitions que l'admin peut déclencher. */
export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  EN_ATTENTE: ['CONFIRMEE', 'ANNULEE'],
  CONFIRMEE: ['PRETE', 'ANNULEE'],
  PRETE: ['TERMINEE', 'ANNULEE'],
  TERMINEE: [],
  ANNULEE: [],
}
export const MAX_IMAGES = 3
export const MAX_FEATURED = 5
/** Le retrait se choisit dans les 90 jours : le délai doit laisser de la place. */
export const MAX_PREP_DAYS = 60
export const TIMEZONE = 'Africa/Abidjan'

/** 0 = dimanche, comme Date.getUTCDay(). null = fermé. */
export type Hours = Record<string, { open: string; close: string } | null>

const day = { open: '09:00', close: '19:00' }
/** Horaires provisoires, signalés « à confirmer » tant que l'admin ne les a pas enregistrés. */
export const DEFAULT_HOURS: Hours = { 0: null, 1: day, 2: day, 3: day, 4: day, 5: day, 6: day }
