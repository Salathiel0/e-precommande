import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import sharp from 'sharp'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app'
import { env } from '../src/lib/env'
import { prisma } from '../src/lib/prisma'
import { formatFcfa, normalizeWhatsapp } from '../src/lib/text'
import * as notifications from '../src/services/notifications'
import { pickupDate } from '../src/services/orders'
import { reminderTimes, sendReminders } from '../src/services/reminders'
import { getStats } from '../src/services/stats'
import { hashPassword } from '../src/services/users'

const app = createApp()
const PASSWORD = 'motdepasse-test-1'

/** Navigateur simulé : garde les cookies et recopie le jeton CSRF. */
async function browser() {
  const agent = request.agent(app)
  const r = await agent.get('/api/auth/me')
  const csrf = String(r.headers['set-cookie']).match(/csrf=([^;]+)/)![1]
  const call = (m: 'post' | 'put' | 'patch' | 'delete') => (url: string, body: object = {}) => agent[m](`/api${url}`).set('X-CSRF-Token', csrf).send(body)
  return { agent, csrf, get: (url: string) => agent.get(`/api${url}`), post: call('post'), put: call('put'), patch: call('patch'), del: call('delete') }
}
type B = Awaited<ReturnType<typeof browser>>
let n = 0
async function client() {
  const b = await browser()
  const r = await b.post('/auth/register', { firstName: 'Test', lastName: 'Cliente', whatsapp: `07000000${String(++n).padStart(2, '0')}`, residence: 'Cocody', password: PASSWORD })
  expect(r.status).toBe(201)
  return b
}
async function upload(b: B) {
  const buf = await sharp({ create: { width: 500, height: 625, channels: 3, background: '#7a1039' } }).jpeg().toBuffer()
  const r = await b.agent.post('/api/admin/uploads').set('X-CSRF-Token', b.csrf).attach('image', buf, 'photo.jpg')
  expect(r.status).toBe(201)
  return r.body.url as string
}
let admin: B, category: number, robe: { id: number; slug: string }, foulard: { id: number }
const delivery = (items: object[], extra = {}) => ({ idempotencyKey: randomUUID(), items, mode: 'LIVRAISON', address: 'Cocody, rue des Jardins', ...extra })

beforeAll(async () => {
  await prisma.user.create({ data: { firstName: 'Admin', lastName: 'Test', whatsapp: '+2250100000000', role: 'ADMIN', passwordHash: await hashPassword(PASSWORD) } })
  admin = await browser()
  expect((await admin.post('/auth/login', { whatsapp: '01 00 00 00 00', password: PASSWORD })).status).toBe(200)
  category = (await admin.post('/admin/categories', { name: 'Robes' })).body.id
  const make = async (d: object) => (await admin.post('/admin/products', { categoryId: category, images: [await upload(admin)], ...d })).body
  robe = await make({ name: 'Robe Été', price: 15000, sizes: ['S', 'M'] })
  foulard = await make({ name: 'Foulard', price: 4000 })
})
afterAll(() => prisma.$disconnect())

