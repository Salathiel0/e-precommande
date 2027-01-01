import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { env } from '../lib/env'
import { prisma } from '../lib/prisma'
import { escapeHtml, formatFcfa } from '../lib/text'
import { getHome, getProduct } from './catalog'
import { SIZES } from './images'
import { getShop, publicShop } from './shop'

let template: string | null = null
const readTemplate = () => {
  const file = path.join(env.clientDist, 'index.html')
  if (!existsSync(file)) return null
  if (!env.isProd) return readFileSync(file, 'utf8')
  return (template ??= readFileSync(file, 'utf8'))
}

type Chunk = { file: string; imports?: string[] }
let chunks: Record<string, Chunk> | null = null
/** Fichiers de la page demandée, annoncés dès la première réponse : le navigateur n'attend pas le fichier principal pour les découvrir. */
function pageFiles(page: string) {
  const file = path.join(env.clientDist, '.vite/manifest.json')
  if (!existsSync(file)) return []
  if (!chunks || !env.isProd) chunks = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Chunk>
  const seen = new Set<string>()
  const visit = (key: string) => { const c = chunks![key]; if (!c || seen.has(c.file)) return; seen.add(c.file); c.imports?.forEach(visit) }
  visit(`src/pages/${page}.tsx`)
  return [...seen]
}
/** Pages qui existent sur le site : une autre adresse reçoit la page « introuvable » avec le statut 404. */
const KNOWN = /^\/(catalogue|favoris|connexion|inscription|mot-de-passe-oublie|panier|mentions-legales|confidentialite|nouveau-mot-de-passe\/[^/]+|article\/[^/]+|precommande\/[^/]+|compte(\/(avis|notifications|profil|precommandes\/[^/]+))?|admin(\/.*)?)?\/?$/
const PAGES: [RegExp, string][] = [[/^\/$/, 'Home'], [/^\/catalogue\/?$/, 'Catalog'], [/^\/article\//, 'ProductPage'], [/^\/panier\/?$/, 'Cart']]

/** Ajoute titre et aperçu (Open Graph) avant l'envoi : WhatsApp n'exécute pas JavaScript. */
export async function renderPage(url: string): Promise<{ html: string; status: number } | null> {
  const html = readTemplate()
  if (!html) return null
  const shop = await publicShop()
  const name = shop.name ?? 'Boutique'
  let title = shop.slogan ? `${name} : ${shop.slogan}` : `${name} : vêtements pour femmes en précommande`
  let description = 'Découvrez les vêtements, précommandez en ligne, puis récupérez en boutique ou faites-vous livrer.'
  let image = `${env.PUBLIC_URL}/og.png`
  let status = KNOWN.test(url) ? 200 : 404
  // Données du premier écran, jointes à la page : un aller-retour réseau de moins.
  const boot: Record<string, unknown> = { shop }
  let product: object | null = null
  let hero: { url: string; sizes: string } | null = null
  if (url === '/') {
    const home = await getHome()
    boot.home = home
    if (home.featured[0]?.images[0]) hero = { url: home.featured[0].images[0], sizes: '(min-width: 1024px) 27vw, 58vw' }
  }
  const slug = url.match(/^\/article\/([a-z0-9-]+)\/?$/)?.[1]
  if (slug) {
    const data = await getProduct(slug).catch(() => null)
    if (data) {
      const p = data.product
      boot.product = data
      // Fiche lue par Google : prix, photo et mention « précommande » dans les résultats.
      product = {
        '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.description || p.name, category: p.category.name,
        image: p.images.map((u) => `${env.PUBLIC_URL}${u}-1600.webp`),
        offers: { '@type': 'Offer', url: `${env.PUBLIC_URL}/article/${p.slug}`, price: p.price, priceCurrency: 'XOF', availability: 'https://schema.org/PreOrder' },
      }
      title = `${p.name}, ${formatFcfa(p.price)} : ${name}`
      description = p.description.slice(0, 180) || description
      if (p.images[0]) {
        image = `${env.PUBLIC_URL}${p.images[0]}-og.jpg`
        hero = { url: p.images[0], sizes: '(min-width: 768px) 52vw, 100vw' }
      }
    } else status = 404
  }
  const e = escapeHtml
  const tags = [
    `<title>${e(title)}</title>`, `<meta name="description" content="${e(description)}">`,
    `<meta property="og:type" content="${slug ? 'product' : 'website'}">`, `<meta property="og:site_name" content="${e(name)}">`,
    `<meta property="og:title" content="${e(title)}">`, `<meta property="og:description" content="${e(description)}">`,
    `<meta property="og:image" content="${e(image)}">`, '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">',
    `<meta property="og:url" content="${e(env.PUBLIC_URL + url)}">`, '<meta name="twitter:card" content="summary_large_image">',
  ].join('\n    ')
  const page = PAGES.find(([r]) => r.test(url))?.[1]
  const scripts = (page ? pageFiles(page) : []).filter((f) => !html.includes(f)).map((f) => `<link rel="modulepreload" crossorigin href="/${f}">`).join('')
  const preload = hero ? `<link rel="preload" as="image" fetchpriority="high" imagesrcset="${SIZES.map((w) => `${hero.url}-${w}.webp ${w}w`).join(', ')}" imagesizes="${hero.sizes}">` : ''
  // « < » est échappé pour qu'un texte ne puisse pas fermer la balise.
  const json = (v: object) => JSON.stringify(v).replace(/</g, '\\u003c')
  const data = `<script type="application/json" id="boot">${json(boot)}</script>${product ? `<script type="application/ld+json">${json(product)}</script>` : ''}`
  return { html: html.replace(/<title>[\s\S]*?<\/title>/, () => tags).replace('<!--data-->', () => preload + scripts + data), status }
}

export async function manifest() {
  const shop = await getShop()
  const name = shop.name ?? 'Boutique'
  return {
    id: '/', name, short_name: name.slice(0, 12), description: shop.slogan ?? 'Vêtements pour femmes en précommande', lang: 'fr',
    start_url: '/', scope: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
export async function sitemap() {
  const [products, categories] = await Promise.all([
    prisma.product.findMany({ where: { active: true, archived: false }, select: { slug: true } }), prisma.category.findMany({ select: { slug: true } }),
  ])
  const urls = ['/', '/catalogue', ...categories.map((c) => `/catalogue?categorie=${c.slug}`), ...products.map((p) => `/article/${p.slug}`)]
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${escapeHtml(env.PUBLIC_URL + u)}</loc></url>`).join('')}</urlset>`
}
