import type { NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import { AppError } from './errors'

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const r = schema.safeParse(data ?? {})
  if (r.success) return r.data
  const fields: Record<string, string> = {}
  for (const i of r.error.issues) fields[i.path.join('.') || '_'] ??= i.message
  throw new AppError(400, 'VALIDATION', 'Certaines informations sont à corriger.', fields)
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } })
    return
  }
  const e = err as { name?: string; code?: string; type?: string; status?: number }
  if (e?.code === 'LIMIT_FILE_SIZE') { res.status(400).json({ error: { code: 'IMAGE_SIZE', message: 'Photo trop lourde : 8 Mo maximum.' } }); return }
  if (e?.type === 'entity.parse.failed' || e?.type === 'entity.too.large') { res.status(400).json({ error: { code: 'VALIDATION', message: 'Requête illisible.' } }); return }
  if (e?.code === 'P2025' || e?.status === 404) { res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Élément introuvable.' } }); return }
  // Adresse mal formée, envoi inattendu : la faute vient de la requête, pas du serveur.
  if (e?.name === 'MulterError' || (e?.status && e.status >= 400 && e.status < 500)) { res.status(400).json({ error: { code: 'VALIDATION', message: 'Requête illisible.' } }); return }
  console.error(err)
  res.status(500).json({ error: { code: 'SERVER', message: 'Un problème est survenu. Réessayez dans un instant.' } })
}
