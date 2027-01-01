import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import opentype from 'opentype.js'
import sharp from 'sharp'
import type { Prisma } from '../../generated/prisma/client'
import { env } from '../lib/env'
import { notFound } from '../lib/errors'
import { formatDay, formatPickup } from '../lib/dates'
import { prisma } from '../lib/prisma'
import { escapeHtml as e, formatFcfa } from '../lib/text'
import { getShop } from './shop'

/** Bon de précommande public : un lien secret, sans numéro, ni adresse, ni message de la cliente. */
const include = { items: { orderBy: { id: 'asc' } }, user: { select: { firstName: true, lastName: true } } } satisfies Prisma.OrderInclude
type Receipt = Prisma.OrderGetPayload<{ include: typeof include }>
export const newToken = () => randomBytes(16).toString('hex')
export const receiptUrl = (token: string) => `${env.PUBLIC_URL}/bon/${token}`

export async function findReceipt(token: string): Promise<Receipt> {
  const o = /^[a-f0-9]{32}$/.test(token) ? await prisma.order.findUnique({ where: { token }, include }) : null
  if (!o) throw notFound('Bon de précommande')
  return o
}
/** Les précommandes d'avant ce bon reçoivent leur lien à la première demande. */
export async function ensureToken(o: { id: number; token: string | null }) {
  if (o.token) return o.token
  await prisma.order.updateMany({ where: { id: o.id, token: null }, data: { token: newToken() } })
  return (await prisma.order.findUniqueOrThrow({ where: { id: o.id }, select: { token: true } })).token!
}

const STATUS: Record<string, string> = { EN_ATTENTE: 'En attente de confirmation', CONFIRMEE: 'Confirmée', PRETE: 'Prête', ANNULEE: 'Annulée' }
const statusLabel = (o: Receipt) => STATUS[o.status] ?? (o.mode === 'RETRAIT' ? 'Récupérée' : 'Livrée')
const how = (o: Receipt) => (o.mode === 'RETRAIT' ? ['Retrait en boutique', o.pickupAt ? formatPickup(o.pickupAt) : ''] : ['Livraison', 'Frais communiqués par la boutique'])
const pieces = (o: Receipt) => { const n = o.items.reduce((s, i) => s + i.quantity, 0); return `${n} article${n > 1 ? 's' : ''}` }

// ---------- Image ----------
const require = createRequire(import.meta.url)
const load = (file: string) => { const b = readFileSync(require.resolve(`@fontsource/${file}`)); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }
let fonts: Record<'text' | 'bold' | 'title', opentype.Font> | null = null
// Le texte est converti en tracés : même rendu chez tous les hébergeurs, sans police à installer.
const getFonts = () => (fonts ??= {
  text: load('figtree/files/figtree-latin-500-normal.woff'), bold: load('figtree/files/figtree-latin-700-normal.woff'),
  title: load('bricolage-grotesque/files/bricolage-grotesque-latin-700-normal.woff'),
})
type Style = { font?: 'text' | 'bold' | 'title'; size: number; color?: string; right?: boolean; max?: number }
const clean = (s: string, f: opentype.Font) => [...s.replace(/\s+/g, ' ')].map((c) => (f.charToGlyphIndex(c) ? c : [...c.normalize('NFD')].filter((x) => f.charToGlyphIndex(x)).join(''))).join('')
function write(text: string, x: number, y: number, { font = 'text', size, color = '#22101a', right, max }: Style) {
  const f = getFonts()[font]
  let s = clean(text, f)
  if (max && f.getAdvanceWidth(s, size) > max) { while (s && f.getAdvanceWidth(`${s}…`, size) > max) s = s.slice(0, -1); s = `${s.trimEnd()}…` }
  return `<path fill="${color}" d="${f.getPath(s, right ? x - f.getAdvanceWidth(s, size) : x, y, size).toPathData(1)}"/>`
}
const W = 1080, PAD = 64, HEAD = 250, ROW = 236, MAX_ROWS = 10
const PHOTO = { width: 152, height: 190 }