describe('précommandes', () => {
  it('refuse une précommande sans compte', async () => {
    const guest = await browser()
    const r = await guest.post('/account/orders', delivery([{ productId: foulard.id, quantity: 1 }]))
    expect(r.status).toBe(401)
    expect(await prisma.order.count()).toBe(0)
  })
  it('calcule le total côté serveur et ignore le prix du navigateur', async () => {
    const c = await client()
    const r = await c.post('/account/orders', { ...delivery([{ productId: robe.id, quantity: 2, size: 'M', price: 1 }, { productId: foulard.id, quantity: 1 }]), total: 5 })
    expect(r.status).toBe(201)
    expect(r.body.total).toBe(34000)
    expect(r.body.items.map((i: { price: number }) => i.price)).toEqual([15000, 4000])
    expect(r.body.number).toMatch(/^PC-\d{4}-\d{4}$/)
  })
  it('ne crée qu’une précommande pour un double clic', async () => {
    const c = await client()
    const before = await prisma.order.count()
    const body = delivery([{ productId: foulard.id, quantity: 1 }])
    const [a, b] = await Promise.all([c.post('/account/orders', body), c.post('/account/orders', body)])
    expect([a.status, b.status]).toEqual([201, 201])
    expect(a.body.number).toBe(b.body.number)
    expect(await prisma.order.count()).toBe(before + 1)
  })
  it('exige une taille valable', async () => {
    const c = await client()
    const r = await c.post('/account/orders', delivery([{ productId: robe.id, quantity: 1, size: 'XXL' }]))
    expect(r.body.error.code).toBe('CART_CHANGED')
  })
  it('annonce la date de disponibilité et refuse un retrait trop tôt', async () => {
    const body = { name: 'Robe sur mesure', price: 20000, categoryId: category, images: [await upload(admin)], prepDays: 10 }
    expect((await admin.post('/admin/products', { ...body, prepDays: 0 })).status).toBe(400)
    const { id } = (await admin.post('/admin/products', body)).body
    const day = (d: number) => new Date(Date.now() + d * 864e5)
    const ymd = (d: Date) => d.toISOString().slice(0, 10)
    const items = [{ productId: id, quantity: 1 }, { productId: foulard.id, quantity: 1 }]
    const c = await client()
    expect((await c.post('/cart/quote', { items })).body.readyOn).toBe(ymd(day(10)))
    expect((await c.post('/cart/quote', { items: [items[1]] })).body.readyOn).toBeNull()
    const open = (from: number) => { let d = from; while (day(d).getUTCDay() === 0) d++; return ymd(day(d)) }
    const pickup = (date: string) => ({ idempotencyKey: randomUUID(), items, mode: 'RETRAIT', pickupDate: date, pickupTime: '10:00' })
    const early = await c.post('/account/orders', pickup(open(2)))
    expect([early.status, early.body.error.code]).toEqual([409, 'PICKUP_EARLY'])
    const ok = await c.post('/account/orders', pickup(open(10)))
    expect(ok.status).toBe(201)
    expect(ok.body.readyOn.slice(0, 10)).toBe(ymd(day(10)))
    await admin.del(`/admin/products/${id}`)
  })
  it('montre le bon sans connexion, sans numéro ni adresse', async () => {
    const c = await client()
    const { body } = await c.post('/account/orders', delivery([{ productId: robe.id, quantity: 1, size: 'M' }], { note: 'Message privé' }))
    const path = new URL(body.receiptUrl).pathname
    expect(body.token).toBeUndefined()
    const page = await request(app).get(path)
    expect(page.status).toBe(200)
    for (const x of [body.number, 'Robe Été', '15 000 FCFA', `${path}.jpg`, 'noindex']) expect(page.text).toContain(x)
    for (const x of ['+225', 'rue des Jardins', 'Message privé']) expect(page.text).not.toContain(x)
    const image = await request(app).get(`${path}.jpg`)
    expect(image.headers['content-type']).toBe('image/jpeg')
    const { width, height } = await sharp(image.body).metadata()
    expect([width, height! > 500]).toEqual([1080, true])
    const missing = await request(app).get(`/bon/${'0'.repeat(32)}`)
    // Lien coupé depuis WhatsApp : une page lisible, pas une réponse technique.
    expect(missing.status).toBe(404)
    expect(missing.type).toBe('text/html')
    expect(missing.text).toContain('Bon introuvable')
  })
  it('exige une adresse en livraison, une date en retrait', async () => {
    const c = await client()
    const items = [{ productId: foulard.id, quantity: 1 }]
    expect((await c.post('/account/orders', { ...delivery(items), address: '' })).body.error.details).toHaveProperty('address')
    expect((await c.post('/account/orders', { ...delivery(items), mode: 'RETRAIT' })).body.error.details).toHaveProperty('pickupDate')
  })
  it('contrôle les horaires de retrait', () => {
    const now = new Date('2026-12-21T12:00:00Z') // lundi
    const hours = { 0: null, 1: { open: '09:00', close: '19:00' }, 2: { open: '09:00', close: '19:00' } }
    expect(pickupDate('2026-12-22', '10:30', hours, now).toISOString()).toBe('2026-12-22T10:30:00.000Z')
    expect(() => pickupDate('2026-12-21', '10:00', hours, now)).toThrow(/à venir/)
    expect(() => pickupDate('2026-12-27', '10:00', hours, now)).toThrow(/fermée/)
    expect(() => pickupDate('2026-12-22', '20:00', hours, now)).toThrow(/accueille/)
  })
  it('autorise l’annulation en attente, la refuse une fois confirmée', async () => {
    const c = await client()
    const order = async () => (await c.post('/account/orders', delivery([{ productId: foulard.id, quantity: 1 }]))).body.number
    const [a, b] = [await order(), await order()]
    const ok = await c.post(`/account/orders/${a}/cancel`)
    expect([ok.status, ok.body.status]).toEqual([200, 'ANNULEE'])
    expect((await admin.post(`/admin/orders/${b}/status`, { status: 'CONFIRMEE' })).status).toBe(200)
    const no = await c.post(`/account/orders/${b}/cancel`)
    expect([no.status, no.body.error.code]).toEqual([409, 'CANNOT_CANCEL'])
    const notifs = (await c.get('/account/notifications')).body
    expect(notifs.items[0]).toMatchObject({ type: 'STATUS', title: 'Précommande confirmée' })
  })
  it('refuse un saut de statut', async () => {
    const c = await client()
    const { body } = await c.post('/account/orders', delivery([{ productId: foulard.id, quantity: 1 }]))
    expect((await admin.post(`/admin/orders/${body.number}/status`, { status: 'TERMINEE' })).status).toBe(409)
  })
  it('remet la précommande avec le code à 4 chiffres de la cliente', async () => {
    const c = await client()
    const { body } = await c.post('/account/orders', delivery([{ productId: foulard.id, quantity: 1 }]))
    expect(body.code).toMatch(/^\d{4}$/)
    expect((await c.get(`/account/orders/${body.number}`)).body.code).toBe(body.code)
    for (const s of ['CONFIRMEE', 'PRETE']) expect((await admin.post(`/admin/orders/${body.number}/status`, { status: s })).status).toBe(200)
    const ready = (await c.get('/account/notifications')).body.items[0]
    expect(ready.message).toContain(body.code)
    expect((await admin.get(`/admin/orders?q=${body.code}`)).body.items.map((o: { number: string }) => o.number)).toContain(body.number)
    expect((await admin.get('/admin/orders/pending')).body.count).toBeGreaterThanOrEqual(0)
    const wrong = body.code === '0000' ? '1111' : '0000'
    const no = await admin.post(`/admin/orders/${body.number}/status`, { status: 'TERMINEE', code: wrong })
    expect([no.status, no.body.error.code]).toEqual([400, 'BAD_CODE'])
    expect((await admin.post(`/admin/orders/${body.number}/status`, { status: 'TERMINEE' })).body.error.code).toBe('BAD_CODE')
    const ok = await admin.post(`/admin/orders/${body.number}/status`, { status: 'TERMINEE', code: body.code })
    expect([ok.status, ok.body.status]).toEqual([200, 'TERMINEE'])
  })
  it('compte les précommandes en attente pour le menu admin', async () => {
    const before = (await admin.get('/admin/orders/pending')).body.count
    await (await client()).post('/account/orders', delivery([{ productId: foulard.id, quantity: 1 }]))
    expect((await admin.get('/admin/orders/pending')).body.count).toBe(before + 1)
    expect((await (await client()).get('/admin/orders/pending')).status).toBe(403)
  })
  it('retrouve une précommande par nom complet, sans les accents', async () => {
    const b = await browser()
    await b.post('/auth/register', { firstName: 'Aïcha', lastName: 'Koné', whatsapp: '0799999901', residence: 'Cocody', password: PASSWORD })
    const { body } = await b.post('/account/orders', delivery([{ productId: foulard.id, quantity: 1 }]))
    for (const q of ['Aïcha Koné', 'kone aicha', 'aicha', body.number]) {
      const r = await admin.get(`/admin/orders?q=${encodeURIComponent(q)}`)
      expect(r.body.items.map((o: { number: string }) => o.number)).toEqual([body.number])
    }
    expect((await admin.get('/admin/orders?q=aicha%20traore')).body.total).toBe(0)
  })
  it('garde le statut enregistré quand une notification échoue', async () => {
    const c = await client()
    const { body } = await c.post('/account/orders', delivery([{ productId: foulard.id, quantity: 1 }]))
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = vi.spyOn(notifications, 'notifyStatus').mockRejectedValue(new Error('panne'))
    try {
      const r = await admin.post(`/admin/orders/${body.number}/status`, { status: 'CONFIRMEE' })
      expect([r.status, r.body.status]).toEqual([200, 'CONFIRMEE'])
      expect(broken).toHaveBeenCalled()
    } finally { broken.mockRestore(); quiet.mockRestore() }
  })
  it('cache la précommande d’une autre cliente', async () => {
    const [a, b] = [await client(), await client()]
    const { body } = await a.post('/account/orders', delivery([{ productId: foulard.id, quantity: 1 }]))
    expect((await b.get(`/account/orders/${body.number}`)).status).toBe(404)
    expect((await b.post(`/account/orders/${body.number}/cancel`)).status).toBe(404)
  })
  it('prépare un message WhatsApp court, avec le lien du bon en photo', async () => {
    await admin.put('/admin/shop', { whatsapp: '+2250100000009' })
    const c = await client()
    const r = await c.post('/account/orders', delivery([{ productId: robe.id, quantity: 2, size: 'M' }], { note: 'Merci' }))
    const url = new URL(r.body.whatsappUrl)
    const text = url.searchParams.get('text')!
    expect(url.pathname).toBe('/2250100000009')
    for (const part of [r.body.number, 'Test Cliente', '/bon/', '30 000 FCFA', 'Livraison']) expect(text).toContain(part)
    // Le détail est sur le bon : le texte reste court, et le lien du bon vient en tête pour son aperçu.
    expect(text).not.toContain('Robe Été')
    expect(text.split('\n')[1]).toMatch(/\/bon\/[a-f0-9]+$/)
  })
  it('envoie elle-même le bon en photo, sans lien, quand l’API de Meta est réglée', async () => {
    await admin.put('/admin/shop', { whatsapp: '+2250100000009' })
    const c = await client()
    const order = () => c.post('/account/orders', delivery([{ productId: robe.id, quantity: 1, size: 'M' }]))
    const calls: { url: string; body: any }[] = []
    let ok = true
    const meta = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      calls.push({ url: String(url), body: init!.body })
      return ok ? Response.json({ id: 'photo-1' }) : Response.json({ error: { message: 'refusé', code: 132001 } }, { status: 400 })
    })
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      Object.assign(env, { WHATSAPP_TOKEN: 'jeton', WHATSAPP_PHONE_ID: '123' })
      // Sans modèle approuvé, Meta accepte sans livrer : rien ne part, la cliente garde son bouton.
      expect((await order()).body.whatsappSentAt).toBeNull()
      expect(calls).toHaveLength(0)

      env.WHATSAPP_TEMPLATE = 'nouvelle_precommande'
      const sent = await order()
      expect(sent.body.whatsappSentAt).toBeTruthy()
      expect(calls.map((x) => x.url.split('/').pop())).toEqual(['media', 'messages'])
      const photo = calls[0].body.get('file') as Blob
      expect([photo.type, photo.size > 1000]).toEqual(['image/jpeg', true])
      const message = JSON.parse(calls[1].body)
      expect(message).toMatchObject({ to: '+2250100000009', type: 'template', template: { name: 'nouvelle_precommande' } })
      expect(message.template.components[0].parameters[0]).toEqual({ type: 'image', image: { id: 'photo-1' } })
      expect(message.template.components[1].parameters).toHaveLength(4)
      expect(calls[1].body).not.toContain('/bon/')

      // Meta en panne : la précommande est gardée, et la cliente peut l'envoyer elle-même.
      ok = false
      const kept = await order()
      expect([kept.status, kept.body.whatsappSentAt]).toEqual([201, null])
      expect(kept.body.whatsappUrl).toContain('wa.me')
    } finally { Object.assign(env, { WHATSAPP_TOKEN: '', WHATSAPP_PHONE_ID: '', WHATSAPP_TEMPLATE: '' }); meta.mockRestore(); quiet.mockRestore() }
  })
})

