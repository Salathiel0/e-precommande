import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { config } from 'dotenv'
import { z } from 'zod'

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
config({ path: path.resolve(serverRoot, '../.env'), quiet: true })

const schema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().default(4000),
  PUBLIC_URL: z.string().default('http://localhost:4000').transform((v) => v.replace(/\/$/, '')),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:4000'),
  DATABASE_URL: z.string().default('file:./prisma/data.db'),
  UPLOAD_DIR: z.string().default(''),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET manque : lancez « npm run setup ».'),
  ADMIN_WHATSAPP: z.string().default(''),
  ADMIN_PASSWORD: z.string().default(''),
  WHATSAPP_TOKEN: z.string().default(''),
  WHATSAPP_PHONE_ID: z.string().default(''),
  WHATSAPP_TEMPLATE: z.string().default(''),
  WHATSAPP_TEMPLATE_LANG: z.string().default('fr'),
  WHATSAPP_API_VERSION: z.string().default('v23.0'),
  VAPID_PUBLIC_KEY: z.string().default(''),
  VAPID_PRIVATE_KEY: z.string().default(''),
  VAPID_SUBJECT: z.string().default('mailto:contact@example.com'),
})
const parsed = schema.safeParse(process.env)
if (!parsed.success) {
  console.error('Configuration incomplète :\n' + parsed.error.issues.map((i) => `- ${i.path.join('.')} : ${i.message}`).join('\n'))
  process.exit(1)
}
export const env = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  uploadDir: parsed.data.UPLOAD_DIR ? path.resolve(parsed.data.UPLOAD_DIR) : path.join(serverRoot, 'uploads'),
  clientDist: path.resolve(serverRoot, '../client/dist'),
  origins: [...parsed.data.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean), parsed.data.PUBLIC_URL],
  // Envoi automatique des précommandes, si l'API de Meta est réglée. Le modèle est obligatoire : sans lui, Meta
  // accepte le message sans le livrer, et la cliente croirait à tort que la boutique l'a reçu.
  get whatsappAuto(): boolean { return !!(this.WHATSAPP_TOKEN && this.WHATSAPP_PHONE_ID && this.WHATSAPP_TEMPLATE) },
  // Le cookie « secure » suit l'adresse publique : HTTPS en ligne, HTTP en local.
  secureCookies: parsed.data.PUBLIC_URL.startsWith('https://'),
}
