import { useTranslation } from 'react-i18next'
import { useShop } from '@/hooks/data'
import { cn } from '@/lib/utils'
import { Missing } from './bits'

/** Cintre dessiné pour la boutique, utilisé tant qu'aucun logo n'est ajouté. */
export const Hanger = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M12.5 8.2a3.6 3.6 0 1 1 5.4 3.1c-1.2.7-1.9 1.5-1.9 2.9v.8L3.6 23.4c-1.3.9-.7 2.6.9 2.6h23c1.6 0 2.2-1.7.9-2.6L16 15" />
  </svg>
)
export function Logo({ className }: { className?: string }) {
  const shop = useShop()
  const { t } = useTranslation()
  if (shop?.logo) return <img src={`${shop.logo}-400.webp`} alt={shop.name ?? t('nav.home')} className={cn('h-10 w-auto max-w-40 object-contain', className)} />
  return (
    <span className={cn('flex items-center gap-2 font-display text-xl font-bold leading-none tracking-tight', className)}>
      <Hanger className="size-7 shrink-0 text-brand" />
      <span className="line-clamp-2">{shop?.name ?? <Missing>{t('shop.name')}</Missing>}</span>
    </span>
  )
}
