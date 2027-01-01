// Notifications téléphone, et consultation des pages déjà vues quand le réseau coupe.
const SHELL = 'shell-v4', PHOTOS = 'photos-v1', DATA = 'data-v1'
const MAX_PHOTOS = 150
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (![SHELL, PHOTOS, DATA].includes(k)) await caches.delete(k)
  await self.clients.claim()
})()))

const put = async (name, req, res) => {
  const c = await caches.open(name)
  await c.put(req, res)
  if (name === PHOTOS) { const keys = await c.keys(); for (const k of keys.slice(0, Math.max(0, keys.length - MAX_PHOTOS))) await c.delete(k) }
}
const cacheFirst = async (e, name) => {
  const hit = await caches.match(e.request)
  if (hit) return hit
  const res = await fetch(e.request)
  if (res.ok) e.waitUntil(put(name, e.request, res.clone()))
  return res
}
const networkFirst = async (e, name, key) => {
  try {
    const res = await fetch(e.request)
    if (res.ok) e.waitUntil(put(name, key, res.clone()))
    return res
  } catch (err) {
    const hit = await caches.match(key)
    if (hit) return hit
    throw err
  }
}
// Seules les données publiques sont gardées. Compte, précommandes et administration ne le sont jamais.
const PUBLIC = /^\/api\/(shop|home|categories|products)(\/|$)/
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (url.pathname.startsWith('/assets/')) return e.respondWith(cacheFirst(e, SHELL))
  if (url.pathname.startsWith('/uploads/')) return e.respondWith(cacheFirst(e, PHOTOS))
  if (PUBLIC.test(url.pathname)) return e.respondWith(networkFirst(e, DATA, e.request))
  // Le bon d'une cliente et l'administration ne prennent jamais la place de la page d'accueil gardée hors connexion.
  if (e.request.mode === 'navigate' && !/^\/(admin|bon|api)(\/|$)|\.\w+$/.test(url.pathname)) return e.respondWith(networkFirst(e, SHELL, '/'))
})

self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data.json() } catch { /* message vide */ }
  // silent: false et vibrate : le téléphone sonne et vibre, avec le son de notification choisi par la cliente.
  e.waitUntil(self.registration.showNotification(d.title || 'Boutique', { body: d.body, tag: d.tag, renotify: !!d.tag, silent: false, vibrate: [200, 100, 200], ...(d.image && { image: d.image }), icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', data: { link: d.link || '/' } }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = new URL(e.notification.data?.link || '/', location.origin)
  if (url.origin !== location.origin) return
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find((c) => new URL(c.url).origin === location.origin)
    if (open) { await open.focus(); return open.navigate(url.href) }
    return self.clients.openWindow(url.href)
  })())
})
