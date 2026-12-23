import i18n from '@/i18n'

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: any) { super(message) }
}
const csrf = () => document.cookie.match(/(?:^|; )csrf=([^;]+)/)?.[1] ?? ''

async function send<T>(method: string, url: string, body?: unknown, retry = true): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${url}`, {
      method, credentials: 'same-origin',
      headers: { ...(method !== 'GET' && { 'X-CSRF-Token': decodeURIComponent(csrf()) }), ...(body !== undefined && !(body instanceof FormData) && { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    })
  } catch { throw new ApiError(0, 'NETWORK', '') }
  const data = await res.json().catch(() => null)
  if (res.ok) return data as T
  // Premier envoi sans cookie : la réponse l'a posé, on réessaie une fois.
  // Session terminée (30 jours passés, mot de passe changé ailleurs) : le site le sait tout de suite.
  if (data?.error?.code === 'UNAUTHENTICATED') dispatchEvent(new Event('session-expired'))
  // Compte ouvert sur un autre appareil : celui-ci est déconnecté, avec un message.
  if (data?.error?.code === 'SESSION_REPLACED') dispatchEvent(new Event('session-replaced'))
  if (data?.error?.code === 'CSRF' && retry) return send(method, url, body, false)
  throw new ApiError(res.status, data?.error?.code ?? 'SERVER', data?.error?.message ?? '', data?.error?.details)
}
export const api = {
  get: <T>(url: string) => send<T>('GET', url),
  post: <T>(url: string, body: unknown = {}) => send<T>('POST', url, body),
  put: <T>(url: string, body: unknown) => send<T>('PUT', url, body),
  patch: <T>(url: string, body: unknown) => send<T>('PATCH', url, body),
  del: <T>(url: string, body: unknown = {}) => send<T>('DELETE', url, body),
}
export function errorText(e: unknown): string {
  if (!(e instanceof ApiError)) return i18n.t('errors.SERVER')
  return String(i18n.t(`errors.${e.code}`, { defaultValue: e.message || i18n.t('errors.SERVER'), ...(typeof e.details === 'object' ? e.details : {}) }))
}
/** Données déjà présentes dans la page envoyée par le serveur : le premier affichage n'attend pas l'API. */
const boot: Record<string, unknown> = (() => {
  try { return JSON.parse(document.getElementById('boot')?.textContent ?? '{}') } catch { return {} }
})()
export const initial = <T>(key: string) => boot[key] as T | undefined
