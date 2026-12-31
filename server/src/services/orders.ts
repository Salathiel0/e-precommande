import { randomInt } from 'node:crypto'
import type { z } from 'zod'
import type { Prisma } from '../../generated/prisma/client'
import { TRANSITIONS, type Hours, type OrderStatus } from '../lib/domain'
import { env } from '../lib/env'
import { AppError, notFound } from '../lib/errors'
import { prisma } from '../lib/prisma'
import { formatFcfa, normalizeText, normalizeWhatsapp } from '../lib/text'
import type { adminOrderQuery, orderSchema } from '../schemas'
import { quote } from './catalog'
import { toAdmins, toUser } from './events'
import { notifyAdmins, notifyStatus } from './notifications'
import { getShop } from './shop'
import { ensureToken, findReceipt, newToken, receiptImage, receiptUrl } from './receipt'
import { orderLink, sendToShop } from './whatsapp'

const include = {
  items: { orderBy: { id: 'asc' } }, history: { orderBy: { id: 'asc' } },
  user: { select: { id: true, firstName: true, lastName: true, whatsapp: true, residence: true } },
} satisfies Prisma.OrderInclude
type Full = Prisma.OrderGetPayload<{ include: typeof include }>

const present = ({ idempotencyKey: _k, token: _t, ...o }: Full) => ({ ...o, next: TRANSITIONS[o.status as OrderStatus] })
const withReceipt = async (o: Full) => ({ ...present(o), receiptUrl: receiptUrl(await ensureToken(o)) })
const withLink = async (o: Full) => {
  const token = await ensureToken(o)
  return { ...present(o), receiptUrl: receiptUrl(token), whatsappUrl: orderLink({ ...o, token }, await getShop()) }
}
/** Sans l'API de Meta, ou si elle échoue, la cliente garde le lien vers la conversation. */
async function sendAutomatically(o: Full) {
  if (!env.whatsappAuto || !o.token) return o
  try {
    await sendToShop({ ...o, token: o.token }, await getShop(), await receiptImage(await findReceipt(o.token)))
    return await prisma.order.update({ where: { id: o.id }, data: { whatsappSentAt: new Date() }, include })
  } catch (e) { console.error(`WhatsApp, précommande ${o.number} non envoyée :`, (e as Error).message); return o }
}

/** Code de remise : 4 chiffres tirés au hasard, que la cliente donne au livreur ou en boutique. */
export const newCode = () => String(randomInt(10_000)).padStart(4, '0')

/** La date et l'heure sont celles d'Abidjan, soit UTC+0. */
export function pickupDate(date: string, time: string, hours: Hours, now = new Date()) {
  const at = new Date(`${date}T${time}:00.000Z`)
  if (at.getTime() <= now.getTime()) throw new AppError(400, 'PICKUP_PAST', 'Choisissez une date et une heure à venir.')
  if (at.getTime() > now.getTime() + 90 * 864e5) throw new AppError(400, 'PICKUP_FAR', 'Choisissez une date dans les 90 prochains jours.')
  const slot = hours[String(at.getUTCDay())]
  if (!slot) throw new AppError(400, 'PICKUP_CLOSED', 'La boutique est fermée ce jour-là. Choisissez un autre jour.')
  if (time < slot.open || time > slot.close) throw new AppError(400, 'PICKUP_HOURS', `La boutique vous accueille de ${slot.open} à ${slot.close} ce jour-là.`, slot)
  return at
}

export async function createOrder(userId: number, d: z.output<typeof orderSchema>) {
  const find = () => prisma.order.findUnique({ where: { idempotencyKey: d.idempotencyKey }, include })
  const existing = await find()
  if (existing) return replay(existing, userId)
  const pickupAt = d.mode === 'RETRAIT' ? pickupDate(d.pickupDate!, d.pickupTime!, (await getShop()).hours) : null

  let order: Full
  try {
    order = await prisma.$transaction(async (tx) => {
      const q = await quote(d.items, tx)
      if (q.lines.some((l) => l.issue)) throw new AppError(409, 'CART_CHANGED', 'Un article de votre panier a changé. Vérifiez votre panier, puis réessayez.', q)
      if (pickupAt && q.readyOn && d.pickupDate! < q.readyOn) throw new AppError(409, 'PICKUP_EARLY', 'Votre précommande ne sera pas prête à cette date. Choisissez une date plus tardive.', { readyOn: q.readyOn })
      const year = new Date().getUTCFullYear()
      const key = `order-${year}`
      const { value } = await tx.counter.upsert({ where: { key }, create: { key, value: 1 }, update: { value: { increment: 1 } } })
      return tx.order.create({
        data: {
          number: `PC-${year}-${String(value).padStart(4, '0')}`, idempotencyKey: d.idempotencyKey, token: newToken(), code: newCode(), userId, mode: d.mode, pickupAt, readyOn: q.readyOn ? new Date(q.readyOn) : null,
          address: d.mode === 'LIVRAISON' ? d.address : null, note: d.note || null, total: q.total,
          items: { create: q.lines.map((l) => ({ productId: l.productId, quantity: l.quantity, size: l.size, name: l.name, price: l.price, image: l.image, slug: l.slug })) },
          history: { create: { status: 'EN_ATTENTE', author: 'CLIENT' } },
        },
        include,
      })
    })
  } catch (e) {
    // Deux clics simultanés : la clé unique bloque le second, qui reçoit la première précommande.
    const same = e instanceof AppError ? null : await find()
    if (same) return replay(same, userId)
    throw e
  }
  toAdmins('order', { number: order.number, kind: 'new' })
  await notifyAdmins({
    type: 'ORDER', link: `/admin/precommandes/${order.number}`, title: `Nouvelle précommande ${order.number}`,
    message: `${order.user.firstName} ${order.user.lastName}, ${formatFcfa(order.total)}`,
  }).catch((e) => console.error(e))
  return withLink(await sendAutomatically(order))
}
function replay(o: Full, userId: number) {
  if (o.userId !== userId) throw new AppError(409, 'CONFLICT', 'Rechargez la page, puis réessayez.')
  return withLink(o)
}

