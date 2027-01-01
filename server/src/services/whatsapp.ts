import { formatPickup } from '../lib/dates'
import { env } from '../lib/env'
import { formatFcfa } from '../lib/text'
import { receiptUrl } from './receipt'

export type OrderForMessage = {
  number: string; mode: string; total: number; pickupAt: Date | null; readyOn: Date | null; address: string | null; note: string | null; createdAt: Date; token: string
  user: { firstName: string; lastName: string; whatsapp: string; residence: string }
  items: { name: string; size: string | null; quantity: number; price: number }[]
}
type ShopForMessage = { name: string | null; address: string | null; whatsapp: string | null }

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const whenText = (o: OrderForMessage) => (o.mode === 'RETRAIT' ? (o.pickupAt ? `Retrait ${formatPickup(o.pickupAt)}` : 'Retrait en boutique') : 'Livraison')

/**
 * Message court : le lien du bon d'abord, que WhatsApp affiche en grand avec sa photo (aperçu Open Graph).
 * Le bon contient tout le détail (cliente, articles, tailles, total) : inutile de le répéter en texte.
 */
export function orderMessage(o: OrderForMessage, shop: ShopForMessage) {
  const when = whenText(o)
  return [
    `Bonjour${shop.name ? ` ${shop.name}` : ''}, voici ma précommande *${o.number}* :`,
    receiptUrl(o.token),
    '',
    `${o.user.firstName} ${o.user.lastName} · *${formatFcfa(o.total)}* · ${upper(when)}`,
  ].join('\n')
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
  const data = (await r.json().catch(() => ({}))) as { id?: string; error?: { message?: string; code?: number } }
  if (!r.ok || data.error) throw new Error(`${data.error?.message ?? 'réponse illisible'} (code ${data.error?.code ?? r.status})`)
  return data
}
/**
 * Le bon part en photo, sans lien. Avec un modèle approuvé par Meta, l'envoi marche à toute heure.
 * Sans modèle, Meta répond « accepté » mais ne livre que si la boutique a écrit à ce numéro depuis moins de 24 h :
 * ce cas ne sert qu'à l'essai (`npm run whatsapp:test`), voir `env.whatsappAuto`.
 */
export async function sendToShop(o: OrderForMessage, shop: ShopForMessage, image: Buffer) {
  if (!shop.whatsapp) throw new Error('Numéro WhatsApp de la boutique manquant')
  const form = new FormData()
  form.append('messaging_product', 'whatsapp')
  form.append('type', 'image/jpeg')
  form.append('file', new Blob([new Uint8Array(image)], { type: 'image/jpeg' }), `${o.number}.jpg`)
  const { id } = await call('media', form)
  const who = `${o.user.firstName} ${o.user.lastName}, ${o.user.whatsapp}`, when = whenText(o), total = formatFcfa(o.total)
  await call('messages', {
    messaging_product: 'whatsapp', recipient_type: 'individual',
    // Le « + » est gardé : sans lui, Meta ajoute l'indicatif du numéro d'envoi et se trompe de destinataire.
    to: shop.whatsapp,
    ...(env.WHATSAPP_TEMPLATE
      ? {
          type: 'template',
          template: {
            name: env.WHATSAPP_TEMPLATE, language: { code: env.WHATSAPP_TEMPLATE_LANG },
            components: [
              { type: 'header', parameters: [{ type: 'image', image: { id } }] },
              { type: 'body', parameters: [o.number, who, when, total].map((v) => ({ type: 'text', text: cut(v, 200) })) },
            ],
          },
        }
      : { type: 'image', image: { id, caption: cut(`Nouvelle précommande ${o.number}\n${who}\n${when}\nTotal : ${total}`, CAPTION) } }),
  })
}