export async function receiptImage(o: Receipt) {
  const shop = await getShop()
  const brand = shop.siteColor ?? '#7a1039'
  const shown = o.items.slice(0, MAX_ROWS)
  const more = o.items.length - shown.length
  const top = HEAD + 150
  const end = top + shown.length * ROW + (more ? 64 : 0)
  const height = end + 220
  const [title, detail] = how(o)
  const muted = '#6a5761'
  const parts = [
    `<rect width="${W}" height="${height}" fill="#fff"/>`,
    write(shop.name ?? 'Boutique', PAD, 104, { font: 'title', size: 58, max: W - PAD * 2 }),
    write(`Précommande ${o.number}`, PAD, 162, { font: 'bold', size: 36, color: brand }),
    // La tringle du portant, comme sur le site.
    `<rect y="196" width="${W}" height="5" fill="${brand}"/>`,
    write('Cliente', PAD, HEAD + 14, { size: 26, color: muted }), write(`${o.user.firstName} ${o.user.lastName}`, PAD, HEAD + 56, { font: 'bold', size: 31, max: 350 }),
    write(title, 450, HEAD + 14, { size: 26, color: muted }), write(detail, 450, HEAD + 56, { font: 'bold', size: 31, max: W - PAD - 450 }),
    ...(o.readyOn ? [write(`Prête vers le ${formatDay(o.readyOn)} (estimation)`, 450, HEAD + 98, { size: 26, color: muted, max: W - PAD - 450 })] : []),
  ]
  shown.forEach((i, n) => {
    const y = top + n * ROW, x = PAD + PHOTO.width + 34
    parts.push(
      `<rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="2" fill="#e5dde2"/><rect x="${PAD}" y="${y + 23}" width="${PHOTO.width}" height="${PHOTO.height}" fill="#f5f1f4"/>`,
      write(i.name, x, y + 88, { font: 'bold', size: 36, max: W - PAD - x }),
      write(`${i.size ? `Taille ${i.size}, ` : ''}${i.quantity} × ${formatFcfa(i.price)}`, x, y + 134, { size: 29, color: muted, max: 430 }),
      write(formatFcfa(i.price * i.quantity), W - PAD, y + 182, { font: 'bold', size: 34, right: true }),
    )
  })
  if (more) parts.push(write(`Et ${more} autre${more > 1 ? 's' : ''} article${more > 1 ? 's' : ''}, à voir dans le message`, PAD, end - 14, { size: 28, color: muted }))
  parts.push(
    `<rect x="${PAD}" y="${end}" width="${W - PAD * 2}" height="4" fill="#22101a"/>`,
    write(`Total, ${pieces(o)}`, PAD, end + 78, { font: 'bold', size: 36 }), write(formatFcfa(o.total), W - PAD, end + 82, { font: 'title', size: 54, color: brand, right: true }),
    write(o.mode === 'RETRAIT' ? 'Rien n’a été payé en ligne.' : 'Rien n’a été payé en ligne. Frais de livraison non compris.', PAD, end + 146, { size: 27, color: muted }),
  )
  const photos = await Promise.all(shown.map(async (i, n) => {
    const file = i.image && path.join(env.uploadDir, `${path.basename(i.image)}-400.webp`)
    if (!file || !existsSync(file)) return null
    return { input: await sharp(file).resize({ ...PHOTO, fit: 'cover', position: 'top' }).toBuffer(), left: PAD, top: top + n * ROW + 23 }
  }).map((p) => p.catch(() => null)))
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}">${parts.join('')}</svg>`
  return sharp(Buffer.from(svg)).composite(photos.filter((p) => p !== null)).flatten({ background: '#ffffff' }).jpeg({ quality: 84, mozjpeg: true }).toBuffer()
}

