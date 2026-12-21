import { AppError } from '../lib/errors'
import { prisma } from '../lib/prisma'

/** Une cliente donne son avis après une précommande terminée, un seul à la fois en attente de relecture. */
export async function reviewState(userId: number) {
  const [done, mine] = await Promise.all([
    prisma.order.count({ where: { userId, status: 'TERMINEE' } }),
    prisma.testimonial.findMany({ where: { userId }, orderBy: { id: 'desc' }, select: { id: true, text: true, rating: true, status: true, createdAt: true } }),
  ])
  const reason = !done ? 'NO_ORDER' : mine.some((x) => x.status === 'EN_ATTENTE') ? 'PENDING' : null
  return { allowed: !reason, reason, mine }
}

export async function addReview(user: { id: number; firstName: string }, d: { text: string; rating: number }) {
  if (!(await reviewState(user.id)).allowed) throw new AppError(403, 'REVIEW_NOT_ALLOWED', 'Vous pourrez laisser un avis après une précommande récupérée ou livrée.')
  await prisma.testimonial.create({ data: { ...d, userId: user.id, firstName: user.firstName } })
}
