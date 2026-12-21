// Données de démonstration. « add » les ajoute, « clear » les supprime sans toucher aux vraies données.
import { randomBytes, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { DEFAULT_HOURS, type OrderStatus } from '../src/lib/domain'
import { prisma } from '../src/lib/prisma'
import { normalizeText } from '../src/lib/text'
import { packSizes, uniqueSlug } from '../src/services/catalog'
import { cleanupImages, saveImage } from '../src/services/images'
import { hashPassword } from '../src/services/users'
import { CATEGORIES, CLIENTS, PLACES, PREP_DAYS, PRODUCTS, SHOP_PHOTOS } from './demo-data'

// Suite pseudo-aléatoire fixe : la démonstration est la même à chaque lancement.
let seed = 20261221
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
const pick = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)]
const photo = async (id: string) => saveImage(await readFile(`prisma/demo-photos/${id}.jpg`), `demo-${id}`)
const STEPS: OrderStatus[] = ['EN_ATTENTE', 'CONFIRMEE', 'PRETE', 'TERMINEE']

async function add() {
  if (await prisma.product.count({ where: { isDemo: true } })) return console.log('Les données de démonstration sont déjà là.')
  const ids = [...new Set([...PRODUCTS.flatMap((p) => p.photos), ...SHOP_PHOTOS])]
  const urls = new Map<string, string>()
  for (let i = 0; i < ids.length; i += 4) await Promise.all(ids.slice(i, i + 4).map(async (id) => urls.set(id, await photo(id))))

  const start = await prisma.category.count()
  const categories = new Map<string, number>()
  for (const [i, c] of CATEGORIES.entries()) {
    const row = (await prisma.category.findUnique({ where: { name: c.name } }))
      ?? (await prisma.category.create({ data: { name: c.name, slug: await uniqueSlug('category', c.name), image: urls.get(c.photo), position: start + i, isDemo: true } }))
    categories.set(c.name, row.id)
  }
  const products: { id: number; name: string; slug: string; price: number; sizes: string[]; image: string }[] = []
  const now = Date.now()
  const freeFeatured = !(await prisma.product.count({ where: { featured: true } }))
  for (const [i, p] of PRODUCTS.entries()) {
    const images = p.photos.map((id) => urls.get(id)!)
    const row = await prisma.product.create({
      data: {
        name: p.name, slug: await uniqueSlug('product', p.name), description: p.description, price: p.price, categoryId: categories.get(p.category)!,
        sizes: packSizes(p.sizes), prepDays: PREP_DAYS[p.category] ?? null, searchText: normalizeText(`${p.name} ${p.category} ${p.description}`), featured: freeFeatured && !!p.featured,
        announced: true, isDemo: true, createdAt: new Date(now - (((i + 9) * 7) % PRODUCTS.length) * 2 * 864e5),
        images: { create: images.map((url, position) => ({ url, position })) },
      },
    })
    products.push({ id: row.id, name: row.name, slug: row.slug, price: row.price, sizes: p.sizes, image: images[0] })
  }

  // Comptes sans mot de passe utilisable et numéros volontairement impossibles (+225 00…).
  const passwordHash = await hashPassword(randomBytes(24).toString('hex'))
  const clients = []
  for (const [i, firstName] of CLIENTS.entries())
    clients.push(await prisma.user.create({
      data: {
        firstName, lastName: '(démo)', whatsapp: `+22500000001${String(i).padStart(2, '0')}`, residence: PLACES[i % PLACES.length], passwordHash,
        isDemo: true, prefPromo: i % 3 === 0, createdAt: new Date(now - (360 - i * 24) * 864e5),
      },
    }))

  let n = 0
  for (let day = 360; day >= 0; day--) {
    const date = new Date(now - day * 864e5)
    const ymd = [date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()] as const
    const wd = date.getUTCDay()
    const weight = (wd === 6 ? 1.1 : wd === 5 ? 0.8 : wd === 0 ? 0.25 : 0.45) * (1.25 - day / 420)
    const count = Math.floor(weight + rnd())
    for (let k = 0; k < count; k++) {
      const createdAt = new Date(Math.min(now - 60_000, Date.UTC(...ymd, 8 + Math.floor(rnd() * 12), Math.floor(rnd() * 60))))
      const known = clients.filter((c) => c.createdAt <= createdAt)
      const user = pick(known.length ? known : [clients[0]])
      // Certains articles plaisent plus que d'autres.
      const chosen = [...new Set(Array.from({ length: rnd() < 0.3 ? 2 : 1 }, () => products[Math.floor(rnd() ** 1.8 * products.length)]))]
      const items = chosen.map((p) => ({
        productId: p.id, quantity: rnd() < 0.15 ? 2 : 1, size: p.sizes.length ? pick(p.sizes) : null, name: p.name, price: p.price, image: p.image, slug: p.slug,
      }))
      const status: OrderStatus = rnd() < 0.08 ? 'ANNULEE' : day <= 2 ? 'EN_ATTENTE' : day <= 6 ? pick(STEPS.slice(0, 3)) : 'TERMINEE'
      const path = status === 'ANNULEE' ? (['EN_ATTENTE', 'ANNULEE'] as const) : STEPS.slice(0, STEPS.indexOf(status) + 1)
      const pickup = rnd() < 0.62
      let at = new Date(Date.UTC(ymd[0], ymd[1], ymd[2] + 4, 10 + Math.floor(rnd() * 8)))
      if (!DEFAULT_HOURS[String(at.getUTCDay())]) at = new Date(at.getTime() + 864e5)
      await prisma.order.create({
        data: {
          number: `DEMO-${String(++n).padStart(4, '0')}`, idempotencyKey: randomUUID(), userId: user.id, mode: pickup ? 'RETRAIT' : 'LIVRAISON',
          pickupAt: pickup ? at : null, address: pickup ? null : `${user.residence}, adresse de démonstration`,
          total: items.reduce((s, i) => s + i.price * i.quantity, 0), status, isDemo: true, createdAt, items: { create: items },
          history: { create: path.map((s, i) => ({ status: s, author: i ? 'ADMIN' : 'CLIENT', createdAt: new Date(Math.min(now, createdAt.getTime() + i * 20 * 3600_000)) })) },
        },
      })
    }
  }
  const shop = await prisma.shopSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} })
  if (shop.photos === '[]') await prisma.shopSettings.update({ where: { id: 1 }, data: { photos: JSON.stringify(SHOP_PHOTOS.map((id) => urls.get(id))) } })
  console.log(`Démonstration ajoutée : ${products.length} articles, ${clients.length} clientes, ${n} précommandes.`)
}