describe('compte', () => {
  it('change le numéro WhatsApp avec le mot de passe, sans prendre celui d’une autre', async () => {
    const c = await client()
    expect((await c.patch('/account/phone', { whatsapp: '0788888803', password: 'mauvais' })).body.error.code).toBe('WRONG_PASSWORD')
    expect((await c.patch('/account/phone', { whatsapp: '01 00 00 00 00', password: PASSWORD })).body.error.code).toBe('WHATSAPP_TAKEN')
    const ok = await c.patch('/account/phone', { whatsapp: '07 88 88 88 03', password: PASSWORD })
    expect([ok.status, ok.body.user.whatsapp]).toEqual([200, '+2250788888803'])
    expect((await (await browser()).post('/auth/login', { whatsapp: '0788888803', password: PASSWORD })).status).toBe(200)
  })
})

describe('témoignages', () => {
  it('viennent des clientes, et l’admin choisit ceux qui s’affichent', async () => {
    const c = await client()
    const review = { rating: 5, text: 'Très belle robe' }
    // Toute cliente inscrite peut écrire, sans précommande terminée ; le compte de la boutique, non.
    expect((await c.get('/account/testimonial')).body).toMatchObject({ allowed: true, reason: null, mine: [] })
    expect((await admin.post('/account/testimonial', review)).body.error.code).toBe('REVIEW_NOT_ALLOWED')
    const before = (await admin.get('/admin/testimonials/pending')).body.count
    expect((await c.post('/account/testimonial', review)).status).toBe(201)
    // Le compteur de l'onglet Témoignages augmente, et l'admin est prévenu.
    expect((await admin.get('/admin/testimonials/pending')).body.count).toBe(before + 1)
    expect((await c.get('/admin/testimonials/pending')).status).toBe(403)
    expect((await admin.get('/account/notifications')).body.items[0]).toMatchObject({ type: 'REVIEW', title: 'Nouvel avis à relire', message: 'Test, 5/5' })
    expect((await c.get('/account/testimonial')).body).toMatchObject({ allowed: false, reason: 'PENDING', mine: [{ text: review.text, status: 'EN_ATTENTE' }] })
    expect((await c.post('/account/testimonial', review)).body.error.code).toBe('REVIEW_PENDING')
    expect((await (await client()).get('/account/testimonial')).body.mine).toEqual([])
    expect((await admin.post('/admin/testimonials', { ...review, firstName: 'Inventée', consent: true })).status).toBe(404)

    const shown = async () => (await c.get('/home')).body.testimonials.map((x: { text: string }) => x.text)
    const [mine] = (await admin.get('/admin/testimonials')).body
    expect(mine).toMatchObject({ text: review.text, status: 'EN_ATTENTE' })
    expect(await shown()).not.toContain(review.text)
    expect((await c.patch(`/admin/testimonials/${mine.id}`, { status: 'PUBLIE' })).status).toBe(403)
    await admin.patch(`/admin/testimonials/${mine.id}`, { status: 'PUBLIE' })
    expect(await shown()).toContain(review.text)
    await admin.patch(`/admin/testimonials/${mine.id}`, { status: 'REFUSE' })
    expect(await shown()).not.toContain(review.text)
  })
})

