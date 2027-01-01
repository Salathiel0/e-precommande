import * as webpush from 'web-push'
import { LOCALES, type Locale, type Mode, type OrderStatus } from '../lib/domain'
import { env } from '../lib/env'
import { messages } from '../lib/messages'
import { prisma } from '../lib/prisma'
import { formatFcfa } from '../lib/text'
import { toUser } from './events'
import { assertImages } from './images'

const pushReady = !!(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY)
if (pushReady) webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY)

type Payload = { title: string; message: string; link: string; type: string; image?: string | null }

async function push(userIds: number[], p: Payload) {
  if (!pushReady || env.isTest || !userIds.length) return
  const subs = await prisma.pushSubscription.findMany({ where: { userId: { in: userIds } } })
  // La photo voyage en JPEG : tous les téléphones l'affichent dans la notification.
  const body = JSON.stringify({ title: p.title, body: p.message, link: p.link, tag: p.type + p.link, ...(p.image && { image: `${env.PUBLIC_URL}${p.image}-og.jpg` }) })
  for (let i = 0; i < subs.length; i += 20)
    await Promise.all(subs.slice(i, i + 20).map((s) =>
      webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 86400 }).catch(async (e) => {
        // 404 ou 410 : l'appareil s'est désabonné.
        if (e?.statusCode === 404 || e?.statusCode === 410) await prisma.pushSubscription.deleteMany({ where: { id: s.id } })
      })))
}
/** Enregistre la notification, prévient les pages ouvertes, puis envoie au téléphone sans faire attendre la requête. */
export async function notify(userIds: number[], p: Payload) {
  if (!userIds.length) return
  await prisma.notification.createMany({ data: userIds.map((userId) => ({ userId, ...p })) })
  for (const id of userIds) toUser(id, 'notification', p)
  void push(userIds, p).catch((e) => console.error('Notification téléphone :', e.message))
}
export async function notifyStatus(order: { userId: number; number: string; mode: string; status: string; code?: string }) {
  const user = await prisma.user.findUnique({ where: { id: order.userId } })
  if (!user?.prefStatus) return
  const dict = messages[user.locale as Locale]
  const m = dict.status(order.number, order.status as OrderStatus, order.mode as Mode)
  // Prête : la cliente a sous les yeux le code à donner au livreur ou en boutique.
  if (order.status === 'PRETE' && order.code) m.message += dict.code(order.code)
  await notify([user.id], { type: 'STATUS', link: `/compte/precommandes/${order.number}`, ...m })
}
export async function notifyNewProduct(id: number) {
  const p = await prisma.product.findUniqueOrThrow({ where: { id } })
  const users = await prisma.user.findMany({ where: { role: 'CLIENT', prefNew: true }, select: { id: true, locale: true } })
  for (const l of LOCALES)
    await notify(users.filter((u) => u.locale === l).map((u) => u.id), { type: 'PRODUCT', link: `/article/${p.slug}`, ...messages[l].product(p.name, formatFcfa(p.price)) })
}
export async function notifyAdmins(p: Payload) {
  const admins = await prisma.user.findMany({ where: { role: 'ADMIN' }, select: { id: true } })
  await notify(admins.map((a) => a.id), p)
}
/** Uniquement les clientes qui ont accepté les promotions. */
export async function sendPromo(d: { title: string; message: string; link?: string | null; image?: string | null }) {
  if (d.image) assertImages([d.image])
  const users = await prisma.user.findMany({ where: { role: 'CLIENT', prefPromo: true }, select: { id: true } })
  await notify(users.map((u) => u.id), { type: 'PROMO', title: d.title, message: d.message, link: d.link || '/catalogue', image: d.image || null })
  return users.length
}
