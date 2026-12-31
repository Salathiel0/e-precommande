import type { Locale, Mode, OrderStatus } from './domain'

type Msg = { title: string; message: string }
/** `eve` : la veille du retrait ; `day` : le jour même. */
export type ReminderWhen = 'eve' | 'day'
type Dict = { status: (n: string, s: OrderStatus, m: Mode) => Msg; product: (name: string, price: string) => Msg; reminder: (n: string, when: ReminderWhen, time: string) => Msg; code: (c: string) => string; test: Msg }

/** Textes des notifications, écrits dans la langue choisie par la cliente. */
export const messages: Record<Locale, Dict> = {
  fr: {
    status: (n, s, m) => ({
      title: { EN_ATTENTE: 'Précommande reçue', CONFIRMEE: 'Précommande confirmée', PRETE: m === 'RETRAIT' ? 'Prête en boutique' : 'Prête pour la livraison', TERMINEE: m === 'RETRAIT' ? 'Précommande récupérée' : 'Précommande livrée', ANNULEE: 'Précommande annulée' }[s],
      message: { EN_ATTENTE: `La boutique a bien reçu ${n}.`, CONFIRMEE: `La boutique prépare ${n}.`, PRETE: m === 'RETRAIT' ? `${n} vous attend en boutique.` : `${n} est prête à partir. La boutique vous contacte pour la livraison.`, TERMINEE: `Merci ! Dites-nous ce que vous pensez de ${n}.`, ANNULEE: `${n} a été annulée. Écrivez à la boutique pour en savoir plus.` }[s],
    }),
    product: (name, price) => ({ title: 'Nouvel article', message: `${name}, ${price}` }),
    code: (c) => ` Votre code de remise : ${c}.`,
    test: { title: 'Notifications activées', message: 'Tout fonctionne : vous serez prévenue ici et sur cet appareil.' },
    reminder: (n, w, time) => ({ title: w === 'eve' ? 'Retrait demain' : 'Retrait aujourd’hui', message: `Le retrait de ${n} est prévu ${w === 'eve' ? 'demain' : 'aujourd’hui'} à ${time}, en boutique.` }),
  },
  en: {
    status: (n, s, m) => ({
      title: { EN_ATTENTE: 'Pre-order received', CONFIRMEE: 'Pre-order confirmed', PRETE: m === 'RETRAIT' ? 'Ready in store' : 'Ready for delivery', TERMINEE: m === 'RETRAIT' ? 'Pre-order collected' : 'Pre-order delivered', ANNULEE: 'Pre-order cancelled' }[s],
      message: { EN_ATTENTE: `The shop has received ${n}.`, CONFIRMEE: `The shop is preparing ${n}.`, PRETE: m === 'RETRAIT' ? `${n} is waiting for you in store.` : `${n} is ready to leave. The shop will contact you about delivery.`, TERMINEE: `Thank you! Tell us what you think of ${n}.`, ANNULEE: `${n} was cancelled. Message the shop to find out more.` }[s],
    }),
    product: (name, price) => ({ title: 'New item', message: `${name}, ${price}` }),
    code: (c) => ` Your handover code: ${c}.`,
    test: { title: 'Notifications on', message: 'Everything works: you will be notified here and on this device.' },
    reminder: (n, w, time) => ({ title: w === 'eve' ? 'Pickup tomorrow' : 'Pickup today', message: `Pickup of ${n} is planned ${w === 'eve' ? 'tomorrow' : 'today'} at ${time}, in store.` }),
  },
  es: {
    status: (n, s, m) => ({
      title: { EN_ATTENTE: 'Reserva recibida', CONFIRMEE: 'Reserva confirmada', PRETE: m === 'RETRAIT' ? 'Lista en la tienda' : 'Lista para la entrega', TERMINEE: m === 'RETRAIT' ? 'Reserva recogida' : 'Reserva entregada', ANNULEE: 'Reserva cancelada' }[s],
      message: { EN_ATTENTE: `La tienda ha recibido ${n}.`, CONFIRMEE: `La tienda está preparando ${n}.`, PRETE: m === 'RETRAIT' ? `${n} le espera en la tienda.` : `${n} está lista para salir. La tienda le escribirá para la entrega.`, TERMINEE: `¡Gracias! Cuéntenos qué le parece ${n}.`, ANNULEE: `${n} se ha cancelado. Escriba a la tienda para saber más.` }[s],
    }),
    product: (name, price) => ({ title: 'Nuevo artículo', message: `${name}, ${price}` }),
    code: (c) => ` Su código de entrega: ${c}.`,
    test: { title: 'Notificaciones activadas', message: 'Todo funciona: recibirá los avisos aquí y en este dispositivo.' },
    reminder: (n, w, time) => ({ title: w === 'eve' ? 'Recogida mañana' : 'Recogida hoy', message: `La recogida de ${n} está prevista ${w === 'eve' ? 'mañana' : 'hoy'} a las ${time}, en la tienda.` }),
  },
  zh: {
    status: (n, s, m) => ({
      title: { EN_ATTENTE: '已收到预订', CONFIRMEE: '预订已确认', PRETE: m === 'RETRAIT' ? '可到店取货' : '准备配送', TERMINEE: m === 'RETRAIT' ? '已取货' : '已送达', ANNULEE: '预订已取消' }[s],
      message: { EN_ATTENTE: `店铺已收到 ${n}。`, CONFIRMEE: `店铺正在准备 ${n}。`, PRETE: m === 'RETRAIT' ? `${n} 已在店内等您领取。` : `${n} 已备好，店铺将与您联系配送。`, TERMINEE: `谢谢！欢迎评价 ${n}。`, ANNULEE: `${n} 已取消，详情请联系店铺。` }[s],
    }),
    product: (name, price) => ({ title: '新品上架', message: `${name}，${price}` }),
    code: (c) => ` 您的取货码：${c}。`,
    test: { title: '通知已开启', message: '一切正常：您将在这里和此设备上收到通知。' },
    reminder: (n, w, time) => ({ title: w === 'eve' ? '明天取货' : '今天取货', message: `${n} 预计${w === 'eve' ? '明天' : '今天'} ${time} 到店取货。` }),
  },
}