describe('messages de la boutique', () => {
  it('peuvent porter une photo, venue du téléversement de la boutique', async () => {
    const c = await client()
    await c.patch('/account/preferences', { prefPromo: true })
    const image = await upload(admin)
    const msg = { title: 'Nouvelle collection', message: 'Venez voir nos robes', link: '/catalogue' }
    expect((await admin.post('/admin/promo', { ...msg, image: 'https://ailleurs.com/x.jpg' })).status).toBe(400)
    expect((await admin.post('/admin/promo', { ...msg, image: '/uploads/inconnue' })).body.error.code).toBe('IMAGE_MISSING')
    expect((await admin.post('/admin/promo', { ...msg, image })).status).toBe(200)
    expect((await c.get('/account/notifications')).body.items[0]).toMatchObject({ type: 'PROMO', title: msg.title, image })
    expect((await admin.post('/admin/promo', msg)).status).toBe(200)
    expect((await c.get('/account/notifications')).body.items[0]).toMatchObject({ title: msg.title, image: null })
  })
})

describe('pages', () => {
  it('une adresse inconnue répond 404, une page du site 200', async () => {
    const built = (await request(app).get('/catalogue')).status !== 503
    if (!built) return // site pas construit : rien à vérifier
    for (const url of ['/', '/catalogue', '/panier', '/compte/profil', '/compte/precommandes/PC-2026-0001', '/admin/precommandes', '/precommande/PC-2026-0001'])
      expect((await request(app).get(url)).status, url).toBe(200)
    for (const url of ['/nimporte-quoi', '/compte/rien', '/article/absent']) expect((await request(app).get(url)).status, url).toBe(404)
  })
})

