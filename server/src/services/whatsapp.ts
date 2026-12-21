import { formatDay, formatPickup, formatStamp, formatTime } from '../lib/dates'
import { env } from '../lib/env'
import { formatFcfa } from '../lib/text'
import { receiptUrl } from './receipt'

export type OrderForMessage = {
  number: string; mode: string; total: number; pickupAt: Date | null; readyOn: Date | null; address: string | null; note: string | null; createdAt: Date; token: string
  user: { firstName: string; lastName: string; whatsapp: string; residence: string }
  items: { name: string; size: string | null; quantity: number; price: number }[]
}
type ShopForMessage = { name: string | null; address: string | null; whatsapp: string | null }

/** Le message en rubriques : la boutique a tout sous les yeux sans rien redemander. Le lien final affiche le bon illustré. */
export function orderMessage(o: OrderForMessage, shop: ShopForMessage) {
  const pieces = o.items.reduce((s, i) => s + i.quantity, 0)
  const L = [`🛍️ *NOUVELLE PRÉCOMMANDE ${o.number}*`, `${shop.name ? `${shop.name}, ` : ''}en attente de votre confirmation`]
  L.push('', '👤 *CLIENTE*', `• Nom : ${o.user.firstName} ${o.user.lastName}`, `• WhatsApp : ${o.user.whatsapp}`)
  if (o.user.residence) L.push(`• Résidence : ${o.user.residence}`)
  L.push(`• Envoyée le : ${formatStamp(o.createdAt)}`)
  if (o.mode === 'RETRAIT') {
    L.push('', '📅 *RETRAIT EN BOUTIQUE*')
    if (o.pickupAt) L.push(`• Date : ${formatDay(o.pickupAt)}`, `• Heure : ${formatTime(o.pickupAt)}`)
    if (shop.address) L.push(`• Lieu : ${shop.address}`)
  } else L.push('', '🛵 *LIVRAISON*', `• Adresse : ${o.address ?? ''}`)
  if (o.readyOn) L.push(`• Prête vers le : ${formatDay(o.readyOn)} (estimation)`)
  L.push('', `📦 *ARTICLES* (${pieces})`)
  o.items.forEach((i, n) => L.push(`${n + 1}. *${i.name}*${i.size ? `, taille ${i.size}` : ''}`, `    ${i.quantity} × ${formatFcfa(i.price)} = *${formatFcfa(i.price * i.quantity)}*`))
  L.push('', `💰 *TOTAL : ${formatFcfa(o.total)}*`)
  if (o.mode === 'LIVRAISON') L.push('Les frais de livraison ne sont pas compris dans le total. Ils me seront communiqués par la boutique.')
  if (o.note) L.push('', '📝 *MESSAGE*', o.note)
  L.push('', '🧾 *Bon avec les photos :*', receiptUrl(o.token), '', '✅ Merci de confirmer en répondant à ce message.')
  return L.join('\n')
}
/** Ouvre la conversation de la boutique avec le message prêt. null tant que son numéro manque. */
export const orderLink = (o: OrderForMessage, shop: ShopForMessage) =>
  shop.whatsapp ? `https://wa.me/${shop.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(orderMessage(o, shop))}` : null

// ---------- Envoi automatique, facultatif : API WhatsApp Business de Meta ----------
const CAPTION = 1024 // limite de WhatsApp pour la légende d'une photo
const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s)

async function call(path: string, body: FormData | object) {
  const form = body instanceof FormData
  const r = await fetch(`https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${env.WHATSAPP_PHONE_ID}/${path}`, {
    method: 'POST', body: form ? body : JSON.stringify(body), signal: AbortSignal.timeout(6000),
    headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}`, ...(!form && { 'Content-Type': 'application/json' }) },
  })
  const data = (await r.json().catch(() => ({}))) as { id?: string; error?: { message?: string } }
  if (!r.ok || data.error) throw new Error(data.error?.message ?? `HTTP ${r.status}`)
  return data
}
/** Le bon part en photo, le message en légende. Avec un modèle approuvé par Meta, l'envoi marche à toute heure. */
export async function sendToShop(o: OrderForMessage, shop: ShopForMessage, image: Buffer) {
  if (!shop.whatsapp) throw new Error('Numéro WhatsApp de la boutique manquant')
  const form = new FormData()
  form.append('messaging_product', 'whatsapp')
  form.append('type', 'image/jpeg')
  form.append('file', new Blob([new Uint8Array(image)], { type: 'image/jpeg' }), `${o.number}.jpg`)
  const { id } = await call('media', form)
  const when = o.mode === 'RETRAIT' ? `Retrait ${o.pickupAt ? formatPickup(o.pickupAt) : ''}` : 'Livraison'
  await call('messages', {
    messaging_product: 'whatsapp', recipient_type: 'individual', to: shop.whatsapp.replace(/\D/g, ''),
    ...(env.WHATSAPP_TEMPLATE
      ? {
          type: 'template',
          template: {
            name: env.WHATSAPP_TEMPLATE, language: { code: env.WHATSAPP_TEMPLATE_LANG },
            components: [
              { type: 'header', parameters: [{ type: 'image', image: { id } }] },
              { type: 'body', parameters: [o.number, `${o.user.firstName} ${o.user.lastName}, ${o.user.whatsapp}`, when, formatFcfa(o.total)].map((v) => ({ type: 'text', text: cut(v, 200) })) },
            ],
          },
        }
      : { type: 'image', image: { id, caption: cut(orderMessage(o, shop), CAPTION) } }),
  })
}
