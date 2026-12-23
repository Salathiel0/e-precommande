import type { Shop } from './types'

/**
 * Un seul lieu pour la carte, l'itinéraire et le lien Google Maps : les coordonnées du lien saisi par la boutique
 * quand il en contient (« @5.35,-4.01 » ou « q=5.35,-4.01 »), sinon l'adresse écrite.
 */
export function shopPlace(shop: Pick<Shop, 'address' | 'mapUrl'>): string | null {
  const m = shop.mapUrl?.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/) ?? shop.mapUrl?.match(/[?&](?:q|query|ll)=(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/)
  return m ? `${m[1]},${m[2]}` : shop.address
}
const q = encodeURIComponent
export const mapEmbed = (place: string) => `https://www.google.com/maps?q=${q(place)}&output=embed`
export const mapRoute = (place: string) => `https://www.google.com/maps/dir/?api=1&destination=${q(place)}`
/** Le lien de la boutique s'il existe (il peut ouvrir sa fiche Google), sinon une recherche du même lieu. */
export const mapOpen = (shop: Pick<Shop, 'mapUrl'>, place: string) => shop.mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${q(place)}`
