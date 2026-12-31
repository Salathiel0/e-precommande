/** Onglet ouvert pendant le clic, sinon le navigateur le bloque. Il patiente, puis rejoint la conversation de la boutique. */
export function openWaitingTab(title: string, text: string) {
  const tab = window.open('', '_blank')
  if (!tab) return null
  try {
    tab.opener = null
    const d = tab.document
    const dark = matchMedia('(prefers-color-scheme: dark)').matches
    d.title = 'WhatsApp'
    const meta = Object.assign(d.createElement('meta'), { name: 'viewport', content: 'width=device-width, initial-scale=1' })
    d.head.append(meta)
    Object.assign(d.body.style, { margin: '0', minHeight: '100vh', display: 'grid', alignContent: 'center', padding: '0 24px', font: '18px/1.5 system-ui, sans-serif', background: dark ? '#000' : '#fff', color: dark ? '#f7f0f3' : '#22101a' })
    const h = Object.assign(d.createElement('h1'), { textContent: title }), p = Object.assign(d.createElement('p'), { textContent: text })
    Object.assign(h.style, { fontSize: '28px', lineHeight: '1.1', margin: '0 0 12px' })
    p.style.margin = '0'
    d.body.append(h, p)
  } catch { /* l'écran d'attente est facultatif */ }
  return tab
}

/** Téléphone : l'application WhatsApp s'ouvre directement, sans page intermédiaire, et le site reste sur la confirmation. */
export const isPhone = () => matchMedia('(pointer: coarse)').matches && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
/** https://wa.me/225…?text=… devient whatsapp://send?phone=225…&text=… */
export function appLink(url: string) {
  const u = new URL(url)
  return `whatsapp://send?phone=${u.pathname.replace(/\D/g, '')}&text=${encodeURIComponent(u.searchParams.get('text') ?? '')}`
}
