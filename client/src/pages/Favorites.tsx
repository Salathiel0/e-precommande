import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Empty, ErrorState, Loading, PageTitle } from '@/components/bits'
import { GRID, ProductCard } from '@/components/ProductCard'
import { Button } from '@/components/ui/button'
import { useTitle } from '@/hooks/data'
import { api } from '@/lib/api'
import { useFavorites } from '@/lib/favorites'
import type { Product } from '@/lib/types'
import { cn } from '@/lib/utils'

export default function Favorites() {
  const { t } = useTranslation()
  useTitle(t('nav.favorites'))
  const ids = useFavorites()
  const { data, error, refetch } = useQuery({ queryKey: ['products', 'selection', ids], queryFn: () => api.get<Product[]>(`/selection?ids=${ids.join(',')}`), enabled: ids.length > 0, placeholderData: keepPreviousData })
  // Un cœur retiré disparaît tout de suite, sans attendre le serveur.
  const items = data?.filter((p) => ids.includes(p.id))
  if (ids.length && error && !items) return <div className="wrap"><ErrorState error={error} retry={refetch} /></div>
  if (ids.length && !items) return <Loading className="wrap" />
  if (!items?.length) return <div className="wrap"><Empty page title={t('fav.emptyTitle')} text={t('fav.emptyText')}><Button asChild size="lg"><Link to="/catalogue">{t('home.browse')}</Link></Button></Empty></div>
  return (
    <div className="wrap pb-20 pt-8 lg:pb-32 lg:pt-14">
      <PageTitle>{t('nav.favorites')}</PageTitle>
      <p className="mt-3 text-muted-foreground">{t('fav.device')}</p>
      <div className={cn(GRID, 'mt-8')}>{items.map((p, i) => <ProductCard key={p.id} product={p} eager={i < 2} />)}</div>
    </div>
  )
}
