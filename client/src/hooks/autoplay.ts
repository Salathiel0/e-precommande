import { useEffect, useRef, useState, type RefObject } from 'react'

/**
 * Avance seul toutes les `ms`, tant que la partie est à l'écran. Attend si la visiteuse touche, survole un lien ou navigue au clavier.
 * Quand l'appareil demande moins de mouvements, chaque partie change sans glisser (voir `step`).
 */
export function useAutoplay(box: RefObject<HTMLElement | null>, step: () => void, enabled: boolean, ms = 2500) {
  const [playing, setPlaying] = useState(true)
  const latest = useRef(step)
  useEffect(() => { latest.current = step })
  useEffect(() => {
    const el = box.current
    if (!el || !playing || !enabled) return
    let due = Date.now() + ms, visible = false, held = false
    const wait = () => { due = Date.now() + ms }
    const hold = () => { held = true; wait() }
    const release = () => { held = false; wait() }
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wait() }, { threshold: 0.4 })
    seen.observe(el)
    const canHover = matchMedia('(hover: hover)').matches
    const busy = () => held || !visible || document.hidden || !!el.querySelector(':focus-visible') || (canHover && !!el.querySelector('a:hover, button:hover'))
    const timer = setInterval(() => { if (busy()) wait(); else if (Date.now() >= due) { wait(); latest.current() } }, 250)
    el.addEventListener('pointerdown', hold)
    el.addEventListener('wheel', wait, { passive: true })
    addEventListener('pointerup', release)
    addEventListener('pointercancel', release)
    return () => {
      clearInterval(timer); seen.disconnect()
      el.removeEventListener('pointerdown', hold); el.removeEventListener('wheel', wait)
      removeEventListener('pointerup', release); removeEventListener('pointercancel', release)
    }
  }, [box, playing, enabled, ms])
  return { playing, toggle: () => setPlaying((v) => !v) }
}
