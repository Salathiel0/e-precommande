import compression from 'compression'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env } from './lib/env'
import { AppError } from './lib/errors'
import { errorHandler } from './lib/http'
import { loadUser } from './middlewares/auth'
import { csrf, receiptLimiter } from './middlewares/security'
import { accountRouter } from './routes/account'
import { adminRouter } from './routes/admin'
import { publicRouter } from './routes/public'
import { manifest, renderPage, sitemap } from './services/pages'
import { findReceipt, receiptImage, receiptMissing, receiptPage } from './services/receipt'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  // Derrière un hébergeur, l'adresse de la visiteuse arrive par le proxy.
  if (env.TRUST_PROXY) app.set('trust proxy', env.TRUST_PROXY)
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'", 'data:'], connectSrc: ["'self'"], frameSrc: ['https://www.google.com', 'https://maps.google.com'], objectSrc: ["'none'"], baseUri: ["'self'"],
        formAction: ["'self'"], frameAncestors: ["'self'"], upgradeInsecureRequests: env.secureCookies ? [] : null,
      },
    },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    strictTransportSecurity: env.secureCookies,
  }))
  // Les flux temps réel ne sont pas compressés, sinon les messages restent en mémoire tampon.
  app.use(compression({ filter: (q, r) => !q.path.startsWith('/api/events') && compression.filter(q, r) }))

  app.use('/uploads', express.static(env.uploadDir, { immutable: true, maxAge: '365d', index: false, fallthrough: false }))

  const api = express.Router()
  api.use(cors({ origin: env.origins, credentials: true }))
  api.use(express.json({ limit: '200kb' }), cookieParser(), csrf, loadUser)
  api.use((_q, res, next) => { res.set('Cache-Control', 'no-store'); next() })
  api.use(publicRouter)
  api.use('/account', accountRouter)
  api.use('/admin', adminRouter)
  api.use(() => { throw new AppError(404, 'NOT_FOUND', 'Adresse introuvable.') })
  app.use('/api', api)

  // Bon de précommande : page et image ouvertes depuis WhatsApp, sans connexion.
  app.get('/bon/:token', receiptLimiter, async (q, res) => {
    const [, token, jpg] = String(q.params.token).match(/^([a-f0-9]{32})(\.jpg)?$/) ?? []
    res.set({ 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'private, max-age=60', 'Referrer-Policy': 'no-referrer' })
    // Lien coupé ou mal copié depuis WhatsApp : une page lisible, pas une réponse technique.
    const order = await findReceipt(token ?? '').catch(() => null)
    if (!order) { res.status(404).type('html').send(receiptMissing()); return }
    if (jpg) res.type('jpeg').send(await receiptImage(order))
    else res.type('html').send(await receiptPage(order))
  })
  app.get('/manifest.webmanifest', async (_q, res) => { res.type('application/manifest+json').send(JSON.stringify(await manifest())) })
  app.get('/sitemap.xml', async (_q, res) => { res.type('application/xml').send(await sitemap()) })
  app.get('/robots.txt', (_q, res) => { res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nDisallow: /compte\nDisallow: /bon\nDisallow: /api\nSitemap: ${env.PUBLIC_URL}/sitemap.xml\n`) })
  app.use('/assets', express.static(`${env.clientDist}/assets`, { immutable: true, maxAge: '365d', index: false, fallthrough: false }))
  app.use(express.static(env.clientDist, { index: false, maxAge: '1h', setHeaders: (res, file) => { if (file.endsWith('sw.js')) res.set('Cache-Control', 'no-cache') } }))
  app.get('/{*path}', async (q, res) => {
    const page = await renderPage(q.path)
    if (!page) { res.status(503).type('text/plain').send('Le site n’est pas encore construit : lancez « npm run build », ou ouvrez http://localhost:5173 en développement.'); return }
    res.status(page.status).set('Cache-Control', 'no-cache').type('html').send(page.html)
  })
  app.use(errorHandler)
  return app
}
