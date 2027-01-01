import { useQuery } from '@tanstack/react-query'
import { CalendarClock, Maximize2, MessageCircle, Share2, Wallet } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Empty, ErrorState, Loading, Photo } from '@/components/bits'
import { FavoriteButton } from '@/components/FavoriteButton'
import { GRID, ProductCard } from '@/components/ProductCard'
import { Quantity } from '@/components/Quantity'
import { SizeGuide } from '@/components/SizeGuide'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/overlay'
import { useAuth, useShop, useTitle } from '@/hooks/data'
import { api, ApiError, initial } from '@/lib/api'
import { cart } from '@/lib/cart'
import { flyToCart } from '@/lib/fly'
import { dayDate, fcfa, wa } from '@/lib/format'
import { recentIds, remember } from '@/lib/recent'
import type { Product } from '@/lib/types'
import { cn } from '@/lib/utils'

type Data = { product: Product; related: Product[] }
export default function ProductPage() {
  const { slug } = useParams()
  const { t } = useTranslation()
  const { data, error, refetch } = useQuery({
    queryKey: ['product', slug], queryFn: () => api.get<Data>(`/products/${slug}`),
    initialData: () => { const d = initial<Data>('product'); return d?.product.slug === slug ? d : undefined },
  })
  useTitle(data?.product.name)
  if (error instanceof ApiError && error.status === 404)
    return <div className="wrap"><Empty page title={t('product.goneTitle')} text={t('product.goneText')}><Button asChild><Link to="/catalogue">{t('home.browse')}</Link></Button></Empty></div>
  if (error && !data) return <div className="wrap"><ErrorState error={error} retry={refetch} /></div>
  if (!data) return <Loading className="wrap" />
  return <Detail key={data.product.id} {...data} />
}

function Detail({ product: p, related }: Data) {
  const { t } = useTranslation()
  const go = useNavigate()
  const gallery = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<string | null>(p.sizes.length === 1 ? p.sizes[0] : null)
  const [qty, setQty] = useState(1)
  const [missing, setMissing] = useState(false)
  const sizeBox = useRef<HTMLFieldSetElement>(null)
  const shop = useShop()
  const { user } = useAuth()
  const url = `${location.origin}/article/${p.slug}`
  const question = t(size ? 'product.questionSize' : 'product.question', { name: p.name, size, url })
  const add = () => {
    if (p.sizes.length && !size) { setMissing(true); sizeBox.current?.querySelector('input')?.focus(); return }
    cart.add({ productId: p.id, size, quantity: qty })
    // Sans compte, pas de précommande : l'article attend dans le panier pendant l'inscription.
    if (!user) { toast(t('product.signup')); void go('/inscription?retour=/panier'); return }
    flyToCart(gallery.current?.querySelector('img') ?? null)
    toast.success(t('product.added', { name: p.name }), { action: { label: t('product.seeCart'), onClick: () => go('/panier') } })
  }
  const share = async () => {
    if (navigator.share) { await navigator.share({ title: p.name, url }).catch(() => {}); return }
    try { await navigator.clipboard.writeText(url); toast.success(t('common.copied')) } catch { /* presse-papiers indisponible */ }
  }
  return (
    <div className="pb-20 md:pt-8 lg:pb-32 lg:pt-14">
      <div className="mx-auto grid max-w-[88rem] gap-x-16 gap-y-7 md:grid-cols-[1.15fr_1fr] md:px-6 lg:px-10">
        <Gallery ref={gallery} product={p} />
        <div className="px-4 md:px-0">
          <div className="md:sticky md:top-28">
            <Link to={`/catalogue?categorie=${p.category.slug}`} className="link inline-flex min-h-11 items-center">{p.category.name}</Link>
            <h1 className="mt-1 text-4xl lg:text-6xl">{p.name}</h1>
            <p className="num mt-3 text-2xl font-semibold">{fcfa(p.price)}</p>
            {p.sizes.length > 0 ? (
              <fieldset ref={sizeBox} className="mt-8" aria-describedby={missing ? 'taille-erreur' : undefined}>
                <legend className="font-semibold">{t('product.chooseSize')}</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {p.sizes.map((s) => (
                    <label key={s} className={cn('grid min-h-12 min-w-14 place-items-center rounded-control border px-3 font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand', size === s ? 'border-primary bg-primary text-primary-foreground' : 'border-input hover:border-foreground', missing && 'border-destructive')}>
                      <input type="radio" name="taille" value={s} checked={size === s} onChange={() => { setSize(s); setMissing(false) }} className="sr-only" />{s}
                    </label>
                  ))}
                </div>
                {missing && <p id="taille-erreur" role="alert" className="mt-2 font-medium text-destructive">{t('product.sizeError')}</p>}
                <SizeGuide selected={size} question={question} />
              </fieldset>
            ) : <p className="mt-6 text-muted-foreground">{t('product.oneSize')}</p>}
            <div className="mt-7 flex flex-wrap items-stretch gap-3">
              <Quantity value={qty} onChange={setQty} />
              <Button size="lg" className="flex-1" onClick={add}>{t('product.add')}</Button>
            </div>
            <ul className="mt-6 grid gap-3 [&_svg]:mt-0.5 [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-brand">
              {p.prepDays && <li className="flex gap-3 font-semibold"><CalendarClock aria-hidden />{t('product.ready', { date: dayDate(new Date(Date.now() + p.prepDays * 864e5)) })}</li>}
              <li className="flex gap-3"><Wallet aria-hidden />{t('product.noPay')}</li>
            </ul>
            {shop?.whatsapp && <Button asChild variant="outline" className="mt-5 w-full"><a href={wa(shop.whatsapp, question)} target="_blank" rel="noreferrer"><MessageCircle />{t('product.ask')}</a></Button>}
            {p.description && <p className="mt-8 max-w-prose whitespace-pre-line border-t pt-6 text-lg">{p.description}</p>}
            <div className="mt-3 flex flex-wrap gap-x-6"><FavoriteButton product={p} label /><Button variant="link" size="bare" onClick={share}><Share2 />{t('product.share')}</Button></div>
          </div>
        </div>
      </div>
      {related.length > 0 && <section className="wrap mt-20 lg:mt-32"><h2 className="text-3xl sm:text-4xl">{t('product.related')}</h2><div className={cn(GRID, 'mt-7')}>{related.map((r) => <ProductCard key={r.id} product={r} />)}</div></section>}
      <Recent current={p.id} hide={related.map((r) => r.id)} />
    </div>
  )
}

