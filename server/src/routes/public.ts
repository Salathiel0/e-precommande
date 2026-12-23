import { Router } from 'express'
import { z } from 'zod'
import { env } from '../lib/env'
import { parse } from '../lib/http'
import { closeSession, openSession, requireUser } from '../middlewares/auth'
import { loginLimiter, registerLimiter } from '../middlewares/security'
import * as s from '../schemas'
import * as catalog from '../services/catalog'
import { openStream } from '../services/events'
import { publicShop } from '../services/shop'
import * as users from '../services/users'

export const publicRouter = Router()

publicRouter.get('/shop', async (_q, res) => { res.json(await publicShop()) })
publicRouter.get('/home', async (_q, res) => { res.json(await catalog.getHome()) })
publicRouter.get('/categories', async (_q, res) => { res.json(await catalog.listCategories()) })
publicRouter.get('/products', async (q, res) => { res.json(await catalog.listProducts(parse(s.productQuery, q.query))) })
publicRouter.get('/selection', async (q, res) => { res.json(await catalog.selection(parse(s.selectionQuery, q.query).ids)) })
publicRouter.get('/products/:slug', async (q, res) => { res.json(await catalog.getProduct(q.params.slug)) })
publicRouter.post('/cart/quote', async (q, res) => { res.json(await catalog.quote(parse(s.quoteSchema, q.body).items)) })
publicRouter.get('/push/key', (_q, res) => { res.json({ key: env.VAPID_PUBLIC_KEY || null }) })

publicRouter.get('/auth/me', (q, res) => {
  // Session remplacée par une connexion sur un autre appareil : on le dit une fois, puis le cookie est oublié.
  if (q.sessionReplaced) closeSession(res)
  res.json({ user: q.user ? users.presentUser(q.user) : null, replaced: !!q.sessionReplaced })
})
publicRouter.post('/auth/register', registerLimiter, async (q, res) => {
  const user = await users.register(parse(s.registerSchema, q.body))
  openSession(res, user)
  res.status(201).json({ user: users.presentUser(user) })
})
publicRouter.post('/auth/login', loginLimiter, async (q, res) => {
  const d = parse(s.loginSchema, q.body)
  // Un seul appareil à la fois : l'ancien est déconnecté.
  const user = await users.takeOver((await users.login(d.whatsapp, d.password)).id)
  openSession(res, user)
  res.json({ user: users.presentUser(user) })
})
publicRouter.post('/auth/logout', (_q, res) => { closeSession(res); res.json({ ok: true }) })
publicRouter.post('/auth/password', requireUser, loginLimiter, async (q, res) => {
  const d = parse(s.changePasswordSchema, q.body)
  openSession(res, await users.changePassword(q.user!, d.current, d.password))
  res.json({ ok: true })
})
const token = z.object({ token: z.string().max(100) })
publicRouter.get('/auth/reset/:token', loginLimiter, async (q, res) => {
  const r = await users.readReset(parse(token, q.params).token)
  res.json({ firstName: r.user.firstName })
})
publicRouter.post('/auth/reset/:token', loginLimiter, async (q, res) => {
  const user = await users.useReset(parse(token, q.params).token, parse(s.resetSchema, q.body).password)
  openSession(res, user)
  res.json({ user: users.presentUser(user) })
})
publicRouter.get('/events', requireUser, (q, res) => openStream(res, q.user!.id, q.user!.role === 'ADMIN'))