// ---------- Page ----------
export async function receiptPage(o: Receipt) {
  const shop = await getShop()
  const url = receiptUrl(o.token!)
  const title = `Précommande ${o.number}${shop.name ? `, ${shop.name}` : ''}`
  const [mode, detail] = how(o)
  const rows = o.items.map((i) => `<li>${i.image ? `<img src="${e(i.image)}-400.webp" alt="" width="80" height="100" loading="lazy">` : '<span class="vide"></span>'}<div><a href="/article/${e(i.slug)}">${e(i.name)}</a><p>${i.size ? `Taille ${e(i.size)}, ` : ''}${i.quantity} × ${formatFcfa(i.price)}</p></div><strong>${formatFcfa(i.price * i.quantity)}</strong></li>`).join('')
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(title)}</title><meta name="robots" content="noindex, nofollow"><meta name="referrer" content="no-referrer"><link rel="icon" href="/favicon.svg">
<meta property="og:type" content="website"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(`${pieces(o)}, ${formatFcfa(o.total)}. ${mode}.`)}">
<meta property="og:url" content="${e(url)}"><meta property="og:image" content="${e(url)}.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="${W}">
<style>
:root{color-scheme:light dark;--fond:#fff;--texte:#22101a;--doux:#6a5761;--filet:#e5dde2;--marque:#7a1039}
@media(prefers-color-scheme:dark){:root{--fond:#000;--texte:#f7f0f3;--doux:#b9a8b0;--filet:#33282e;--marque:#f29ab8}}
*{box-sizing:border-box}body{margin:0;background:var(--fond);color:var(--texte);font:1rem/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:40rem;margin:0 auto;padding:1.5rem 1rem 4rem}header{border-bottom:3px solid var(--marque);padding-bottom:1rem}
h1{font-size:1.75rem;line-height:1.1;letter-spacing:-.02em;margin:.25rem 0}p{margin:0}.doux,li p,dt{color:var(--doux)}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:1rem;margin:1.5rem 0}dd{margin:0;font-weight:600}
ul{list-style:none;margin:0;padding:0}li{display:grid;grid-template-columns:5rem 1fr auto;gap:1rem;padding:1rem 0;border-top:1px solid var(--filet);font-variant-numeric:tabular-nums}
li img,.vide{width:5rem;height:6.25rem;object-fit:cover;object-position:top;background:var(--filet)}li a{color:inherit;font-weight:600}li strong{white-space:nowrap}
.total{display:flex;justify-content:space-between;border-top:2px solid;padding-top:1rem;font-size:1.25rem;font-weight:700}
.lien{display:inline-flex;align-items:center;min-height:2.75rem;margin-top:1.5rem;color:var(--marque);font-weight:600;text-underline-offset:4px}
</style></head><body><main>
<header><p>${e(shop.name ?? 'Boutique')}</p><h1>Précommande ${e(o.number)}</h1><p class="doux">${e(statusLabel(o))}</p></header>
<dl><div><dt>Cliente</dt><dd>${e(`${o.user.firstName} ${o.user.lastName}`)}</dd></div><div><dt>${mode}</dt><dd>${e(detail)}</dd></div>${o.readyOn ? `<div><dt>Prête vers le (estimation)</dt><dd>${formatDay(o.readyOn)}</dd></div>` : ''}</dl>
<ul>${rows}</ul><p class="total"><span>Total</span><span>${formatFcfa(o.total)}</span></p>
<p class="doux">${o.mode === 'LIVRAISON' ? 'Les frais de livraison ne sont pas compris dans le total. ' : ''}Rien n’a été payé en ligne.</p>
<a class="lien" href="${e(url)}.jpg">Voir le bon en image</a>
</main></body></html>`
}

/** Bon introuvable : lien incomplet, ou précommande effacée. */
export const receiptMissing = () => `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Bon introuvable</title><meta name="robots" content="noindex, nofollow"><link rel="icon" href="/favicon.svg">
<style>:root{color-scheme:light dark}body{margin:0;font:1rem/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}main{max-width:32rem;margin:0 auto;padding:3rem 1rem}h1{font-size:1.75rem;line-height:1.1;margin:0 0 .75rem}a{display:inline-flex;align-items:center;min-height:2.75rem;margin-top:1rem;font-weight:600;color:inherit;text-underline-offset:4px}</style>
</head><body><main><h1>Bon introuvable</h1><p>Ce lien est incomplet ou n’est plus valable. Vérifiez qu’il a été copié en entier, ou retrouvez vos précommandes dans votre compte.</p><a href="/compte">Mes précommandes</a></main></body></html>`
