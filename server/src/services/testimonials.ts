import { AppError } from '../lib/errors'
import { prisma } from '../lib/prisma'
import { toAdmins } from './events'
import { notifyAdmins } from './notifications'

/**
 * Toute cliente inscrite peut donner son avis, un seul à la fois en attente de relecture.
 * Rien n'est publié sans l'accord de la boutique.
 */
export async function reviewState(userId: number) {
  const mine = await prisma.testimonial.findMany({ where: { userId }, orderBy: { id: 'desc' }, select: { id: true, text: true, rating: true, status: true, createdAt: true } })
  const reason = mine.some((x) => x.status === 'EN_ATTENTE') ? 'PENDING' : null
  return { allowed: !reason, reason, mine }
}

export async function addReview(user: { id: number; firstName: string; role: string }, d: { text: string; rating: number }) {
  if (user.role !== 'CLIENT') throw new AppError(403, 'REVIEW_NOT_ALLOWED', 'Le compte de la boutique ne peut pas donner d’avis.')
  if (!(await reviewState(user.id)).allowed) throw new AppError(403, 'REVIEW_PENDING', 'Votre avis précédent est en cours de relecture par la boutique.')
  await prisma.testimonial.create({ data: { ...d, userId: user.id, firstName: user.firstName } })
  toAdmins('order', { kind: 'review' })
  await notifyAdmins({ type: 'REVIEW', link: '/admin/temoignages', title: 'Nouvel avis à relire', message: `${user.firstName}, ${d.rating}/5` }).catch((e) => console.error(e))
}
/** Avis pas encore relus : le compteur de l'onglet Témoignages. */
export const pendingReviews = () => prisma.testimonial.count({ where: { status: 'EN_ATTENTE' } })
