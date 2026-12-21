const fr = (o: Intl.DateTimeFormatOptions) => (d: Date) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Africa/Abidjan', ...o }).format(d)
/** Dates des messages envoyés à la boutique, toujours en français et à l'heure d'Abidjan. */
export const formatDay = fr({ weekday: 'long', day: 'numeric', month: 'long' })
export const formatTime = fr({ hour: '2-digit', minute: '2-digit' })
export const formatPickup = (d: Date) => `${formatDay(d)} à ${formatTime(d)}`
export const formatStamp = fr({ day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
