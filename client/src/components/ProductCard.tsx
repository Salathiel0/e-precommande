import { Link } from 'react-router'
import { fcfa } from '@/lib/format'
import type { Product } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Photo, Skeleton } from './bits'
import { FavoriteButton } from './FavoriteButton'

/** Structure inspirée de 21st.dev/@deltacomponents/components/product-card, ramenée à la photo, au nom et au prix. */
export function ProductCard({ product: p, sizes = '(min-width: 1024px) 25vw, 50vw', large, eager, className }: { product: Product; sizes?: string; large?: boolean; eager?: boolean; className?: string }) {
  return (
    <div className={cn('relative flex flex-col', className)}>
    <Link to={`/article/${p.slug}`} className="group flex flex-1 flex-col">
      <span className={cn('relative block overflow-hidden bg-surface', large && 'lg:flex-1')}>
        <Photo src={p.images[0]} alt="" sizes={sizes} eager={eager} className={large ? 'lg:absolute lg:inset-0 lg:h-full lg:aspect-auto' : undefined} />
        {p.images[1] && !large && <Photo src={p.images[1]} alt="" sizes={sizes} className="absolute inset-0 hidden opacity-0 transition-opacity duration-200 group-hover:opacity-100 [@media(hover:hover)]:block" />}
      </span>
      <span className={cn('mt-3 font-semibold leading-snug underline-offset-4 group-hover:underline', large && 'text-xl')}>{p.name}</span>
      <span className="num mt-0.5 text-muted-foreground">{fcfa(p.price)}</span>
    </Link>
    <FavoriteButton product={p} className="absolute right-1 top-1" />
    </div>
  )
}
export const GRID = 'grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4 lg:gap-y-12'
export const CardSkeletons = ({ n = 8 }: { n?: number }) => <>{Array.from({ length: n }, (_, i) => <div key={i}><Skeleton className="aspect-[4/5]" /><Skeleton className="mt-3 h-5 w-3/4" /><Skeleton className="mt-2 h-4 w-1/3" /></div>)}</>
