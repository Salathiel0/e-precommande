import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import type { User } from '../../generated/prisma/client'
import { env } from '../lib/env'
import { AppError } from '../lib/errors'
import { prisma } from '../lib/prisma'

declare global {
  namespace Express {
    interface Request { user?: User }
  }
}
export const SESSION_COOKIE = 'session'
const DAYS = 30

export function openSession(res: Response, user: Pick<User, 'id' | 'tokenVersion'>) {
  const token = jwt.sign({ sub: String(user.id), v: user.tokenVersion }, env.JWT_SECRET, { algorithm: 'HS256', expiresIn: `${DAYS}d` })
  res.cookie(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: env.secureCookies, maxAge: DAYS * 864e5, path: '/' })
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
    } catch { /* session expirée ou falsifiée : visiteuse */ }
  }
  next()
}
export function requireUser(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) throw new AppError(401, 'UNAUTHENTICATED', 'Connectez-vous pour continuer.')
  next()
}
export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) throw new AppError(401, 'UNAUTHENTICATED', 'Connectez-vous pour continuer.')
  if (req.user.role !== 'ADMIN') throw new AppError(403, 'FORBIDDEN', 'Cet espace est réservé à la boutique.')
  next()
}
