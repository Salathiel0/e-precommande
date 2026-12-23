import { useQuery } from '@tanstack/react-query'
import { MapPin, Navigation, Star } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Empty, ErrorState, Loading, Missing, Photo } from '@/components/bits'
import { ProductCard } from '@/components/ProductCard'
import { Rail } from '@/components/Rail'
import { StartStrip } from '@/components/StartStrip'
import { Button } from '@/components/ui/button'
import { useAuth, useShop, useTitle } from '@/hooks/data'
import { api, initial } from '@/lib/api'
import { wa, weekday } from '@/lib/format'
import type { Home as HomeData, Shop } from '@/lib/types'
import { mapEmbed, mapOpen, mapRoute, shopPlace } from '@/lib/maps'
import { cn } from '@/lib/utils'

function Welcome() {
  const { t } = useTranslation()
  const { user, loading } = useAuth()
  if (user) return <Button asChild variant="link" size="bare" className="mt-2"><Link to="/catalogue">{t('home.browse')}</Link></Button>
  return (
    <div className={cn('mt-4 flex flex-wrap items-center gap-x-3 gap-y-2', loading && 'invisible')}>
      <Button asChild variant="outline" className="flex-1 sm:flex-none"><Link to="/inscription">{t('home.register')}</Link></Button>
      <Button asChild variant="outline" className="flex-1 sm:flex-none"><Link to="/connexion">{t('home.login')}</Link></Button>
      <Button asChild variant="link" size="bare"><Link to="/catalogue">{t('home.guest')}</Link></Button>
    </div>
  )
}

