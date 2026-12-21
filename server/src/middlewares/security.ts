import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { rateLimit } from 'express-rate-limit'
import { env } from '../lib/env'
import { AppError } from '../lib/errors'

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS'])

/** Double envoi : le cookie « csrf » doit être recopié dans l'en-tête X-CSRF-Token. */
export function csrf(req: Request, res: Response, next: NextFunction) {
  let token: string | undefined = req.cookies?.csrf
  if (!token) {
    token = randomBytes(24).toString('base64url')
    res.cookie('csrf', token, { sameSite: 'lax', secure: env.secureCookies, path: '/' })
  }
  if (!SAFE.has(req.method)) {
    const cookie = Buffer.from(String(req.cookies?.csrf ?? ''))
    const sent = Buffer.from(String(req.get('x-csrf-token') ?? ''))
    if (!cookie.length || cookie.length !== sent.length || !timingSafeEqual(cookie, sent))
      throw new AppError(403, 'CSRF', 'La page a expiré. Rechargez-la, puis réessayez.')
  }
  next()
}

const limiter = (limit: number, minutes: number) =>
  rateLimit({
    windowMs: minutes * 60_000, limit, standardHeaders: true, legacyHeaders: false, skip: () => env.isTest,
    handler: () => { throw new AppError(429, 'TOO_MANY', 'Trop de tentatives. Patientez quelques minutes, puis réessayez.') },
  })
/** Seuls les échecs comptent : une connexion réussie n'entame pas le quota. */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60_000, limit: 10, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false, skip: () => env.isTest,
  handler: () => { throw new AppError(429, 'TOO_MANY', 'Trop de tentatives. Patientez quelques minutes, puis réessayez.') },
})
export const registerLimiter = limiter(20, 60)
export const writeLimiter = limiter(60, 10)
export const receiptLimiter = limiter(120, 10)