describe('accès', () => {
  it('bloque un numéro après 5 échecs, même avec le bon mot de passe ensuite', async () => {
    const whatsapp = '0788888801'
    await prisma.user.create({ data: { firstName: 'Bloc', lastName: 'Test', whatsapp: '+225' + whatsapp, passwordHash: await hashPassword(PASSWORD) } })
    const b = await browser()
    for (let i = 0; i < 5; i++) expect((await b.post('/auth/login', { whatsapp, password: 'mauvais-mot' })).body.error.code).toBe('BAD_CREDENTIALS')
    expect((await b.post('/auth/login', { whatsapp, password: PASSWORD })).status).toBe(429)
    // Une autre visiteuse, depuis un autre navigateur, est bloquée de la même façon.
    expect((await (await browser()).post('/auth/login', { whatsapp, password: PASSWORD })).status).toBe(429)
  })
  it('ne garde qu’un appareil connecté à la fois', async () => {
    const whatsapp = '0788888802'
    const u = await prisma.user.create({ data: { firstName: 'Un', lastName: 'Appareil', whatsapp: '+225' + whatsapp, passwordHash: await hashPassword(PASSWORD) } })
    const phone = await browser(), laptop = await browser()
    expect((await phone.post('/auth/login', { whatsapp, password: PASSWORD })).status).toBe(200)
    await prisma.pushSubscription.create({ data: { userId: u.id, endpoint: 'https://fcm.googleapis.com/fcm/send/ancien', p256dh: 'k', auth: 'a' } })
    expect((await phone.get('/account/orders')).status).toBe(200)

    expect((await laptop.post('/auth/login', { whatsapp, password: PASSWORD })).status).toBe(200)
    expect((await laptop.get('/account/orders')).status).toBe(200)
    const r = await phone.get('/account/orders')
    expect(r.status).toBe(401)
    expect(r.body.error.code).toBe('SESSION_REPLACED')
    // L'ancien appareil ne reçoit plus les notifications téléphone du compte.
    expect(await prisma.pushSubscription.count({ where: { userId: u.id } })).toBe(0)
    // Le cookie périmé a été effacé : la page suivante le montre simplement déconnecté.
    expect((await phone.get('/auth/me')).body).toEqual({ user: null, replaced: false })
  })
  it('exige 12 caractères pour le mot de passe de la boutique', async () => {
    const r = await admin.post('/auth/password', { current: PASSWORD, password: 'court-8c' })
    expect(r.status).toBe(400)
    expect(r.body.error).toMatchObject({ code: 'PASSWORD_ADMIN', details: { min: 12 } })
  })
  it('refuse l’admin à une cliente et à une visiteuse', async () => {
    const c = await client(), guest = await browser()
    for (const url of ['/admin/stats', '/admin/orders', '/admin/clients', '/admin/products', '/admin/testimonials']) {
      expect((await c.get(url)).status).toBe(403)
      expect((await guest.get(url)).status).toBe(401)
    }
    expect((await c.post('/admin/products', {})).status).toBe(403)
  })
  it('n’accepte pas un rôle envoyé à l’inscription', async () => {
    const b = await browser()
    const r = await b.post('/auth/register', { firstName: 'X', lastName: 'Y', whatsapp: '0788888888', residence: 'Z', password: PASSWORD, role: 'ADMIN' })
    expect(r.body.user.role).toBe('CLIENT')
  })
  it('refuse une écriture sans jeton CSRF', async () => {
    expect((await request(app).post('/api/auth/login').send({ whatsapp: '0700000001', password: PASSWORD })).body.error.code).toBe('CSRF')
  })
  it('répond 400, et non 500, à une requête mal formée', async () => {
    expect((await request(app).get('/%E0%A4%A')).status).toBe(400)
    const r = await admin.agent.post('/api/admin/uploads').set('X-CSRF-Token', admin.csrf).attach('autre', Buffer.from('x'), 'a.jpg')
    expect(r.status).toBe(400)
  })
  it('ne sert le lien de mot de passe qu’une fois', async () => {
    const c = await client()
    const me = (await c.get('/auth/me')).body.user
    const { link } = (await admin.post(`/admin/clients/${me.id}/reset-link`)).body
    const token = link.split('/').pop()
    const b = await browser()
    expect((await b.post(`/auth/reset/${token}`, { password: 'nouveau-passe-9' })).status).toBe(200)
    expect((await b.post(`/auth/reset/${token}`, { password: 'encore-un-passe-9' })).status).toBe(410)
    expect((await c.get('/auth/me')).body.user).toBeNull()
  })
})