export default function Home() {
  const { t } = useTranslation()
  useTitle()
  const shop = useShop()
  const { data, error, refetch } = useQuery({ queryKey: ['home'], queryFn: () => api.get<HomeData>('/home'), initialData: () => initial<HomeData>('home') })
  if (error && !data) return <div className="wrap"><ErrorState error={error} retry={refetch} /></div>
  if (!data) return <Loading className="wrap" />
  // Deux articles que l'accueil ne montre pas déjà ailleurs.
  const picks = data.recent.slice(5).filter((p) => !data.featured.some((f) => f.id === p.id)).slice(0, 2)
  return (
    <>
      {data.featured.length ? <Rail products={data.featured}><Welcome /></Rail> : (
        <div className="wrap"><Empty title={t('home.emptyTitle')} text={t('home.emptyText')}>{shop?.whatsapp && <Button asChild><a href={wa(shop.whatsapp)} target="_blank" rel="noreferrer">{t('home.whatsapp')}</a></Button>}</Empty></div>
      )}

      {data.categories.length > 0 && <StartStrip categories={data.categories.slice(0, 7)} products={picks} />}

      {data.recent.length > 0 && (
        <section className="section">
          <div className="wrap">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><h2 className="title">{t('home.new')}</h2><Link to="/catalogue" className="link inline-flex min-h-11 items-center">{t('home.allNew')}</Link></div>
            {/* La dernière arrivée occupe quatre cases, les suivantes l'entourent. */}
            <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:mt-12 lg:grid-cols-4">
              {data.recent.slice(0, 5).map((p, i) => <ProductCard key={p.id} product={p} large={i === 0} className={i === 0 ? 'col-span-2 lg:row-span-2' : undefined} sizes={i === 0 ? '(min-width: 1024px) 48vw, 100vw' : undefined} />)}
            </div>
          </div>
        </section>
      )}

      <section className="bg-veil py-16 lg:py-24">
        <div className="wrap grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
          <h2 className="title max-w-[12ch]">{t('home.how')}</h2>
          <ol>
            {[1, 2, 3].map((n) => (
              <li key={n} className="grid grid-cols-[3rem_1fr] gap-x-3 border-t border-foreground/25 py-6 last:border-b sm:grid-cols-[6rem_1fr]">
                <span aria-hidden className="num font-display text-4xl font-semibold leading-none text-brand sm:text-5xl">{n}</span>
                <div><h3 className="text-2xl">{t(`home.step${n}`)}</h3><p className="mt-2 max-w-prose">{t(`home.step${n}Text`)}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {shop && <About shop={shop} />}

      {data.testimonials.length > 0 && (
        <section className="bg-surface py-16 lg:py-24">
          <div className="wrap">
            <h2 className="title">{t('home.testimonials')}</h2>
            <div className="mt-10 columns-1 gap-12 md:columns-2">
              {data.testimonials.map((x) => (
                <figure key={x.id} className="mb-10 break-inside-avoid">
                  <div role="img" aria-label={t('home.rating', { rating: x.rating })} className="flex gap-0.5 text-brand">{[1, 2, 3, 4, 5].map((s) => <Star key={s} className="size-4" fill={s <= x.rating ? 'currentColor' : 'none'} aria-hidden />)}</div>
                  <blockquote className="mt-3 font-display text-2xl leading-snug tracking-tight">{x.text}</blockquote>
                  <figcaption className="mt-3 text-muted-foreground">{x.firstName}</figcaption>
                </figure>
              ))}
            </div>
            <Button asChild variant="outline"><Link to="/compte/avis">{t('home.giveReview')}</Link></Button>
          </div>
        </section>
      )}
    </>
  )
}

/** Heure d'Abidjan, égale à l'UTC toute l'année. Rien n'est affiché tant que la boutique n'a pas confirmé ses horaires. */
function openState(shop: Shop, now = new Date()) {
  if (!shop.hoursSet) return null
  const slot = shop.hours[now.getUTCDay()]
  const time = now.toISOString().slice(11, 16)
  return slot && time >= slot.open && time < slot.close ? { open: true, close: slot.close } : { open: false }
}
function HoursTable({ shop }: { shop: Shop }) {
  const { t } = useTranslation()
  const today = new Date().getUTCDay()
  return (
    <>
      <table className="num w-full">
        <caption className="sr-only">{t('home.hours')}</caption>
        <tbody>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <tr key={d} className={cn('border-b last:border-0', d === today ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
              <th scope="row" className="py-2.5 text-left font-[inherit]">
                <span className="inline-block first-letter:uppercase">{weekday(d)}</span>
                {d === today && <span className="ml-2 text-sm font-medium text-brand">{t('home.today')}</span>}
              </th>
              <td className="py-2.5 text-right">{shop.hours[d] ? t('home.range', shop.hours[d]) : t('home.closed')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!shop.hoursSet && <p className="mt-3 text-sm text-warning">{t('home.hoursTbc')}</p>}
    </>
  )
}
/** Photos de la boutique : la mise en page suit leur nombre, sans case vide. */
function ShopPhotos({ photos }: { photos: string[] }) {
  const [a, b, c] = photos
  if (!a) return null
  if (!b) return <Photo src={a} alt="" sizes="100vw" ratio="aspect-[4/3] sm:aspect-[21/9]" className="object-center" />
  if (!c)
    return (
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-5">
        {[a, b].map((p) => <Photo key={p} src={p} alt="" sizes="(min-width: 640px) 50vw, 100vw" ratio="aspect-[4/3]" className="object-center" />)}
      </div>
    )
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:h-[34rem] lg:grid-cols-[2fr_1fr] lg:grid-rows-2">
      <Photo src={a} alt="" sizes="(min-width: 1024px) 66vw, 100vw" ratio="aspect-[4/3] lg:aspect-auto lg:h-full" className="col-span-2 object-center lg:col-span-1 lg:row-span-2" />
      <Photo src={b} alt="" sizes="(min-width: 1024px) 33vw, 50vw" ratio="aspect-square lg:aspect-auto lg:h-full" className="object-center" />
      <Photo src={c} alt="" sizes="(min-width: 1024px) 33vw, 50vw" ratio="aspect-square lg:aspect-auto lg:h-full" className="object-center" />
    </div>
  )
}
/**
 * La carte Google est lourde : un aperçu s'affiche tout de suite, la carte commence à charger
 * un peu avant d'arriver à l'écran, puis remplace l'aperçu en fondu quand elle est prête.
 */
function ShopMap({ place, open }: { place: string | null; open: string | null }) {
  const { t } = useTranslation()
  // Écran tactile : la carte ne capte pas le doigt (la page défile), un toucher l'ouvre dans Google Maps.
  const [touch] = useState(() => matchMedia('(pointer: coarse)').matches)
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const el = box.current
    if (!el || !place) return
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); seen.disconnect() } }, { rootMargin: '900px 0px' })
    seen.observe(el)
    return () => seen.disconnect()
  }, [place])
  // Certains navigateurs mobiles ne signalent pas la fin du chargement : la carte s'affiche quand même.
  useEffect(() => {
    if (!near) return
    const late = setTimeout(() => setReady(true), 6000)
    return () => clearTimeout(late)
  }, [near])
  return (
    <div className="flex flex-col">
      <div ref={box} className="relative aspect-[4/3] overflow-hidden bg-surface lg:aspect-auto lg:min-h-[30rem] lg:flex-1">
        <div className={cn('absolute inset-0 grid place-items-center p-6 text-center transition-opacity duration-300', ready && 'pointer-events-none opacity-0')}>
          <div>
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-veil"><MapPin className="size-6 text-brand" aria-hidden /></span>
            <p className={cn('mt-4 text-muted-foreground', place && 'animate-wait')}>{place ? t('home.mapLoading') : <Missing>{t('shop.address')}</Missing>}</p>
          </div>
        </div>
        {near && place && (
          <iframe title={t('home.mapTitle')} src={mapEmbed(place)} referrerPolicy="no-referrer" onLoad={() => setReady(true)}
            tabIndex={touch ? -1 : undefined}
            className={cn('map-dark absolute inset-0 size-full border-0 transition-opacity duration-300', touch && 'pointer-events-none', ready ? 'opacity-100' : 'opacity-0')} />
        )}
        {touch && open && ready && (
          <a href={open} target="_blank" rel="noreferrer" aria-label={t('home.openMap')} className="absolute inset-0 flex items-end justify-center p-4">
            <span className="flex items-center gap-2 rounded-control bg-background px-3 py-2 text-sm font-medium shadow-lg"><MapPin className="size-4 text-brand" aria-hidden />{t('home.mapTap')}</span>
          </a>
        )}
      </div>
      {place && <p className="mt-2 text-sm text-muted-foreground">{t('home.mapNote')}</p>}
    </div>
  )
}
function Visit({ shop }: { shop: Shop }) {
  const { t } = useTranslation()
  const place = shopPlace(shop)
  const state = openState(shop)
  return (
    <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-3 sm:gap-5 lg:mt-16 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <ShopMap place={place} open={place && mapOpen(shop, place)} />
      <div className="min-w-0 bg-surface p-5 sm:p-8">
        <h3 className="text-2xl">{t('footer.visit')}</h3>
        <p className="mt-4 flex items-start gap-3 text-lg">
          <MapPin className="mt-1 size-5 shrink-0 text-brand" aria-hidden />
          <span>{shop.address ?? <Missing>{t('shop.address')}</Missing>}</span>
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {shop.whatsapp && <Button asChild className="flex-1 sm:flex-none"><a href={wa(shop.whatsapp)} target="_blank" rel="noreferrer">{t('home.whatsapp')}</a></Button>}
          {place && <Button asChild variant="outline" className="flex-1 sm:flex-none"><a href={mapRoute(place)} target="_blank" rel="noreferrer"><Navigation aria-hidden />{t('home.directions')}</a></Button>}
        </div>
        {place && <a href={mapOpen(shop, place)} target="_blank" rel="noreferrer" className="link mt-4 inline-flex min-h-11 items-center">{t('home.openMap')}</a>}

        <div className="mt-6 border-t pt-6">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <h4 className="font-display text-lg font-semibold tracking-tight">{t('home.hours')}</h4>
            {state && (
              <p className={cn('flex items-center gap-2 text-sm font-medium', state.open ? 'text-success' : 'text-muted-foreground')}>
                <span aria-hidden className={cn('size-2 rounded-full', state.open ? 'bg-success' : 'bg-muted-foreground')} />
                {state.open ? t('home.openNow', { close: state.close }) : t('home.closedNow')}
              </p>
            )}
          </div>
          <div className="mt-2"><HoursTable shop={shop} /></div>
        </div>
      </div>
    </div>
  )
}
function About({ shop }: { shop: Shop }) {
  const { t } = useTranslation()
  return (
    <section id="boutique" className="section">
      <div className="wrap">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-end lg:gap-20">
          <h2 className="title">{t('home.about')}</h2>
          <p className="max-w-prose whitespace-pre-line text-lg text-muted-foreground lg:pb-1">{shop.about ?? <Missing>{t('shop.about')}</Missing>}</p>
        </div>
        {shop.photos.length > 0 && <div className="mt-10 lg:mt-14"><ShopPhotos photos={shop.photos} /></div>}
        {/* La carte à gauche ; sur téléphone, au-dessus. */}
        <Visit shop={shop} />
      </div>
    </section>
  )
}
