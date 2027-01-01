import { z } from 'zod'
import { LOCALES, MAX_IMAGES, MAX_PREP_DAYS, MODES, ORDER_STATUSES } from '../lib/domain'
import { normalizeWhatsapp } from '../lib/text'

const text = (max: number) => z.string().trim().max(max)
const required = (max: number) => z.string().trim().min(1, 'required').max(max)
export const whatsapp = z.string().max(30).transform((v, ctx) => {
  const n = normalizeWhatsapp(v)
  if (!n) ctx.addIssue({ code: 'custom', message: 'whatsapp' })
  return n ?? ''
})
// bcrypt ignore ce qui dépasse 72 octets.
const password = z.string().min(8, 'password').refine((v) => Buffer.byteLength(v) <= 72, 'passwordLong')
const httpUrl = z.string().trim().max(500).refine((v) => /^https?:\/\/[^\s]+$/.test(v), 'url')
const nullable = <T extends z.ZodType>(s: T) => z.preprocess((v) => (v === '' || v === undefined ? null : v), s.nullable())
const color = nullable(z.string().regex(/^#[0-9a-f]{6}$/i, 'color'))
const upload = z.string().regex(/^\/uploads\/[a-z0-9-]+$/, 'image')
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
export const idParam = z.object({ id: z.coerce.number().int().positive() })

export const registerSchema = z.object({
  lastName: required(60), firstName: required(60), whatsapp, residence: required(120), password,
  locale: z.enum(LOCALES).default('fr'), prefPromo: z.boolean().default(false),
})
export const loginSchema = z.object({ whatsapp, password: z.string().min(1).max(200) })
export const profileSchema = z.object({ lastName: required(60), firstName: required(60), residence: text(120) })
/** Le numéro sert à se connecter : il change seulement avec le mot de passe. */
export const phoneSchema = z.object({ whatsapp, password: z.string().min(1).max(200) })
export const prefsSchema = z.object({
  prefStatus: z.boolean(), prefNew: z.boolean(), prefPromo: z.boolean(), locale: z.enum(LOCALES),
}).partial()
export const changePasswordSchema = z.object({ current: z.string().min(1).max(200), password })
export const resetSchema = z.object({ password })

export const productQuery = z.object({
  q: text(80).optional(), category: text(80).optional(), size: text(20).optional(),
  min: z.coerce.number().int().min(0).optional(), max: z.coerce.number().int().min(0).optional(),
  sort: z.enum(['new', 'price-asc', 'price-desc']).default('new'),
  page: z.coerce.number().int().min(1).default(1),
})

const line = z.object({
  productId: z.number().int().positive(), quantity: z.number().int().min(1).max(20), size: nullable(text(20)).optional(),
})
/** Identifiants gardés sur l'appareil de la visiteuse (favoris). */
export const selectionQuery = z.object({
  ids: z.string().max(600).regex(/^\d{1,9}(,\d{1,9})*$/).transform((v) => [...new Set(v.split(',').map(Number))].slice(0, 60)),
})
export const quoteSchema = z.object({ items: z.array(line).max(50) })
export const orderSchema = z.object({
  idempotencyKey: z.uuid(),
  items: z.array(line).min(1, 'cart').max(50),
  mode: z.enum(MODES),
  pickupDate: z.iso.date().optional(), pickupTime: time.optional(),
  address: text(400).optional(), note: text(500).optional(),
}).superRefine((o, ctx) => {
  if (o.mode === 'RETRAIT') {
    if (!o.pickupDate) ctx.addIssue({ code: 'custom', path: ['pickupDate'], message: 'required' })
    if (!o.pickupTime) ctx.addIssue({ code: 'custom', path: ['pickupTime'], message: 'required' })
  } else if (!o.address) ctx.addIssue({ code: 'custom', path: ['address'], message: 'required' })
})

export const productSchema = z.object({
  name: required(100), description: text(2000).default(''), price: z.number().int().min(1, 'price').max(100_000_000),
  categoryId: z.number().int().positive(), sizes: z.array(required(20).regex(/^[^,]+$/)).max(20).default([]),
  images: z.array(upload).min(1, 'images').max(MAX_IMAGES, 'images'),
  prepDays: z.number().int().min(1, 'prepDays').max(MAX_PREP_DAYS, 'prepDays').nullable().default(null),
  active: z.boolean().default(true), featured: z.boolean().default(false),
})
export const productPatch = z.object({ active: z.boolean(), featured: z.boolean() }).partial()
export const categorySchema = z.object({ name: required(60), image: nullable(upload).optional() })
export const reorderSchema = z.object({ ids: z.array(z.number().int().positive()).max(200) })
export const deleteCategorySchema = z.object({ replacementId: z.coerce.number().int().positive().optional() })

export const adminOrderQuery = z.object({
  status: z.enum(ORDER_STATUSES).optional(), mode: z.enum(MODES).optional(), q: text(80).optional(),
  from: z.iso.date().optional(), to: z.iso.date().optional(), page: z.coerce.number().int().min(1).default(1),
})
export const statusSchema = z.object({ status: z.enum(ORDER_STATUSES), code: z.string().trim().regex(/^\d{4}$/, 'code').optional() })
export const statsQuery = z.object({ range: z.enum(['7d', '30d', '12m']).default('30d'), top: z.enum(['week', 'month']).default('month') })

export const testimonialSchema = z.object({ text: required(600), rating: z.number().int().min(1).max(5) })
export const testimonialStatus = z.object({ status: z.enum(['PUBLIE', 'REFUSE', 'EN_ATTENTE']) })

const slot = z.object({ open: time, close: time }).refine((s) => s.open < s.close, 'hours').nullable()
/** Tour en centimètres : « 88 » ou « 84-88 ». */
const measure = z.string().trim().regex(/^(\d{2,3}(\s?-\s?\d{2,3})?)?$/, 'measure').transform((v) => v.replace(/\s/g, ''))
export const shopSchema = z.object({
  name: nullable(text(60)), logo: nullable(upload), slogan: nullable(text(120)), about: nullable(text(3000)),
  photos: z.array(upload).max(6), address: nullable(text(300)), mapUrl: nullable(httpUrl),
  hours: z.object({ 0: slot, 1: slot, 2: slot, 3: slot, 4: slot, 5: slot, 6: slot }), hoursSet: z.boolean(),
  whatsapp: z.preprocess((v) => (v === '' ? null : v), whatsapp.nullable()),
  socials: z.array(z.object({ label: required(30), url: httpUrl })).max(6),
  sizeGuide: z.array(z.object({ size: required(20), bust: measure, waist: measure, hips: measure })).max(20),
  siteColor: color, buttonColor: color,
}).partial()
export const promoSchema = z.object({ title: required(60), message: required(240), link: nullable(z.string().regex(/^\/(?!\/)[\w\-/?=&%]*$/, 'link')).optional(), image: nullable(upload).optional() })

const pushHost = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/
export const subscriptionSchema = z.object({
  // Seuls les services de notification des navigateurs sont acceptés : le serveur n'appelle pas une adresse quelconque.
  endpoint: z.url().max(1000).refine((v) => { const u = new URL(v); return u.protocol === 'https:' && pushHost.test(u.hostname) }, 'endpoint'),
  keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
})
