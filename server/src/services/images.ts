import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, rm } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { env } from '../lib/env'
import { AppError } from '../lib/errors'
import { prisma } from '../lib/prisma'

export const SIZES = [400, 600, 800, 1600] as const
const FORMATS = new Set(['jpeg', 'png', 'webp', 'heif', 'avif'])
const file = (url: string, suffix: string) => path.join(env.uploadDir, path.basename(url) + suffix)

/** Le type est lu dans le contenu, pas dans l'extension. Les métadonnées (dont la position GPS) sont retirées. */
export async function saveImage(input: Buffer, name: string = randomUUID()): Promise<string> {
  let format: string | undefined
  try { format = (await sharp(input, { limitInputPixels: 60_000_000 }).metadata()).format } catch { /* illisible */ }
  if (!format || !FORMATS.has(format)) throw new AppError(400, 'IMAGE_TYPE', 'Format non accepté. Choisissez une photo JPEG, PNG ou WebP.')
  await mkdir(env.uploadDir, { recursive: true })
  const url = `/uploads/${name}`
  try {
    const base = sharp(input, { limitInputPixels: 60_000_000 }).rotate()
    await Promise.all([
      ...SIZES.map((w) => base.clone().resize({ width: w, withoutEnlargement: true }).webp({ quality: w === 400 ? 72 : 78 }).toFile(file(url, `-${w}.webp`))),
      // WhatsApp lit mal le WebP dans les aperçus : une version JPEG légère sert aux balises Open Graph.
      base.clone().resize({ width: 1200, height: 630, fit: 'cover', position: 'attention' }).flatten({ background: '#ffffff' }).jpeg({ quality: 76 }).toFile(file(url, '-og.jpg')),
    ])
  } catch {
    await deleteImage(url)
    throw new AppError(400, 'IMAGE_TYPE', 'Cette photo est illisible. Essayez avec un autre fichier.')
  }
  return url
}
/** Photos enregistrées avant l'ajout d'une taille : la version manquante est créée au démarrage. */
export async function completeImages() {
  const names = existsSync(env.uploadDir) ? await readdir(env.uploadDir) : []
  const have = new Set(names)
  const missing = names.filter((n) => n.endsWith('-1600.webp')).flatMap((n) => SIZES.filter((w) => !have.has(n.replace('-1600.', `-${w}.`))).map((w) => [n, w] as const))
  for (let i = 0; i < missing.length; i += 6)
    await Promise.all(missing.slice(i, i + 6).map(([n, w]) =>
      sharp(path.join(env.uploadDir, n)).resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(env.uploadDir, n.replace('-1600.', `-${w}.`))).catch((e) => console.error(e))))
}
export const imageExists = (url: string) => existsSync(file(url, '-400.webp'))
export const deleteImage = (url: string) =>
  Promise.all([...SIZES.map((w) => `-${w}.webp`), '-og.jpg'].map((s) => rm(file(url, s), { force: true })))

/** Efface les fichiers qui ne servent plus nulle part, y compris dans l'historique des précommandes. */
export async function cleanupImages(urls: (string | null | undefined)[]) {
  for (const url of new Set(urls.filter((u): u is string => !!u))) {
    const [a, b, c, d, shop] = await Promise.all([
      prisma.productImage.count({ where: { url } }), prisma.orderItem.count({ where: { image: url } }),
      prisma.category.count({ where: { image: url } }), prisma.notification.count({ where: { image: url } }), prisma.shopSettings.findUnique({ where: { id: 1 } }),
    ])
    if (!a && !b && !c && !d && shop?.logo !== url && !shop?.photos.includes(url)) await deleteImage(url)
  }
}
export function assertImages(urls: string[]) {
  if (urls.some((u) => !imageExists(u))) throw new AppError(400, 'IMAGE_MISSING', 'Une photo est introuvable. Ajoutez-la de nouveau.')
}
