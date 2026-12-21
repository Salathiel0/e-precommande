import type { z } from 'zod'
import type { Prisma } from '../../generated/prisma/client'
import { MAX_FEATURED } from '../lib/domain'
import { AppError, notFound } from '../lib/errors'
import { prisma } from '../lib/prisma'
import { normalizeText, slugify } from '../lib/text'
import type { productPatch, productQuery, productSchema } from '../schemas'
import { assertImages, cleanupImages } from './images'
import { notifyNewProduct } from './notifications'

const include = { images: { orderBy: { position: 'asc' } }, category: true } satisfies Prisma.ProductInclude
type Row = Prisma.ProductGetPayload<{ include: typeof include }>
const VISIBLE = { active: true, archived: false }

export const packSizes = (s: string[]) => (s.length ? `,${[...new Set(s)].join(',')},` : '')
const unpackSizes = (s: string) => s.split(',').filter(Boolean)
const presentProduct = (p: Row) => ({
  id: p.id, name: p.name, slug: p.slug, description: p.description, price: p.price, sizes: unpackSizes(p.sizes),
  images: p.images.map((i) => i.url), category: { id: p.category.id, name: p.category.name, slug: p.category.slug },
  prepDays: p.prepDays, featured: p.featured, active: p.active, archived: p.archived, createdAt: p.createdAt,
})

export async function listCategories() {
  const rows = await prisma.category.findMany({
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
    include: { _count: { select: { products: { where: VISIBLE } } } },
  })
  return rows.map((c) => ({ id: c.id, name: c.name, slug: c.slug, image: c.image, position: c.position, count: c._count.products }))
}

const ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL']
const sortSizes = (s: string[]) => s.sort((a, b) => {
  const [x, y] = [ORDER.indexOf(a), ORDER.indexOf(b)]
  return x >= 0 && y >= 0 ? x - y : x >= 0 ? -1 : y >= 0 ? 1 : a.localeCompare(b, 'fr', { numeric: true })
})

const PAGE = 12
export async function listProducts(q: z.output<typeof productQuery>) {
  const words = q.q ? normalizeText(q.q).split(/\s+/).filter(Boolean) : []
  const base: Prisma.ProductWhereInput = {
    ...VISIBLE,
    ...(q.category && { category: { slug: q.category } }),
    ...(words.length && { AND: words.map((w) => ({ searchText: { contains: w } })) }),
  }
  const where: Prisma.ProductWhereInput = {
    ...base,
    ...((q.min !== undefined || q.max !== undefined) && { price: { gte: q.min, lte: q.max } }),
    ...(q.size && { sizes: { contains: `,${q.size},` } }),
  }
  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    q.sort === 'price-asc' ? [{ price: 'asc' }, { id: 'desc' }]
    : q.sort === 'price-desc' ? [{ price: 'desc' }, { id: 'desc' }]
    : [{ createdAt: 'desc' }, { id: 'desc' }]
  const [rows, total, sizeRows] = await Promise.all([
    prisma.product.findMany({ where, include, orderBy, take: PAGE, skip: (q.page - 1) * PAGE }),
    prisma.product.count({ where }),
    prisma.product.findMany({ where: base, select: { sizes: true }, distinct: ['sizes'] }),
  ])
  return {
    items: rows.map(presentProduct), total, page: q.page, pages: Math.ceil(total / PAGE),
    sizes: sortSizes([...new Set(sizeRows.flatMap((r) => unpackSizes(r.sizes)))]),
  }
}

export async function getProduct(slug: string) {
  const p = await prisma.product.findUnique({ where: { slug }, include })
  if (!p || !p.active || p.archived) throw notFound('Article')
  const related = await prisma.product.findMany({
    where: { ...VISIBLE, categoryId: p.categoryId, id: { not: p.id } }, include, take: 4, orderBy: { createdAt: 'desc' },
  })
  return { product: presentProduct(p), related: related.map(presentProduct) }
}

/** Favoris : les articles encore proposés, dans l'ordre demandé. */
export async function selection(ids: number[]) {
  const rows = await prisma.product.findMany({ where: { ...VISIBLE, id: { in: ids } }, include })
  return rows.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)).map(presentProduct)
}

