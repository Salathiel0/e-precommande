import { AnimatePresence, motion, MotionConfig, useReducedMotion, type PanInfo } from 'motion/react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAutoplay } from '@/hooks/autoplay'
import { fcfa } from '@/lib/format'
import type { Product } from '@/lib/types'
import { AutoplayButton } from './AutoplayButton'
import { Photo } from './bits'
import { Button } from './ui/button'

/** Place de chaque cintre sur la tringle, selon son rang par rapport à l'article choisi. */
const PLACES = {
  front: { x: '0%', scale: 1, rotate: 0, zIndex: 3, opacity: 1 },
  right: { x: '64%', scale: 0.74, rotate: -2.5, zIndex: 1, opacity: 1 },
  left: { x: '-64%', scale: 0.74, rotate: 2.5, zIndex: 2, opacity: 1 },
  back: { x: '0%', scale: 0.6, rotate: 0, zIndex: 0, opacity: 0 },
}
const Hook = () => (
  <svg viewBox="0 0 200 74" className="block w-full text-foreground" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M88 13a12 12 0 1 1 17.5 10.7c-4 2-5.5 4.6-5.5 8.8V38L6 68.5M100 38l94 30.5" />
  </svg>
)

/** Élément signature : les articles phares suspendus à un portant, trois visibles à la fois. Il avance seul ; on peut glisser, toucher ou utiliser les flèches. */
export function Rail({ products, children }: { products: Product[]; children?: ReactNode }) {
  const { t } = useTranslation()
  const reduced = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [swing, setSwing] = useState(0)
  const dragged = useRef(false)
  const box = useRef<HTMLElement>(null)
  const n = products.length
  const current = products[index]
  const go = (i: number, direction: number) => { if (n < 2) return; setIndex((i + n) % n); setSwing(direction || 1) }
  const place = (i: number) => { const d = (i - index + n) % n; return d === 0 ? 'front' : d === 1 ? 'right' : d === n - 1 ? 'left' : 'back' }
  const { playing, toggle } = useAutoplay(box, () => go(index + 1, 1), n > 1)
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1, 1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1, -1) }
  }
  const onEnd = (_: unknown, info: PanInfo) => {
    setTimeout(() => { dragged.current = false }, 60)
    const power = info.offset.x + info.velocity.x * 0.2
    if (Math.abs(power) > 50) go(index + (power < 0 ? 1 : -1), power < 0 ? 1 : -1)
  }
  return (
    <MotionConfig reducedMotion="user">
    <section ref={box} aria-label={t('home.rail')} className="overflow-hidden pb-16 pt-7 lg:pb-24 lg:pt-14">
      <div className="wrap grid gap-x-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-rows-[1fr_auto]">
        <div className="lg:pt-16">
          <h1 className="max-w-[11ch] text-[clamp(2.5rem,11.5vw,3.6rem)] leading-[0.95] tracking-[-0.045em] lg:text-[clamp(3.6rem,6.2vw,6.4rem)]">{t('home.title')}</h1>
          <p className="mb-10 mt-6 hidden max-w-md text-xl text-muted-foreground lg:block">{t('home.lead')}</p>
        </div>
        <div className="relative mt-7 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0">
          {/* La tringle traverse tout l'écran, au-dessus du texte comme des vêtements. */}
          <div aria-hidden className="absolute -left-[100vw] -right-[100vw] top-0 z-10 h-[3px] bg-brand" />
          <motion.div className="relative mx-auto aspect-[4/6.42] w-[min(58vw,37dvh)] cursor-grab touch-pan-y select-none active:cursor-grabbing sm:w-[min(46vw,50vh)] lg:w-[min(27vw,calc((100vh-10rem)*0.62))]"
            drag={n > 1 ? 'x' : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.16} dragMomentum={false} onDragStart={() => { dragged.current = true }} onDragEnd={onEnd}>
            {products.map((p, i) => {
              const where = place(i)
              const front = where === 'front', back = where === 'back'
              return (
                <motion.div key={p.id} className={`absolute inset-x-0 top-0 origin-top ${back ? 'pointer-events-none' : ''}`} initial={false} animate={PLACES[where]} transition={{ type: 'spring', stiffness: 210, damping: 25 }}>
                  {/* Le vêtement choisi se balance une fois autour de son crochet. */}
                  <motion.div className="relative -mt-1 origin-top" initial={false} animate={front && swing && !reduced ? { rotate: [0, swing * 4, swing * -2.4, swing, 0] } : { rotate: 0 }} transition={{ duration: 0.95, ease: 'easeInOut' }}>
                    <Hook />
                    <button type="button" tabIndex={front || back ? -1 : 0} aria-hidden={front || back || undefined} aria-label={t('home.pick', { name: p.name })} onClick={() => !front && !dragged.current && go(i, where === 'right' ? 1 : -1)} className="relative -mt-px block w-full cursor-[inherit]">
                      <Photo src={p.images[0]} alt="" eager={!back} priority={i === 0} sizes="(min-width: 1024px) 27vw, 58vw" className="pointer-events-none" />
                      <span className={`absolute inset-0 bg-background transition-opacity duration-300 ${front ? 'opacity-0' : 'opacity-35'}`} />
                    </button>
                  </motion.div>
                </motion.div>
              )
            })}
          </motion.div>
        </div>
        <div className="lg:col-start-1 lg:row-start-2" onKeyDown={onKey}>
          <div className="flex items-end justify-between gap-4 pt-4 lg:border-t lg:pt-5">
            <div className="min-w-0" aria-live={playing ? 'off' : 'polite'}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={current.id} initial={{ opacity: 0, x: swing * 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                  <p className="font-display text-xl font-semibold leading-tight tracking-tight sm:text-3xl">{current.name}</p>
                  <p className="num mt-1 text-lg text-muted-foreground">{fcfa(current.price)}</p>
                </motion.div>
              </AnimatePresence>
            </div>
            {n > 1 && (
              <div className="flex shrink-0 gap-2">
                <AutoplayButton playing={playing} toggle={toggle} />
                <Button variant="outline" size="icon" aria-label={t('common.previous')} onClick={() => go(index - 1, -1)}><ArrowLeft /></Button>
                <Button variant="outline" size="icon" aria-label={t('common.next')} onClick={() => go(index + 1, 1)}><ArrowRight /></Button>
              </div>
            )}
          </div>
          <Button asChild size="lg" className="mt-5 w-full sm:w-auto"><Link to={`/article/${current.slug}`}>{t('home.see')}</Link></Button>
          <p className="mt-8 text-lg text-muted-foreground lg:hidden">{t('home.lead')}</p>
          {children}
        </div>
      </div>
    </section>
    </MotionConfig>
  )
}
