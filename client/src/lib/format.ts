import i18n from '@/i18n'

const NB = '\u00a0'
/** 15 000 FCFA dans toutes les langues : le montant n'est pas traduit. */
export const fcfa = (n: number) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NB)}${NB}FCFA`
const TAGS: Record<string, string> = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', zh: 'zh-CN' }
export const localeTag = () => TAGS[i18n.language] ?? 'fr-FR'
const date = (o: Intl.DateTimeFormatOptions) => (d: string | Date) => new Intl.DateTimeFormat(localeTag(), { timeZone: 'Africa/Abidjan', ...o }).format(new Date(d))
export const longDate = date({ day: 'numeric', month: 'long', year: 'numeric' })
export const shortDate = date({ day: 'numeric', month: 'short' })
export const dateTime = date({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const fullDateTime = date({ weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
/** Jour entier : une date de disponibilité n'a pas d'heure. */
export const dayDate = date({ weekday: 'long', day: 'numeric', month: 'long' })
export const monthLabel = date({ month: 'short', year: '2-digit' })
/** 0 = dimanche. Le 4 janvier 2026 est un dimanche. */
export const weekday = (day: number, style: 'long' | 'short' = 'long') => date({ weekday: style })(new Date(Date.UTC(2026, 0, 4 + day, 12)))
export const phone = (v: string) => (/^\+225\d{10}$/.test(v) ? v.replace(/^(\+225)(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, `$1${NB}$2${NB}$3${NB}$4${NB}$5${NB}$6`) : v)
export const wa = (number: string, text = '') => `https://wa.me/${number.replace(/\D/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}`
export const ymd = (d: Date) => d.toISOString().slice(0, 10)