export async function getHome() {
  const [featured, recent, categories, testimonials] = await Promise.all([
    prisma.product.findMany({ where: { ...VISIBLE, featured: true }, include, take: MAX_FEATURED, orderBy: { id: 'asc' } }),
    prisma.product.findMany({ where: VISIBLE, include, take: 8, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] }),
    listCategories(),
    prisma.testimonial.findMany({ where: { status: 'PUBLIE' }, orderBy: { createdAt: 'desc' }, select: { id: true, firstName: true, text: true, rating: true } }),
  ])
  // Sans article phare choisi, les plus récents occupent le portant.
  const picks = featured.length ? featured : recent.slice(0, MAX_FEATURED)
  return { featured: picks.map(presentProduct), recent: recent.map(presentProduct), categories: categories.filter((c) => c.count > 0), testimonials }
}

type Line = { productId: number; quantity: number; size?: string | null }
/** Seule source des prix et des totaux, pour l'affichage du panier comme pour l'enregistrement. */
export async function quote(items: Line[], tx: Prisma.TransactionClient = prisma) {
  const products = await tx.product.findMany({ where: { id: { in: items.map((i) => i.productId) } }, include })
  const lines = items.map((i) => {
    const p = products.find((x) => x.id === i.productId)
    const sizes = p ? unpackSizes(p.sizes) : []
    const issue = !p || !p.active || p.archived ? 'UNAVAILABLE'
      : sizes.length ? (i.size && sizes.includes(i.size) ? null : 'SIZE')
      : i.size ? 'SIZE' : null
    return {
      productId: i.productId, quantity: i.quantity, size: i.size ?? null, issue, sizes,
      name: p?.name ?? '', slug: p?.slug ?? '', price: p?.price ?? 0, image: p?.images[0]?.url ?? null,
      lineTotal: issue ? 0 : (p?.price ?? 0) * i.quantity,
    }
  })
  // La précommande est prête quand son article le plus long à préparer l'est.
  const days = Math.max(0, ...lines.map((l) => (l.issue ? 0 : products.find((p) => p.id === l.productId)?.prepDays ?? 0)))
  return { lines, total: lines.reduce((s, l) => s + l.lineTotal, 0), readyOn: days ? new Date(Date.now() + days * 864e5).toISOString().slice(0, 10) : null }
}

