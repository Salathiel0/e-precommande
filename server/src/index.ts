import { createApp } from './app'
import { env } from './lib/env'
import { prisma } from './lib/prisma'
import { completeImages } from './services/images'
import { startReminders } from './services/reminders'

await completeImages()
const server = createApp().listen(env.PORT, () => console.log(`Serveur prêt : http://localhost:${env.PORT}`))
startReminders()
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => {
    server.close()
    server.closeAllConnections()
    void prisma.$disconnect().finally(() => process.exit(0))
  })
