import { prisma } from '../lib/prisma'

const DAY = 864e5
const iso = (d: Date) => d.toISOString().slice(0, 10)

/** Abidjan est à UTC+0 toute l'année : les journées UTC sont celles de la boutique. */
export async function getStats(range: '7d' | '30d' | '12m', top: 'week' | 'month', now = new Date()) {
  const today = new Date(`${iso(now)}T00:00:00Z`)
  const from = range === '12m'
    ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1))
    : new Date(today.getTime() - ((range === '7d' ? 7 : 30) - 1) * DAY)
  const topFrom = new Date(today.getTime() - ((top === 'week' ? 7 : 30) - 1) * DAY)
  const live = { status: { not: 'ANNULEE' } }

  const [catalog, clients, orders, pending, done, waiting, inRange, topItems] = await Promise.all([
    prisma.product.aggregate({ where: { active: true, archived: false }, _count: true, _sum: { price: true } }),
    prisma.user.count({ where: { role: 'CLIENT' } }),
    prisma.order.aggregate({ where: live, _count: true, _sum: { total: true } }),
    prisma.order.count({ where: { status: 'EN_ATTENTE' } }),
    prisma.order.aggregate({ where: { status: 'TERMINEE' }, _sum: { total: true } }),
    prisma.orderItem.findMany({
      where: { order: { status: 'EN_ATTENTE' } }, orderBy: { order: { createdAt: 'desc' } }, take: 30,
      include: { order: { select: { number: true, createdAt: true, user: { select: { firstName: true, lastName: true } } } } },
    }),
    prisma.order.findMany({ where: { ...live, createdAt: { gte: from } }, select: { createdAt: true } }),
    prisma.orderItem.findMany({ where: { order: { ...live, createdAt: { gte: topFrom } } }, select: { productId: true, name: true, image: true, quantity: true } }),
  ])

  const buckets = new Map<string, number>()
  if (range === '12m') for (let i = 0; i < 12; i++) buckets.set(iso(new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + i, 1))).slice(0, 7), 0)
  else for (let t = from.getTime(); t <= today.getTime(); t += DAY) buckets.set(iso(new Date(t)), 0)
  const weekdays = [0, 0, 0, 0, 0, 0, 0]
  for (const { createdAt } of inRange) {
    const key = iso(createdAt).slice(0, range === '12m' ? 7 : 10)
    if (buckets.has(key)) buckets.set(key, buckets.get(key)! + 1)
    weekdays[createdAt.getUTCDay()]++
  }
  const ranking = new Map<string, { name: string; image: string | null; quantity: number }>()
  for (const i of topItems) {
    const key = i.productId ? String(i.productId) : i.name
    const row = ranking.get(key) ?? { name: i.name, image: i.image, quantity: 0 }
    row.quantity += i.quantity
    ranking.set(key, row)
  }
  return {
    products: catalog._count, catalogValue: catalog._sum.price ?? 0, clients,
    orders: orders._count, ordersValue: orders._sum.total ?? 0, pending, doneValue: done._sum.total ?? 0,
    waiting: waiting.map((w) => ({
      id: w.id, name: w.name, image: w.image, size: w.size, quantity: w.quantity, number: w.order.number, createdAt: w.order.createdAt,
      client: `${w.order.user.firstName} ${w.order.user.lastName}`,
    })),
    series: [...buckets].map(([date, count]) => ({ date, count })),
    weekdays: [1, 2, 3, 4, 5, 6, 0].map((day) => ({ day, count: weekdays[day] })),
    top: [...ranking.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5),
  }
}