describe('catalogue', () => {
  it('limite un article à 3 photos', async () => {
    const images = await Promise.all([1, 2, 3, 4].map(() => upload(admin)))
    const body = { name: 'Quatre photos', price: 1000, categoryId: category }
    expect((await admin.post('/admin/products', { ...body, images })).body.error.details).toEqual({ images: 'images' })
    expect((await admin.post('/admin/products', { ...body, images: [] })).status).toBe(400)
    expect((await admin.post('/admin/products', { ...body, images: images.slice(0, 3) })).status).toBe(201)
  })
  it('lit le vrai type du fichier envoyé', async () => {
    const r = await admin.agent.post('/api/admin/uploads').set('X-CSRF-Token', admin.csrf).attach('image', Buffer.from('<svg onload="x"/>'), 'photo.jpg')
    expect(r.body.error.code).toBe('IMAGE_TYPE')
  })
  it('archive un article précommandé et garde l’historique', async () => {
    const p = (await admin.post('/admin/products', { name: 'Éphémère', price: 9000, categoryId: category, images: [await upload(admin)] })).body
    const c = await client()
    const o = (await c.post('/account/orders', delivery([{ productId: p.id, quantity: 1 }]))).body
    expect((await admin.del(`/admin/products/${p.id}`)).body).toEqual({ archived: true })
    expect((await c.get(`/products/${p.slug}`)).status).toBe(404)
    expect((await c.get(`/account/orders/${o.number}`)).body.items[0]).toMatchObject({ name: 'Éphémère', price: 9000 })
  })
  it('demande une catégorie de remplacement', async () => {
    const other = (await admin.post('/admin/categories', { name: 'Temporaire' })).body.id
    const p = (await admin.post('/admin/products', { name: 'À déplacer', price: 500, categoryId: other, images: [await upload(admin)] })).body
    expect((await admin.del(`/admin/categories/${other}`)).body.error.code).toBe('CATEGORY_REPLACEMENT')
    expect((await admin.del(`/admin/categories/${other}`, { replacementId: category })).status).toBe(200)
    expect((await prisma.product.findUnique({ where: { id: p.id } }))!.categoryId).toBe(category)
  })
  it('supprime une catégorie qui ne contient que des articles archivés, et garde son adresse au renommage', async () => {
    const cat = (await admin.post('/admin/categories', { name: 'Ancienne' })).body
    const p = (await admin.post('/admin/products', { name: 'Vieux modèle', price: 1000, categoryId: cat.id, images: [await upload(admin)] })).body
    const c = await client()
    await c.post('/account/orders', delivery([{ productId: p.id, quantity: 1 }]))
    expect((await admin.del(`/admin/products/${p.id}`)).body.archived).toBe(true)
    expect((await admin.put(`/admin/categories/${cat.id}`, { name: 'Renommée' })).body.slug).toBe(cat.slug)
    expect((await admin.del(`/admin/categories/${cat.id}`)).status).toBeLessThan(300)
    expect((await prisma.product.findUnique({ where: { id: p.id } }))!.archived).toBe(true)
  })
  it('rend les favoris encore proposés, dans l’ordre demandé', async () => {
    const guest = await browser()
    const r = await guest.get(`/selection?ids=${foulard.id},999999,${robe.id}`)
    expect(r.body.map((p: { id: number }) => p.id)).toEqual([foulard.id, robe.id])
    expect((await guest.get('/selection?ids=1;DROP')).status).toBe(400)
  })
  it('enregistre le guide des tailles et refuse une mesure illisible', async () => {
    const row = { size: 'M', bust: '88 - 92', waist: '70', hips: '' }
    const r = await admin.put('/admin/shop', { sizeGuide: [row] })
    expect(r.body.sizeGuide).toEqual([{ ...row, bust: '88-92' }])
    expect((await admin.put('/admin/shop', { sizeGuide: [{ ...row, bust: 'grand' }] })).status).toBe(400)
  })
  it.skipIf(!existsSync('../client/dist/index.html'))('joint la fiche Google à la page d’un article', async () => {
    const r = await request(app).get(`/article/${robe.slug}`)
    expect(r.text).toContain('"priceCurrency":"XOF"')
  })
  it('trouve un article sans les accents', async () => {
    const r = await admin.get('/products?q=ete&size=M&min=10000&max=20000')
    expect(r.body.items.map((p: { name: string }) => p.name)).toEqual(['Robe Été'])
  })
})

