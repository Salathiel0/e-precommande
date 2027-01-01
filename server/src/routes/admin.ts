import { Router } from 'express'
import multer from 'multer'
import { AppError } from '../lib/errors'
import { parse } from '../lib/http'
import { prisma } from '../lib/prisma'
import { requireAdmin } from '../middlewares/auth'
import * as s from '../schemas'
import * as catalog from '../services/catalog'
import { saveImage } from '../services/images'
import { sendPromo } from '../services/notifications'
import * as orders from '../services/orders'
import { publicShop, updateShop } from '../services/shop'
import { getStats } from '../services/stats'
import { pendingReviews } from '../services/testimonials'
import * as users from '../services/users'

export const adminRouter = Router()
adminRouter.use(requireAdmin)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } })
const id = (params: unknown) => parse(s.idParam, params).id

adminRouter.get('/stats', async (q, res) => { const d = parse(s.statsQuery, q.query); res.json(await getStats(d.range, d.top)) })
adminRouter.post('/uploads', upload.single('image'), async (q, res) => {
  if (!q.file) throw new AppError(400, 'IMAGE_TYPE', 'Choisissez une photo.')
  res.status(201).json({ url: await saveImage(q.file.buffer) })
})

adminRouter.get('/products', async (_q, res) => { res.json(await catalog.adminProducts()) })
adminRouter.post('/products', async (q, res) => { res.status(201).json(await catalog.createProduct(parse(s.productSchema, q.body))) })
adminRouter.put('/products/:id', async (q, res) => { res.json(await catalog.updateProduct(id(q.params), parse(s.productSchema, q.body))) })
adminRouter.patch('/products/:id', async (q, res) => { await catalog.patchProduct(id(q.params), parse(s.productPatch, q.body)); res.json({ ok: true }) })
adminRouter.delete('/products/:id', async (q, res) => { res.json(await catalog.removeProduct(id(q.params))) })

adminRouter.post('/categories', async (q, res) => { res.status(201).json(await catalog.saveCategory(parse(s.categorySchema, q.body))) })
adminRouter.put('/categories/order', async (q, res) => { await catalog.reorderCategories(parse(s.reorderSchema, q.body).ids); res.json({ ok: true }) })
adminRouter.put('/categories/:id', async (q, res) => { res.json(await catalog.saveCategory(parse(s.categorySchema, q.body), id(q.params))) })
adminRouter.delete('/categories/:id', async (q, res) => {
  await catalog.removeCategory(id(q.params), parse(s.deleteCategorySchema, q.body).replacementId)
  res.json({ ok: true })
})

adminRouter.get('/orders/pending', async (_q, res) => { res.json({ count: await orders.pendingCount() }) })
adminRouter.get('/orders', async (q, res) => { res.json(await orders.adminOrders(parse(s.adminOrderQuery, q.query))) })
adminRouter.get('/orders/:number', async (q, res) => { res.json(await orders.adminOrder(q.params.number)) })
adminRouter.post('/orders/:number/status', async (q, res) => { const d = parse(s.statusSchema, q.body); res.json(await orders.setStatus(q.params.number, d.status, d.code)) })

adminRouter.get('/clients', async (_q, res) => { res.json(await users.listClients()) })
adminRouter.get('/clients/:id', async (q, res) => { res.json(await users.getClient(id(q.params))) })
adminRouter.post('/clients/:id/reset-link', async (q, res) => { res.status(201).json({ link: await users.createResetLink(id(q.params)) }) })

adminRouter.get('/testimonials/pending', async (_q, res) => { res.json({ count: await pendingReviews() }) })
adminRouter.get('/testimonials', async (_q, res) => { res.json(await prisma.testimonial.findMany({ orderBy: { id: 'desc' } })) })
adminRouter.patch('/testimonials/:id', async (q, res) => {
  res.json(await prisma.testimonial.update({ where: { id: id(q.params) }, data: parse(s.testimonialStatus, q.body) }))
})
adminRouter.delete('/testimonials/:id', async (q, res) => { await prisma.testimonial.delete({ where: { id: id(q.params) } }); res.json({ ok: true }) })

adminRouter.put('/shop', async (q, res) => { await updateShop(parse(s.shopSchema, q.body)); res.json(await publicShop()) })
adminRouter.get('/promo', async (_q, res) => { res.json({ audience: await prisma.user.count({ where: { role: 'CLIENT', prefPromo: true } }) }) })
adminRouter.post('/promo', async (q, res) => { res.json({ sent: await sendPromo(parse(s.promoSchema, q.body)) }) })
