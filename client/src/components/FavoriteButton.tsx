import { Heart } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toggleFavorite, useFavorites } from '@/lib/favorites'
import type { Product } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'

/** Sur une photo : un cœur seul. `label` : un bouton avec son texte. */
export function FavoriteButton({ product: p, label, className }: { product: Pick<Product, 'id' | 'name'>; label?: boolean; className?: string }) {
  const { t } = useTranslation()
  const on = useFavorites().includes(p.id)
  const heart = <Heart className={cn('size-5', on && 'text-brand')} fill={on ? 'currentColor' : 'none'} aria-hidden />
  if (label) return <Button variant="link" size="bare" aria-pressed={on} className={className} onClick={() => toggleFavorite(p.id)}>{heart}{t(on ? 'fav.saved' : 'fav.save')}</Button>
  return (
    <button type="button" aria-pressed={on} aria-label={t('fav.toggle', { name: p.name })} onClick={() => toggleFavorite(p.id)} className={cn('group/fav grid size-11 place-items-center', className)}>
      <span className="grid size-9 place-items-center rounded-control bg-background transition-transform duration-150 group-active/fav:scale-90">{heart}</span>
    </button>
  )
}
