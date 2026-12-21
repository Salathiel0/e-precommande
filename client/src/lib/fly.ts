/** La photo rejoint le panier visible à l'écran. Animation du navigateur : aucune bibliothèque à télécharger. */
export function flyToCart(from: HTMLElement | null) {
  const target = [...document.querySelectorAll<HTMLElement>('[data-cart-target]')].find((e) => e.offsetParent !== null || e.getClientRects().length)
  if (!from || !target || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const a = from.getBoundingClientRect(), b = target.getBoundingClientRect()
  const ghost = from.cloneNode() as HTMLElement
  Object.assign(ghost.style, { position: 'fixed', left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, zIndex: '60', margin: '0', pointerEvents: 'none', transformOrigin: 'top left' })
  ghost.setAttribute('aria-hidden', 'true')
  document.body.append(ghost)
  const end = `translate(${b.left + b.width / 2 - 14 - a.left}px, ${b.top + 8 - a.top}px) scale(${28 / a.width})`
  ghost.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.5 }, { transform: end, opacity: 0.3 }], { duration: 300, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' }).finished.finally(() => ghost.remove())
}
