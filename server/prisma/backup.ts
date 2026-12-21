// Copie la base (même serveur allumé) et les photos dans backups/<date>.
import { existsSync } from 'node:fs'
import { cp, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { env } from '../src/lib/env'
import { prisma } from '../src/lib/prisma'

const dir = path.resolve('../backups', new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-'))
await mkdir(dir, { recursive: true })
await prisma.$executeRawUnsafe(`VACUUM INTO '${path.join(dir, 'data.db').replace(/'/g, "''")}'`)
if (existsSync(env.uploadDir)) await cp(env.uploadDir, path.join(dir, 'uploads'), { recursive: true })
console.log(`Sauvegarde créée : ${dir}`)
await prisma.$disconnect()
