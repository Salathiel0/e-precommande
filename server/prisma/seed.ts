// Crée le compte admin et la fiche boutique. Avec --reset, remet le compte admin sur les valeurs du .env.
import { env } from '../src/lib/env'
import { prisma } from '../src/lib/prisma'
import { normalizeWhatsapp } from '../src/lib/text'
import { hashPassword } from '../src/services/users'

const whatsapp = normalizeWhatsapp(env.ADMIN_WHATSAPP)
if (!whatsapp || env.ADMIN_PASSWORD.length < 12) {
  console.error('Renseignez ADMIN_WHATSAPP (format +225…) et ADMIN_PASSWORD (12 caractères minimum) dans .env.')
  process.exit(1)
}
await prisma.shopSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} })
const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } })
if (!admin) {
  if (await prisma.user.findUnique({ where: { whatsapp } })) {
    console.error('Le numéro ADMIN_WHATSAPP appartient déjà à une cliente. Choisissez-en un autre dans .env.')
    process.exit(1)
  }
  await prisma.user.create({ data: { firstName: 'Admin', lastName: 'Boutique', whatsapp, role: 'ADMIN', passwordHash: await hashPassword(env.ADMIN_PASSWORD) } })
  console.log('Compte admin créé.')
} else if (process.argv.includes('--reset')) {
  await prisma.user.update({ where: { id: admin.id }, data: { whatsapp, passwordHash: await hashPassword(env.ADMIN_PASSWORD), tokenVersion: { increment: 1 } } })
  console.log('Compte admin remis sur les valeurs du .env.')
} else console.log('Un compte admin existe déjà, il est conservé.')
await prisma.$disconnect()
