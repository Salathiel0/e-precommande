import type { Response } from 'express'

type Client = { userId: number; admin: boolean; res: Response }
const clients = new Set<Client>()

/** Ouvre un flux SSE. Le navigateur se reconnecte seul ; un battement toutes les 25 s garde la ligne ouverte. */
export function openStream(res: Response, userId: number, admin: boolean) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' })
  res.write('retry: 3000\n\n')
  const client = { userId, admin, res }
  clients.add(client)
  const beat = setInterval(() => res.write(': ok\n\n'), 25_000)
  res.on('close', () => { clearInterval(beat); clients.delete(client) })
}
function send(filter: (c: Client) => boolean, type: string, data: unknown) {
  for (const c of clients) if (filter(c)) c.res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`)
}
export const toAdmins = (type: string, data: unknown) => send((c) => c.admin, type, data)
export const toUser = (id: number, type: string, data: unknown) => send((c) => c.userId === id, type, data)
/** Le compte s'ouvre sur un autre appareil : les pages restées ouvertes ailleurs sont prévenues, puis coupées. */
export function endStreams(userId: number) {
  for (const c of clients) if (c.userId === userId) {
    c.res.write('event: session-ended\ndata: {}\n\n')
    c.res.end()
    clients.delete(c)
  }
}
