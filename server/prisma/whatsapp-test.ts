import { env } from '../src/lib/env'
import { prisma } from '../src/lib/prisma'
import { findReceipt, ensureToken, receiptImage } from '../src/services/receipt'
import { getShop } from '../src/services/shop'
import { sendToShop } from '../src/services/whatsapp'

/** Essai de l'envoi automatique : le bon de la dernière précommande part sur le WhatsApp de la boutique. */
async function main() {
  const missing = (['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_ID'] as const).filter((k) => !env[k])
  if (missing.length) throw new Error(`À remplir dans .env : ${missing.join(', ')}. Les étapes sont dans README.md.`)
  const shop = await getShop()
  if (!shop.whatsapp) throw new Error('Ajoutez le numéro WhatsApp de la boutique dans Admin, Ma boutique.')
  const order = await prisma.order.findFirst({ orderBy: { id: 'desc' }, include: { items: true, user: true } })
  if (!order) throw new Error('Aucune précommande à envoyer : passez-en une d’abord.')
  const token = await ensureToken(order)
  await sendToShop({ ...order, token }, shop, await receiptImage(await findReceipt(token)))
  console.log(`Meta a accepté le bon ${order.number} pour ${shop.whatsapp}. Vérifiez qu’il arrive bien sur ce téléphone.`)
  if (!env.WHATSAPP_TEMPLATE) console.log('Sans modèle, il n’arrive que si ce téléphone a écrit au numéro d’envoi dans les dernières 24 heures.\nL’envoi automatique du site reste coupé tant que WHATSAPP_TEMPLATE est vide.')
}
await main().catch((e: Error) => { console.error(`Envoi impossible : ${e.message}`); process.exitCode = 1 }).finally(() => prisma.$disconnect())