export const myOrders = async (userId: number) =>
  (await prisma.order.findMany({ where: { userId }, include, orderBy: { id: 'desc' } })).map(present)

export async function myOrder(userId: number, number: string) {
  const o = await prisma.order.findFirst({ where: { number, userId }, include })
  if (!o) throw notFound('Précommande')
  return withLink(o)
}

/** L'ancien statut fait partie de la condition : deux changements simultanés ne peuvent pas passer tous les deux. */
const transition = (id: number, from: string, to: OrderStatus, author: 'CLIENT' | 'ADMIN') =>
  prisma.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({ where: { id, status: from }, data: { status: to } })
    if (!count) throw new AppError(409, 'STATUS_CHANGED', 'Le statut vient de changer. Rechargez la page.')
    await tx.orderStatusHistory.create({ data: { orderId: id, status: to, author } })
    return tx.order.findUniqueOrThrow({ where: { id }, include })
  })

export async function cancelMine(userId: number, number: string) {
  const o = await prisma.order.findFirst({ where: { number, userId }, include: { user: true } })
  if (!o) throw notFound('Précommande')
  if (o.status !== 'EN_ATTENTE') throw new AppError(409, 'CANNOT_CANCEL', 'Cette précommande est déjà traitée. Contactez la boutique pour l’annuler.')
  const updated = await transition(o.id, 'EN_ATTENTE', 'ANNULEE', 'CLIENT')
  toAdmins('order', { number, kind: 'updated' })
  await notifyAdmins({
    type: 'ORDER', link: `/admin/precommandes/${number}`, title: `Précommande annulée ${number}`,
    message: `${o.user.firstName} ${o.user.lastName} a annulé sa précommande.`,
  }).catch((e) => console.error(e))
  return withLink(updated)
}

export async function setStatus(number: string, to: OrderStatus, code?: string) {
  const o = await prisma.order.findUnique({ where: { number } })
  if (!o) throw notFound('Précommande')
  if (!TRANSITIONS[o.status as OrderStatus].includes(to)) throw new AppError(409, 'BAD_TRANSITION', 'Ce changement de statut n’est pas possible.')
  // La remise se valide avec le code de la cliente : on ne confond pas deux précommandes.
  if (to === 'TERMINEE' && o.code && code !== o.code) throw new AppError(400, 'BAD_CODE', 'Ce code ne correspond pas à cette précommande. Demandez-le de nouveau à la cliente.')
  const updated = await transition(o.id, o.status, to, 'ADMIN')
  toAdmins('order', { number, kind: 'updated' })
  toUser(updated.userId, 'order', { number, kind: 'updated' })
  // Le statut est déjà enregistré : une notification en échec ne doit pas afficher une erreur.
  await notifyStatus(updated).catch((e) => console.error(e))
  return withReceipt(updated)
}

const PAGE = 20
export async function adminOrders(q: z.output<typeof adminOrderQuery>) {
  const digits = q.q?.replace(/\D/g, '') ?? ''
  // « Awa Koné » : chaque mot est cherché dans le prénom et le nom, sans tenir compte des accents.
  const words = normalizeText(q.q ?? '').split(/\s+/).filter(Boolean)
  const people = words.length ? await prisma.user.findMany({ where: { role: 'CLIENT' }, select: { id: true, firstName: true, lastName: true } }) : []
  const named = people.filter((u) => { const full = normalizeText(`${u.firstName} ${u.lastName}`); return words.every((w) => full.includes(w)) }).map((u) => u.id)
  const where: Prisma.OrderWhereInput = {
    ...(q.status && { status: q.status }), ...(q.mode && { mode: q.mode }),
    ...((q.from || q.to) && {
      createdAt: {
        ...(q.from && { gte: new Date(`${q.from}T00:00:00Z`) }),
        ...(q.to && { lt: new Date(Date.parse(`${q.to}T00:00:00Z`) + 864e5) }),
      },
    }),
    ...(q.q && {
      OR: [
        { number: { contains: q.q } }, { userId: { in: named } }, ...(/^\d{4}$/.test(q.q.trim()) ? [{ code: q.q.trim() }] : []),
        { items: { some: { name: { contains: q.q } } } }, { items: { some: { product: { searchText: { contains: normalizeText(q.q) } } } } },
        ...(digits.length >= 4 ? [{ user: { whatsapp: { contains: normalizeWhatsapp(q.q) ?? digits } } }] : []),
      ],
    }),
  }
  const [rows, total] = await Promise.all([
    prisma.order.findMany({ where, include, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: PAGE, skip: (q.page - 1) * PAGE }),
    prisma.order.count({ where }),
  ])
  return { items: rows.map(present), total, page: q.page, pages: Math.ceil(total / PAGE) }
}
/** Pastille du menu admin : les précommandes qui attendent une réponse de la boutique. */
export const pendingCount = () => prisma.order.count({ where: { status: 'EN_ATTENTE' } })
export async function adminOrder(number: string) {
  const o = await prisma.order.findUnique({ where: { number }, include })
  if (!o) throw notFound('Précommande')
  return withReceipt(o)
}