describe('rappels de retrait', () => {
  it('prévient la cliente et l’admin la veille puis le jour même, une seule fois chacun', async () => {
    const c = await client()
    const me = (await c.get('/auth/me')).body.user.id as number
    const { number } = (await c.post('/account/orders', delivery([{ productId: foulard.id, quantity: 1 }]))).body
    const pickupAt = new Date('2099-03-12T15:30:00.000Z')
    await prisma.order.update({ where: { number }, data: { mode: 'RETRAIT', address: null, pickupAt } })
    const count = (userId: number) => prisma.notification.count({ where: { userId, type: 'REMINDER', link: { contains: number } } })
    const adminId = (await prisma.user.findFirstOrThrow({ where: { role: 'ADMIN' } })).id

    expect(await sendReminders(new Date('2099-03-11T09:00:00.000Z'))).toBe(0) // trop tôt
    await sendReminders(new Date('2099-03-11T10:05:00.000Z')) // la veille
    expect(await count(me)).toBe(1)
    expect(await count(adminId)).toBe(1)
    expect((await prisma.notification.findFirstOrThrow({ where: { userId: me, type: 'REMINDER' } })).message).toContain('demain à 15:30')
    await sendReminders(new Date('2099-03-11T18:00:00.000Z')) // pas de doublon
    expect(await count(me)).toBe(1)
    await sendReminders(new Date('2099-03-12T08:00:00.000Z')) // le jour même
    await sendReminders(new Date('2099-03-12T09:00:00.000Z'))
    expect(await count(me)).toBe(2)
    expect(await count(adminId)).toBe(2)
  })
  it('ne rappelle ni une précommande annulée ni un retrait passé', async () => {
    const at = new Date('2099-05-10T12:00:00.000Z')
    expect(reminderTimes(at)).toEqual({ eve: new Date('2099-05-09T10:00:00.000Z'), day: new Date('2099-05-10T08:00:00.000Z') })
    // Retrait tôt le matin : le rappel du jour arrive une heure avant.
    expect(reminderTimes(new Date('2099-05-10T08:30:00.000Z')).day).toEqual(new Date('2099-05-10T07:30:00.000Z'))
    const c = await client()
    const { number } = (await c.post('/account/orders', delivery([{ productId: foulard.id, quantity: 1 }]))).body
    await prisma.order.update({ where: { number }, data: { mode: 'RETRAIT', pickupAt: at, status: 'ANNULEE' } })
    await sendReminders(new Date('2099-05-10T09:00:00.000Z'))
    await prisma.order.update({ where: { number }, data: { status: 'CONFIRMEE' } })
    await sendReminders(new Date('2099-05-10T13:00:00.000Z'))
    expect(await prisma.notification.count({ where: { type: 'REMINDER', link: { contains: number } } })).toBe(0)
  })
})

it('compte les statistiques à partir de la base', async () => {
  const s = await getStats('30d', 'month')
  const live = await prisma.order.findMany({ where: { status: { not: 'ANNULEE' } } })
  expect(s.orders).toBe(live.length)
  expect(s.ordersValue).toBe(live.reduce((t, o) => t + o.total, 0))
  expect(s.series.reduce((t, d) => t + d.count, 0)).toBe(live.length)
  expect(s.weekdays.reduce((t, d) => t + d.count, 0)).toBe(live.length)
  expect(s.series).toHaveLength(30)
})
it('normalise les numéros et les montants', () => {
  expect(normalizeWhatsapp('07 01 02 03 04')).toBe('+2250701020304')
  expect(normalizeWhatsapp('00225 0701020304')).toBe('+2250701020304')
  expect(normalizeWhatsapp('+33612345678')).toBe('+33612345678')
  expect(normalizeWhatsapp('0701')).toBeNull()
  expect(formatFcfa(1500000)).toBe('1 500 000 FCFA')
})
