import type { Shop } from './types'

/** Heure d'Abidjan, égale à l'UTC toute l'année. Rien n'est dit tant que la boutique n'a pas confirmé ses horaires. */
export function openState(shop: Shop, now = new Date()) {
  if (!shop.hoursSet) return null
  const slot = shop.hours[now.getUTCDay()]
  const time = now.toISOString().slice(11, 16)
  return slot && time >= slot.open && time < slot.close ? { open: true as const, close: slot.close } : { open: false as const }
}

/** Prochaine ouverture, dans les 7 jours : le jour (aujourd'hui, demain ou plus tard) et l'heure. */
export function nextOpening(shop: Shop, now = new Date()) {
  const time = now.toISOString().slice(11, 16)
  for (let d = 0; d < 8; d++) {
    const day = new Date(now.getTime() + d * 864e5)
    const slot = shop.hours[day.getUTCDay()]
    if (!slot || (d === 0 && time >= slot.open)) continue
    return { in: d, date: day, time: slot.open }
  }
  return null
}
