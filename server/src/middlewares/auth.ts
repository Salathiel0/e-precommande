import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import type { User } from '../../generated/prisma/client'
import { env } from '../lib/env'
import { AppError } from '../lib/errors'
import { prisma } from '../lib/prisma'

declare global {
  namespace Express {
    interface Request { user?: User; sessionReplaced?: boolean }
  }
}
export const SESSION_COOKIE = 'session'
/** Une session admin ouvre tout l'espace de la boutique : elle dure moins longtemps. */
const DAYS = { CLIENT: 30, ADMIN: 7 }

export function openSession(res: Response, user: Pick<User, 'id' | 'tokenVersion' | 'role'>) {
  const days = user.role === 'ADMIN' ? DAYS.ADMIN : DAYS.CLIENT
  const token = jwt.sign({ sub: String(user.id), v: user.tokenVersion }, env.JWT_SECRET, { algorithm: 'HS256', expiresIn: `${days}d` })
  res.cookie(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: env.secureCookies, maxAge: days * 864e5, path: '/' })
}
export const closeSession = (res: Response) => res.clearCookie(SESSION_COOKIE, { path: '/' })

/** Lit la session si elle existe. Le compte est relu en base : un rôle ou un mot de passe changé prend effet aussitôt. */
export async function loadUser(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[SESSION_COOKIE]
  if (token) {
    try {
      const p = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as jwt.JwtPayload
      const user = await prisma.user.findUnique({ where: { id: Number(p.sub) } })
      if (user && user.tokenVersion === p.v) req.user = user
      // Jeton valable mais périmé : le compte s'est connecté ailleurs, ou son mot de passe a changé.
      else if (user) req.sessionReplaced = true
    } catch { /* session expirée ou falsifiée : visiteuse */ }
  }
  next()
}
const replaced = () => new AppError(401, 'SESSION_REPLACED', 'Votre compte vient d’être ouvert sur un autre appareil. Reconnectez-vous ici pour continuer.')
export function requireUser(req: Request, res: Response, next: NextFunction) {
  if (!req.user && req.sessionReplaced) { closeSession(res); throw replaced() }
  if (!req.user) throw new AppError(401, 'UNAUTHENTICATED', 'Connectez-vous pour continuer.')
  next()
}
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user && req.sessionReplaced) { closeSession(res); throw replaced() }
  if (!req.user) throw new AppError(401, 'UNAUTHENTICATED', 'Connectez-vous pour continuer.')
  if (req.user.role !== 'ADMIN') throw new AppError(403, 'FORBIDDEN', 'Cet espace est réservé à la boutique.')
  next()
}
