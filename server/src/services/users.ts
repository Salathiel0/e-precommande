import { createHash, randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import type { z } from 'zod'
import type { User } from '../../generated/prisma/client'
import { env } from '../lib/env'
import { AppError, notFound } from '../lib/errors'
import { prisma } from '../lib/prisma'
import type { registerSchema } from '../schemas'
import { endStreams } from './events'

const COST = env.isTest ? 4 : 12
export const hashPassword = (p: string) => bcrypt.hash(p, COST)
// Comparé quand le numéro est inconnu, pour que la réponse prenne le même temps.
const DUMMY = bcrypt.hashSync('inconnu', COST)

export const presentUser = (u: User) => ({
  id: u.id, firstName: u.firstName, lastName: u.lastName, whatsapp: u.whatsapp, residence: u.residence, role: u.role, locale: u.locale,
  prefStatus: u.prefStatus, prefNew: u.prefNew, prefPromo: u.prefPromo,
})
export async function register({ password, ...d }: z.output<typeof registerSchema>) {
  const passwordHash = await hashPassword(password)
  try {
    return await prisma.user.create({ data: { ...d, role: 'CLIENT', passwordHash } })
  } catch (e) {
    if ((e as { code?: string }).code === 'P2002') throw new AppError(409, 'WHATSAPP_TAKEN', 'Ce numéro a déjà un compte. Connectez-vous.')
    throw e
  }
}
/**
 * Échecs par numéro, en plus de la limite par adresse IP : changer d'adresse ne permet pas d'essayer sans fin
 * les mots de passe d'un compte, et surtout celui de la boutique. Gardé en mémoire : un redémarrage remet à zéro.
 */
const MAX_FAILS = 5
const LOCK_MS = 15 * 60_000
const fails = new Map<string, { count: number; until: number }>()
const tooMany = () => new AppError(429, 'TOO_MANY', 'Trop de tentatives. Patientez quelques minutes, puis réessayez.')
function failed(whatsapp: string, now: number) {
  const f = fails.get(whatsapp)
  if (!f || now >= f.until) fails.set(whatsapp, { count: 1, until: now + LOCK_MS })
  else f.count++
  // Beaucoup de numéros essayés : on oublie ceux dont le délai est passé.
  if (fails.size > 10_000) for (const [k, v] of fails) if (now >= v.until) fails.delete(k)
}

export async function login(whatsapp: string, password: string, now = Date.now()) {
  const f = fails.get(whatsapp)
  if (f && f.count >= MAX_FAILS && now < f.until) throw tooMany()
  const user = await prisma.user.findUnique({ where: { whatsapp } })
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY)
  if (!user || !ok) {
    failed(whatsapp, now)
    throw new AppError(401, 'BAD_CREDENTIALS', 'Numéro ou mot de passe incorrect.')
  }
  fails.delete(whatsapp)
  return user
}
/**
 * Un seul appareil connecté à la fois : chaque nouvelle connexion annule les sessions précédentes,
 * coupe leurs pages ouvertes et retire leurs notifications téléphone. L'appareil qui se connecte réenregistre la sienne.
 */
export async function takeOver(userId: number, tx: Pick<typeof prisma, 'user' | 'pushSubscription'> = prisma, { keepStreams = false } = {}) {
  const user = await tx.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } })
  await tx.pushSubscription.deleteMany({ where: { userId } })
  if (!keepStreams) endStreams(userId)
  return user
}
/** Le compte de la boutique ouvre tout l'espace admin : son mot de passe est plus long. */
export const ADMIN_PASSWORD_MIN = 12
/** tokenVersion augmente : les autres appareils sont déconnectés. */
export async function changePassword(user: User, current: string, next: string) {
  if (!(await bcrypt.compare(current, user.passwordHash))) throw new AppError(400, 'WRONG_PASSWORD', 'Le mot de passe actuel est incorrect.')
  if (user.role === 'ADMIN' && next.length < ADMIN_PASSWORD_MIN)
    throw new AppError(400, 'PASSWORD_ADMIN', `Le mot de passe de la boutique doit faire au moins ${ADMIN_PASSWORD_MIN} caractères.`, { min: ADMIN_PASSWORD_MIN })
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next) } })
  // Changé depuis cet appareil : ses pages ouvertes restent connectées, les autres seront refusées à leur prochaine requête.
  return takeOver(user.id, prisma, { keepStreams: true })
}

/** Le numéro WhatsApp sert à se connecter : il change seulement avec le mot de passe, et reste unique. */
export async function changePhone(user: User, whatsapp: string, password: string) {
  if (!(await bcrypt.compare(password, user.passwordHash))) throw new AppError(400, 'WRONG_PASSWORD', 'Le mot de passe actuel est incorrect.')
  if (whatsapp === user.whatsapp) return user
  try {
    return await prisma.user.update({ where: { id: user.id }, data: { whatsapp } })
  } catch (e) {
    if ((e as { code?: string }).code === 'P2002') throw new AppError(409, 'WHATSAPP_TAKEN', 'Ce numéro a déjà un compte.')
    throw e
  }
}

const sha = (t: string) => createHash('sha256').update(t).digest('hex')
/** Lien valable 1 heure, à usage unique. Seule son empreinte est enregistrée. */
export async function createResetLink(userId: number) {
  const user = await prisma.user.findFirst({ where: { id: userId, role: 'CLIENT' } })
  if (!user) throw notFound('Cliente')
  const token = randomBytes(32).toString('base64url')
  await prisma.passwordReset.deleteMany({ where: { userId } })
  await prisma.passwordReset.create({ data: { userId, tokenHash: sha(token), expiresAt: new Date(Date.now() + 3600_000) } })
  return `${env.PUBLIC_URL}/nouveau-mot-de-passe/${token}`
}
export async function readReset(token: string) {
  const r = await prisma.passwordReset.findUnique({ where: { tokenHash: sha(token) }, include: { user: true } })
  if (!r || r.usedAt || r.expiresAt < new Date()) throw new AppError(410, 'RESET_EXPIRED', 'Ce lien n’est plus valable. Demandez-en un autre à la boutique.')
  return r
}
export async function useReset(token: string, password: string) {
  const r = await readReset(token)
  const passwordHash = await hashPassword(password)
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.passwordReset.updateMany({ where: { id: r.id, usedAt: null }, data: { usedAt: new Date() } })
    if (!count) throw new AppError(410, 'RESET_EXPIRED', 'Ce lien a déjà servi.')
    await tx.user.update({ where: { id: r.userId }, data: { passwordHash } })
    return takeOver(r.userId, tx)
  })
}

export async function listClients() {
  const [rows, sums] = await Promise.all([
    prisma.user.findMany({ where: { role: 'CLIENT' }, orderBy: { createdAt: 'desc' } }),
    prisma.order.groupBy({ by: ['userId'], where: { status: { not: 'ANNULEE' } }, _count: true, _sum: { total: true } }),
  ])
  const byUser = new Map(sums.map((s) => [s.userId, s]))
  return rows.map((u) => ({
    id: u.id, firstName: u.firstName, lastName: u.lastName, whatsapp: u.whatsapp, residence: u.residence, createdAt: u.createdAt,
    orders: byUser.get(u.id)?._count ?? 0, value: byUser.get(u.id)?._sum.total ?? 0,
  }))
}
export async function getClient(id: number) {
  const client = (await listClients()).find((c) => c.id === id)
  if (!client) throw notFound('Cliente')
  const history = await prisma.order.findMany({ where: { userId: id }, orderBy: { id: 'desc' }, select: { number: true, status: true, mode: true, total: true, createdAt: true } })
  return { ...client, history }
}
