import { formatTime } from '../lib/dates'
import type { Locale } from '../lib/domain'
import { messages, type ReminderWhen } from '../lib/messages'
import { prisma } from '../lib/prisma'
import { notify, notifyAdmins } from './notifications'

/**
 * Rappels de retrait en boutique, pour la cliente et pour l'admin :
 * la veille à partir de 10 h, puis le jour même à partir de 8 h (au plus tard une heure avant le retrait).
 * Heures d'Abidjan, égales à l'UTC toute l'année.
 */
const HOUR = 3600_000
const EVE_HOUR = 10
const DAY_HOUR = 8
const EVERY = 5 * 60_000
const OPEN = ['EN_ATTENTE', 'CONFIRMEE', 'PRETE']

export function reminderTimes(pickupAt: Date) {
  const midnight = Date.UTC(pickupAt.getUTCFullYear(), pickupAt.getUTCMonth(), pickupAt.getUTCDate())
  return {
    eve: new Date(midnight - 24 * HOUR + EVE_HOUR * HOUR),
    day: new Date(Math.min(midnight + DAY_HOUR * HOUR, pickupAt.getTime() - HOUR)),
  }
}

type Due = { id: number; number: string; code: string; status: string; pickupAt: Date; createdAt: Date; user: { id: number; firstName: string; lastName: string; locale: string; prefStatus: boolean } }

async function remind(o: Due, when: ReminderWhen, at: Date, now: Date) {
  const field = when === 'eve' ? 'reminderEveAt' : 'reminderDayAt'
  // Réservé d'abord : deux passages simultanés n'envoient jamais deux fois le même rappel.
  const { count } = await prisma.order.updateMany({ where: { id: o.id, [field]: null }, data: { [field]: now } })
  // Une précommande passée après l'heure du rappel ne le reçoit pas : la cliente vient de choisir sa date.
  if (!count || o.createdAt >= at) return
  const time = formatTime(o.pickupAt)
  if (o.user.prefStatus) {
    const dict = messages[o.user.locale as Locale], m = dict.reminder(o.number, when, time)
    if (o.code) m.message += dict.code(o.code)
    await notify([o.user.id], { type: 'REMINDER', link: `/compte/precommandes/${o.number}`, ...m })
  }
  await notifyAdmins({
    type: 'REMINDER', link: `/admin/precommandes/${o.number}`,
    title: `Retrait ${when === 'eve' ? 'demain' : 'aujourd’hui'} : ${o.number}`,
    message: `${o.user.firstName} ${o.user.lastName} vient récupérer sa précommande à ${time}.${o.status === 'PRETE' ? '' : ' Elle n’est pas encore marquée prête.'}`,
  })
}

/** Envoie les rappels arrivés à échéance. Renvoie le nombre de rappels traités. */
export async function sendReminders(now = new Date()) {
  const orders = await prisma.order.findMany({
    where: {
      mode: 'RETRAIT', isDemo: false, status: { in: OPEN },
      pickupAt: { gt: now, lte: new Date(now.getTime() + 48 * HOUR) },
      OR: [{ reminderEveAt: null }, { reminderDayAt: null }],
    },
    select: { id: true, number: true, code: true, status: true, pickupAt: true, createdAt: true, reminderEveAt: true, reminderDayAt: true, user: { select: { id: true, firstName: true, lastName: true, locale: true, prefStatus: true } } },
  })
  let sent = 0
  for (const o of orders) {
    const { eve, day } = reminderTimes(o.pickupAt!)
    const due = { ...o, pickupAt: o.pickupAt! }
    // Le rappel du jour remplace celui de la veille quand le serveur n'a pas tourné entre les deux.
    if (!o.reminderDayAt && now >= day) { await remind(due, 'day', day, now); sent++ }
    else if (!o.reminderEveAt && now >= eve && now < day) { await remind(due, 'eve', eve, now); sent++ }
  }
  return sent
}

/** Vérifie les rappels au démarrage, puis toutes les 5 minutes. */
export function startReminders() {
  let running = false
  const run = async () => {
    if (running) return
    running = true
    try { await sendReminders() } catch (e) { console.error('Rappels de retrait :', e instanceof Error ? e.message : e) } finally { running = false }
  }
  void run()
  setInterval(run, EVERY).unref()
}
