/** Erreur métier : le client traduit `code`, `message` sert de secours. */
export class AppError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message)
  }
}
export const notFound = (what = 'Élément') => new AppError(404, 'NOT_FOUND', `${what} introuvable.`)
