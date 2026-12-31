import { Router } from 'express'
import type { Locale } from '../lib/domain'
import { AppError } from '../lib/errors'
import { messages } from '../lib/messages'
import { parse } from '../lib/http'
import { prisma } from '../lib/prisma'
import { requireUser } from '../middlewares/auth'
import { loginLimiter, writeLimiter } from '../middlewares/security'
import * as s from '../schemas'
import { notify } from '../services/notifications'
import * as orders from '../services/orders'
import { addReview, reviewState } from '../services/testimonials'
import { changePhone, presentUser } from '../services/users'

export const accountRouter = Router()
accountRouter.use(requireUser)

accountRouter.patch('/profile', async (q, res) => {
  res.json({ user: presentUser(await prisma.user.update({ where: { id: q.user!.id }, data: parse(s.profileSchema, q.body) })) })
})
accountRouter.patch('/phone', loginLimiter, async (q, res) => {
  const d = parse(s.phoneSchema, q.body)
  res.json({ user: presentUser(await changePhone(q.user!, d.whatsapp, d.password)) })
})
accountRouter.patch('/preferences', async (q, res) => {
  res.json({ user: presentUser(await prisma.user.update({ where: { id: q.user!.id }, data: parse(s.prefsSchema, q.body) })) })
})

accountRouter.get('/orders', async (q, res) => { res.json(await orders.myOrders(q.user!.id)) })
accountRouter.post('/orders', writeLimiter, async (q, res) => {
  if (q.user!.role === 'ADMIN') throw new AppError(403, 'ADMIN_ORDER', 'Le compte de la boutique ne peut pas précommander. Utilisez un compte cliente.')
  res.status(201).json(await orders.createOrder(q.user!.id, parse(s.orderSchema, q.body)))
})
accountRouter.get('/orders/:number', async (q, res) => { res.json(await orders.myOrder(q.user!.id, String(q.params.number))) })
accountRouter.post('/orders/:number/cancel', async (q, res) => { res.json(await orders.cancelMine(q.user!.id, String(q.params.number))) })

accountRouter.get('/notifications', async (q, res) => {
  const where = { userId: q.user!.id }
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { id: 'desc' }, take: 50, omit: { userId: true } }),
    prisma.notification.count({ where: { ...where, read: false } }),
  ])
  res.json({ items, unread })
})
accountRouter.post('/notifications/read', async (q, res) => {
  const id = Number(q.body?.id) || undefined
  await prisma.notification.updateMany({ where: { userId: q.user!.id, read: false, ...(id && { id }) }, data: { read: true } })
  res.json({ ok: true })
})
accountRouter.post('/push', async (q, res) => {
  const d = parse(s.subscriptionSchema, q.body)
  const data = { userId: q.user!.id, p256dh: d.keys.p256dh, auth: d.keys.auth }
  await prisma.pushSubscription.upsert({ where: { endpoint: d.endpoint }, create: { endpoint: d.endpoint, ...data }, update: data })
  res.status(201).json({ ok: true })
})
/** Essai depuis la page Notifications : la cliente voit tout de suite si son appareil les reçoit. */
accountRouter.post('/push/test', writeLimiter, async (q, res) => {
  await notify([q.user!.id], { type: 'TEST', link: '/compte/notifications', ...messages[(q.user!.locale as Locale) ?? 'fr'].test })
  res.status(201).json({ ok: true, devices: await prisma.pushSubscription.count({ where: { userId: q.user!.id } }) })
})
accountRouter.delete('/push', async (q, res) => {
  await prisma.pushSubscription.deleteMany({ where: { userId: q.user!.id, endpoint: String(q.body?.endpoint ?? '') } })
  res.json({ ok: true })
})

accountRouter.get('/testimonial', async (q, res) => { res.json(await reviewState(q.user!.id)) })
accountRouter.post('/testimonial', writeLimiter, async (q, res) => {
  await addReview(q.user!, parse(s.testimonialSchema, q.body))
  res.status(201).json({ ok: true })
})
