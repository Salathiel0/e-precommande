import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAutoplay } from '@/hooks/autoplay'
import { fcfa } from '@/lib/format'
import type { Category, Product } from '@/lib/types'
import { AutoplayButton } from './AutoplayButton'
import { Photo } from './bits'

/** « Par quoi commencer ? » : les catégories, puis quelques articles, dans une bande qui avance seule. */
export function StartStrip({ categories, products }: { categories: Category[]; products: Product[] }) {
  const { t } = useTranslation()
  const box = useRef<HTMLElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [overflows, setOverflows] = useState(false)
  useEffect(() => {
    const el = list.current!
    const o = new ResizeObserver(() => setOverflows(el.scrollWidth > el.clientWidth + 4))
    o.observe(el)
    return () => o.disconnect()
  }, [])
  const { playing, toggle } = useAutoplay(box, () => {
    const el = list.current
    const [a, b] = el?.children ?? []
    if (!el || !a || !b) return
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 8
    const left = end ? 0 : el.scrollLeft + b.getBoundingClientRect().left - a.getBoundingClientRect().left
    // Moins de mouvements demandés : un fondu remplace le glissement.
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ left, behavior: still ? 'instant' : 'smooth' })
    if (still) el.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 450, easing: 'ease-out' })
  }, overflows, 3000)
  const cards = [
    ...categories.map((c) => ({ key: `c${c.id}`, to: `/catalogue?categorie=${c.slug}`, image: c.image, name: c.name, detail: t('home.items', { count: c.count }) })),
    ...products.map((p) => ({ key: `p${p.id}`, to: `/article/${p.slug}`, image: p.images[0], name: p.name, detail: fcfa(p.price) })),
  ]
  return (
    <section ref={box} className="bg-surface py-14 lg:py-20">
      <div className="wrap">
        <div className="flex min-h-11 items-center justify-between gap-4"><h2 className="text-3xl sm:text-4xl">{t('home.categories')}</h2>{overflows && <AutoplayButton playing={playing} toggle={toggle} />}</div>
        <ul ref={list} className="no-bar -mx-4 mt-7 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:gap-4 lg:px-0">
          {cards.map((c) => (
            <li key={c.key} className="w-[38vw] max-w-52 shrink-0 snap-start lg:w-[18.5%] lg:max-w-none">
              <Link to={c.to} className="group block">
                <Photo src={c.image} alt="" sizes="(min-width: 1024px) 18vw, 38vw" ratio="aspect-[3/4]" />
                <span className="mt-3 block font-semibold leading-snug underline-offset-4 group-hover:underline">{c.name}</span>
                <span className="num text-sm text-muted-foreground">{c.detail}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