/** Articles déjà ouverts, sans ceux que la page montre déjà. */
function Recent({ current, hide }: { current: number; hide: number[] }) {
  const { t } = useTranslation()
  const [ids] = useState(() => recentIds().filter((id) => id !== current && !hide.includes(id)).slice(0, 4))
  useEffect(() => remember(current), [current])
  const { data } = useQuery({ queryKey: ['products', 'selection', ids], queryFn: () => api.get<Product[]>(`/selection?ids=${ids.join(',')}`), enabled: ids.length > 0 })
  if (!data?.length) return null
  return <section className="wrap mt-20 lg:mt-32"><h2 className="text-3xl sm:text-4xl">{t('product.recent')}</h2><div className={cn(GRID, 'mt-7')}>{data.map((r) => <ProductCard key={r.id} product={r} />)}</div></section>
}

function Gallery({ product: p, ref }: { product: Product; ref: React.Ref<HTMLDivElement> }) {
  const { t } = useTranslation()
  const strip = useRef<HTMLDivElement>(null)
  const [i, setI] = useState(0)
  const [zoom, setZoom] = useState(false)
  const show = (n: number) => { const s = strip.current; s?.scrollTo({ left: n * s.clientWidth, behavior: 'smooth' }) }
  return (
    <div ref={ref} className="min-w-0">
      <div className="relative">
        <div ref={strip} onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="no-bar flex snap-x snap-mandatory overflow-x-auto">
          {p.images.map((src, n) => (
            <button key={src} type="button" onClick={() => setZoom(true)} aria-label={`${t('product.zoom')} (${n + 1})`} className="w-full shrink-0 cursor-zoom-in snap-center">
              <Photo src={src} alt={t('product.photo', { name: p.name, n: n + 1 })} sizes="(min-width: 768px) 52vw, 100vw" eager={n === 0} />
            </button>
          ))}
        </div>
        <span aria-hidden className="pointer-events-none absolute bottom-3 right-3 grid size-10 place-items-center rounded-control bg-background"><Maximize2 className="size-5" /></span>
      </div>
      {p.images.length > 1 && (
        <div className="mt-3 flex gap-2 px-4 md:px-0">
          {p.images.map((src, n) => <button key={src} type="button" aria-label={t('product.showPhoto', { n: n + 1 })} aria-current={i === n || undefined} onClick={() => show(n)} className={cn('w-16 border-2 md:w-20', i === n ? 'border-brand' : 'border-transparent')}><Photo src={src} alt="" sizes="80px" /></button>)}
        </div>
      )}
      <Dialog open={zoom} onOpenChange={setZoom} title={p.name} description={t('product.zoomHint')} wide><Zoom src={p.images[i]} alt={t('product.photo', { name: p.name, n: i + 1 })} /></Dialog>
    </div>
  )
}
function Zoom({ src, alt }: { src: string; alt: string }) {
  const [big, setBig] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const at = useRef({ x: 0.5, y: 0.3 })
  useEffect(() => { const b = box.current; if (big && b) b.scrollTo(at.current.x * b.scrollWidth - b.clientWidth / 2, at.current.y * b.scrollHeight - b.clientHeight / 2) }, [big])
  return (
    <div ref={box} className="max-h-[70dvh] overflow-auto overscroll-contain bg-surface">
      <button type="button" className={cn('block', big ? 'w-[220%] cursor-zoom-out' : 'mx-auto w-full cursor-zoom-in')} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); at.current = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; setBig(!big) }}>
        <img src={`${src}-1600.webp`} alt={alt} className={cn(big ? 'w-full' : 'mx-auto max-h-[70dvh]')} />
      </button>
    </div>
  )
}
