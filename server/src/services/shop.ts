import type { z } from 'zod'
import type { ShopSettings } from '../../generated/prisma/client'
import { DEFAULT_HOURS, type Hours } from '../lib/domain'
import { env } from '../lib/env'
import { prisma } from '../lib/prisma'
import type { shopSchema } from '../schemas'
import { assertImages, cleanupImages } from './images'

export type SizeRow = { size: string; bust: string; waist: string; hips: string }
const present = (s: ShopSettings) => ({
  name: s.name, logo: s.logo, slogan: s.slogan, about: s.about, address: s.address, mapUrl: s.mapUrl, whatsapp: s.whatsapp,
  siteColor: s.siteColor, buttonColor: s.buttonColor, hoursSet: s.hoursSet,
  sizeGuide: JSON.parse(s.sizeGuide) as SizeRow[],
  photos: JSON.parse(s.photos) as string[],
  socials: JSON.parse(s.socials) as { label: string; url: string }[],
  hours: { ...DEFAULT_HOURS, ...(JSON.parse(s.hours) as Hours) },
})
export type Shop = ReturnType<typeof present>

export const getShop = async (): Promise<Shop> =>
  present((await prisma.shopSettings.findUnique({ where: { id: 1 } })) ?? (await prisma.shopSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} })))

/** `whatsappAuto` : le serveur envoie lui-même, le site n'a pas à ouvrir WhatsApp. */
export const publicShop = async () => ({ ...(await getShop()), whatsappAuto: env.whatsappAuto })

export async function updateShop(data: z.output<typeof shopSchema>) {
  const before = await getShop()
  const { photos, socials, hours, sizeGuide, ...rest } = data
  assertImages([...(photos ?? []), ...(data.logo ? [data.logo] : [])])
  await prisma.shopSettings.update({
    where: { id: 1 },
    data: {
      ...rest,
      ...(photos && { photos: JSON.stringify(photos) }), ...(socials && { socials: JSON.stringify(socials) }),
      ...(sizeGuide && { sizeGuide: JSON.stringify(sizeGuide) }),
      ...(hours && { hours: JSON.stringify(hours) }),
    },
  })
  const after = await getShop()
  await cleanupImages([before.logo, ...before.photos].filter((u) => u !== after.logo && !after.photos.includes(u!)))
  return after
}
