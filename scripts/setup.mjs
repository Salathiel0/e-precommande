// Crée .env avec des secrets forts. Ne remplace jamais un .env existant.
import { randomBytes, randomInt } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { generateVAPIDKeys } from 'web-push'

if (existsSync('.env')) {
  console.log('.env existe déjà, il est conservé.')
} else {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const password = Array.from({ length: 18 }, () => alphabet[randomInt(alphabet.length)]).join('') + '-' + randomInt(10, 99)
  const keys = generateVAPIDKeys()
  const values = {
    JWT_SECRET: randomBytes(48).toString('base64url'),
    ADMIN_PASSWORD: password,
    VAPID_PUBLIC_KEY: keys.publicKey,
    VAPID_PRIVATE_KEY: keys.privateKey,
  }
  let text = readFileSync('.env.example', 'utf8')
  for (const [k, v] of Object.entries(values)) text = text.replace(new RegExp(`^${k}=.*$`, 'm'), `${k}=${v}`)
  writeFileSync('.env', text)
  console.log('.env créé. Le mot de passe admin se trouve à la ligne ADMIN_PASSWORD.')
}
