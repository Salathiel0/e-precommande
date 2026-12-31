import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { fcfa } from '@/lib/format'
import type { Category, Product } from '@/lib/types'
import { AutoplayButton } from './AutoplayButton'
import { Photo } from './bits'

/** Pixels par seconde : assez lent pour lire les noms et les prix. */
const SPEED = 40

/**
 * « Par quoi commencer ? » : les catégories, puis quelques articles, à la file, qui défilent sans arrêt.
 * La liste est doublée : arrivée au bout de la première, la bande repart de la seconde sans saut visible.
 * On peut toujours glisser du doigt. Le défilement s'arrête au toucher, au survol, au clavier, hors écran,
 * et quand l'appareil demande moins de mouvements.
 */
export function StartStrip({ categories, products }: { categories: Category[]; products: Product[] }) {
  const { t } = useTranslation()
  const box = useRef<HTMLElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [overflows, setOverflows] = useState(false)
  const [playing, setPlaying] = useState(true)
  const cards = [
    ...categories.map((c) => ({ key: `c${c.id}`, to: `/catalogue?categorie=${c.slug}`, image: c.image, name: c.name, detail: t('home.items', { count: c.count }) })),
    ...products.map((p) => ({ key: `p${p.id}`, to: `/article/${p.slug}`, image: p.images[0], name: p.name, detail: fcfa(p.price) })),
  ]
  const n = cards.length
  useEffect(() => {
    const el = list.current!
    // Une copie de la liste dépasse-t-elle l'écran ? Sinon rien ne défile, et la seconde copie reste cachée.
    const measure = () => {
      const a = el.children[0] as HTMLElement | undefined, b = el.children[n - 1] as HTMLElement | undefined
      setOverflows(!!a && !!b && b.offsetLeft + b.offsetWidth - a.offsetLeft > el.clientWidth + 4)
    }
    const o = new ResizeObserver(measure)
    o.observe(el)
    return () => o.disconnect()
  }, [n])
  useEffect(() => {
    const el = list.current, section = box.current
    if (!el || !section || !overflows || !playing || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0, last = 0, held = false, visible = false, carry = 0
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting }, { threshold: 0.2 })
    seen.observe(section)
    const canHover = matchMedia('(hover: hover)').matches
    const hold = () => { held = true }
    const release = () => { held = false }
    const tick = (now: number) => {
      const dt = last ? Math.min(now - last, 64) : 0
      last = now
      const busy = held || !visible || document.hidden || !!el.querySelector(':focus-visible') || (canHover && el.matches(':hover'))
      if (!busy) {
        // scrollLeft s'arrondit au pixel : on garde le reste pour un mouvement régulier.
        carry += (SPEED * dt) / 1000
        const step = Math.floor(carry)
        carry -= step
        // Écart entre le premier article et sa copie : à cette distance, la bande est revenue à son début.
        const period = (el.children[n] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft
        const next = el.scrollLeft + step
        el.scrollLeft = next >= period ? next - period : next
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    el.addEventListener('pointerdown', hold)
    el.addEventListener('touchstart', hold, { passive: true })
    addEventListener('pointerup', release); addEventListener('pointercancel', release); addEventListener('touchend', release)
    return () => {
      cancelAnimationFrame(frame); seen.disconnect()
      el.removeEventListener('pointerdown', hold); el.removeEventListener('touchstart', hold)
      removeEventListener('pointerup', release); removeEventListener('pointercancel', release); removeEventListener('touchend', release)
    }
  }, [overflows, playing, n])
  return (
    <section ref={box} className="bg-surface py-14 lg:py-20">
      <div className="wrap">
        <div className="flex min-h-11 items-center justify-between gap-4"><h2 className="text-3xl sm:text-4xl">{t('home.categories')}</h2>{overflows && <AutoplayButton playing={playing} toggle={() => setPlaying((v) => !v)} />}</div>
        <ul ref={list} className="no-bar -mx-4 mt-7 flex gap-3 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:gap-4 lg:px-0">
          {[0, 1].map((copy) => cards.map((c) => (
            // La seconde copie ne sert qu'à boucler : invisible pour les lecteurs d'écran et le clavier.
            <li key={`${copy}-${c.key}`} aria-hidden={copy === 1 || undefined} className={`w-[38vw] max-w-52 shrink-0 lg:w-[18.5%] lg:max-w-none ${copy === 1 && !overflows ? 'hidden' : ''}`}>
              <Link to={c.to} tabIndex={copy === 1 ? -1 : undefined} className="group block">
                <Photo src={c.image} alt="" sizes="(min-width: 1024px) 18vw, 38vw" ratio="aspect-[3/4]" />
                <span className="mt-3 block font-semibold leading-snug underline-offset-4 group-hover:underline">{c.name}</span>
                <span className="num text-sm text-muted-foreground">{c.detail}</span>
              </Link>
            </li>
          )))}
        </ul>
      </div>
    </section>
  )
}
