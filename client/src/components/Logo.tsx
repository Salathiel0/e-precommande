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
/**
 * Logo de la boutique (rond) ou, à défaut, le cintre, toujours suivi du nom.
 * Les tailles suivent celle du texte (em) : il suffit de changer `text-…` pour agrandir l'ensemble.
 */
export function Logo({ className }: { className?: string }) {
  const shop = useShop()
  const { t } = useTranslation()
  return (
    <span className={cn('flex min-w-0 items-center gap-[0.5em] font-display text-xl font-bold leading-none tracking-tight', className)}>
      {shop?.logo
        ? <img src={`${shop.logo}-400.webp`} alt="" className="size-[1.9em] shrink-0 rounded-full bg-surface object-cover ring-1 ring-border" />
        : <Hanger className="size-[1.4em] shrink-0 text-brand" />}
      <span className="min-w-0 truncate py-[0.1em]">{shop?.name ?? <Missing>{t('shop.name')}</Missing>}</span>
    </span>
  )
}