async function clear() {
  const used = (await prisma.productImage.findMany({ where: { product: { isDemo: true } } })).map((i) => i.url)
  const catImages = (await prisma.category.findMany({ where: { isDemo: true } })).map((c) => c.image)
  const orders = await prisma.order.deleteMany({ where: { isDemo: true } })
  await prisma.user.deleteMany({ where: { isDemo: true, orders: { none: {} } } })
  // Un article de démonstration précommandé pour de vrai est archivé, comme les autres.
  await prisma.product.updateMany({ where: { isDemo: true, orderItems: { some: {} } }, data: { archived: true, active: false, featured: false } })
  const products = await prisma.product.deleteMany({ where: { isDemo: true, orderItems: { none: {} } } })
  await prisma.category.deleteMany({ where: { isDemo: true, products: { none: {} } } })
  const shop = await prisma.shopSettings.findUnique({ where: { id: 1 } })
  const photos = JSON.parse(shop?.photos ?? '[]') as string[]
  const kept = photos.filter((p) => !p.startsWith('/uploads/demo-'))
  if (kept.length !== photos.length) await prisma.shopSettings.update({ where: { id: 1 }, data: { photos: JSON.stringify(kept) } })
  await cleanupImages([...used, ...catImages, ...photos.filter((p) => !kept.includes(p))])
  console.log(`Démonstration supprimée : ${products.count} articles, ${orders.count} précommandes.`)
}

const action = process.argv[2]
if (action === 'add') await add()
else if (action === 'clear') await clear()
else console.log('Utilisation : npm run demo:add ou npm run demo:clear')
await prisma.$disconnect()
