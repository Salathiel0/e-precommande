import { useQuery } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { useState } from 'react'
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

export function HoursTable({ shop }: { shop: Shop }) {
  const { t } = useTranslation()
  const today = new Date().getUTCDay()
  return (
    <>
      <table className="num w-full max-w-sm">
        <tbody>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <tr key={d} className={cn('border-b', d === today && 'font-bold')}>
              <th scope="row" className="py-2 text-left font-[inherit] first-letter:uppercase">{weekday(d)}</th>
              <td className="py-2 text-right">{shop.hours[d] ? t('home.range', shop.hours[d]) : t('home.closed')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!shop.hoursSet && <p className="mt-2 text-sm text-warning">{t('home.hoursTbc')}</p>}
    </>
  )
}
function About({ shop }: { shop: Shop }) {
  const { t } = useTranslation()
  const [map, setMap] = useState(false)
  const [a, b, c] = shop.photos
  return (
    <section id="boutique" className="section">
      <div className="wrap grid gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-20">
        {a ? (
          <div className="grid grid-cols-3 content-start gap-3 sm:gap-5">
            <Photo src={a} alt="" sizes="(min-width: 1024px) 50vw, 100vw" ratio="aspect-[4/3]" className="col-span-3 object-center" />
            {b && <Photo src={b} alt="" sizes="(min-width: 1024px) 30vw, 66vw" ratio="aspect-[4/3]" className="col-span-2 object-center" />}
            {c && <Photo src={c} alt="" sizes="(min-width: 1024px) 16vw, 33vw" ratio="h-full" className="object-center" />}
          </div>
        ) : <div className="hidden bg-surface lg:block" aria-hidden />}
        <div>
          <h2 className="title">{t('home.about')}</h2>
          <p className="mt-6 max-w-prose whitespace-pre-line text-lg">{shop.about ?? <Missing>{t('shop.about')}</Missing>}</p>
          <h3 className="mb-2 mt-10 text-2xl">{t('home.hours')}</h3>
          <HoursTable shop={shop} />
          <p className="mt-8 text-lg">{shop.address ?? <Missing>{t('shop.address')}</Missing>}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {shop.whatsapp && <Button asChild><a href={wa(shop.whatsapp)} target="_blank" rel="noreferrer">{t('home.whatsapp')}</a></Button>}
            {shop.mapUrl && <Button asChild variant="outline"><a href={shop.mapUrl} target="_blank" rel="noreferrer">{t('home.openMap')}</a></Button>}
          </div>
          {shop.address && (map
            ? <iframe title={t('footer.visit')} src={`https://www.google.com/maps?q=${encodeURIComponent(shop.address)}&output=embed`} className="mt-6 aspect-[4/3] w-full border-0" loading="lazy" referrerPolicy="no-referrer" />
            : <div className="mt-6"><Button variant="link" size="bare" onClick={() => setMap(true)}>{t('home.showMap')}</Button><p className="text-sm text-muted-foreground">{t('home.mapNote')}</p></div>)}
        </div>
      </div>
    </section>
  )
}