// ---------- Administration ----------
export async function uniqueSlug(kind: 'product' | 'category', name: string, exceptId?: number) {
  const base = slugify(name)
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`
    const hit = kind === 'product' ? await prisma.product.findUnique({ where: { slug } }) : await prisma.category.findUnique({ where: { slug } })
    if (!hit || hit.id === exceptId) return slug
  }
}
export async function adminProducts() {
  const rows = await prisma.product.findMany({
    where: { archived: false }, include: { ...include, _count: { select: { orderItems: true } } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  })
  return rows.map((p) => ({ ...presentProduct(p), ordered: p._count.orderItems }))
}
async function assertFeatured(id?: number) {
  const n = await prisma.product.count({ where: { featured: true, archived: false, ...(id && { id: { not: id } }) } })
  if (n >= MAX_FEATURED) throw new AppError(409, 'FEATURED_LIMIT', 'Cinq articles phares au maximum. Retirez-en un avant d’en ajouter un autre.')
}
type ProductInput = z.output<typeof productSchema>
async function prepare(d: ProductInput, id?: number) {
  assertImages(d.images)
  const category = await prisma.category.findUnique({ where: { id: d.categoryId } })
  if (!category) throw new AppError(400, 'CATEGORY_MISSING', 'Choisissez une catégorie existante.')
  if (d.featured) await assertFeatured(id)
  return {
    name: d.name, description: d.description, price: d.price, categoryId: d.categoryId, prepDays: d.prepDays, active: d.active, featured: d.featured,
    sizes: packSizes(d.sizes), searchText: normalizeText(`${d.name} ${category.name} ${d.description}`),
    images: { create: d.images.map((url, position) => ({ url, position })) },
  }
}
/** Une seule annonce par article, la première fois qu'il est visible. */
async function announce(id: number) {
  const { count } = await prisma.product.updateMany({ where: { id, active: true, archived: false, announced: false }, data: { announced: true } })
  if (count) await notifyNewProduct(id).catch((e) => console.error(e))
}
export async function createProduct(d: ProductInput) {
  const p = await prisma.product.create({ data: { ...(await prepare(d)), slug: await uniqueSlug('product', d.name) }, include })
  await announce(p.id)
  return presentProduct(p)
}
export async function updateProduct(id: number, d: ProductInput) {
  const before = await prisma.product.findFirst({ where: { id, archived: false }, include })
  if (!before) throw notFound('Article')
  const data = await prepare(d, id)
  // Le lien public reste le même : il circule déjà dans les messages WhatsApp.
  const p = await prisma.product.update({ where: { id }, data: { ...data, images: { deleteMany: {}, ...data.images } }, include })
  await cleanupImages(before.images.map((i) => i.url).filter((u) => !d.images.includes(u)))
  await announce(id)
  return presentProduct(p)
}
export async function patchProduct(id: number, d: z.output<typeof productPatch>) {
  if (d.featured) await assertFeatured(id)
  const { count } = await prisma.product.updateMany({ where: { id, archived: false }, data: d })
  if (!count) throw notFound('Article')
  await announce(id)
}
/** Un article déjà précommandé est archivé pour rester dans l'historique. Les autres sont effacés. */
export async function removeProduct(id: number) {
  const p = await prisma.product.findFirst({ where: { id, archived: false }, include: { images: true, _count: { select: { orderItems: true } } } })
  if (!p) throw notFound('Article')
  if (p._count.orderItems) {
    await prisma.product.update({ where: { id }, data: { archived: true, active: false, featured: false } })
    return { archived: true }
  }
  await prisma.product.delete({ where: { id } })
  await cleanupImages(p.images.map((i) => i.url))
  return { archived: false }
}

export async function saveCategory(d: { name: string; image?: string | null }, id?: number) {
  const same = (await prisma.category.findMany()).find((c) => normalizeText(c.name) === normalizeText(d.name) && c.id !== id)
  if (same) throw new AppError(409, 'CATEGORY_EXISTS', 'Cette catégorie existe déjà. Choisissez un autre nom.')
  if (d.image) assertImages([d.image])
  if (!id) return prisma.category.create({ data: { name: d.name, image: d.image, slug: await uniqueSlug('category', d.name), position: await prisma.category.count() } })
  const before = await prisma.category.findUnique({ where: { id }, include: { products: true } })
  if (!before) throw notFound('Catégorie')
  // L'adresse reste la même : des liens et des notifications l'utilisent déjà.
  const c = await prisma.category.update({ where: { id }, data: { name: d.name, image: d.image } })
  if (before.name !== d.name)
    for (const p of before.products)
      await prisma.product.update({ where: { id: p.id }, data: { searchText: normalizeText(`${p.name} ${d.name} ${p.description}`) } })
  if (before.image !== c.image) await cleanupImages([before.image])
  return c
}
export const reorderCategories = (ids: number[]) =>
  prisma.$transaction(ids.map((id, position) => prisma.category.updateMany({ where: { id }, data: { position } })))

export async function removeCategory(id: number, replacementId?: number) {
  const c = await prisma.category.findUnique({ where: { id }, include: { products: true } })
  if (!c) throw notFound('Catégorie')
  if (c.products.length) {
    // Des articles archivés, que la boutique ne voit plus, rejoignent simplement une autre catégorie.
    const hidden = c.products.every((p) => p.archived)
    const to = replacementId && replacementId !== id ? await prisma.category.findUnique({ where: { id: replacementId } })
      : hidden ? await prisma.category.findFirst({ where: { id: { not: id } }, orderBy: { position: 'asc' } }) : null
    if (!to) throw new AppError(409, 'CATEGORY_REPLACEMENT', 'Cette catégorie contient des articles. Choisissez la catégorie qui les accueillera.', { count: c.products.length })
    await prisma.$transaction([
      ...c.products.map((p) => prisma.product.update({
        where: { id: p.id }, data: { categoryId: to.id, searchText: normalizeText(`${p.name} ${to.name} ${p.description}`) },
      })),
      prisma.category.delete({ where: { id } }),
    ])
  } else await prisma.category.delete({ where: { id } })
  await cleanupImages([c.image])
}
