import { Minus, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { MAX_QTY } from '@/lib/cart'

export function Quantity({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { t } = useTranslation()
  const b = 'grid size-11 place-items-center disabled:opacity-40 hover:bg-surface'
  return (
    <div role="group" aria-label={t('common.quantity')} className="inline-flex items-center rounded-control border border-input">
      <button type="button" className={b} disabled={value <= 1} aria-label={t('product.less')} onClick={() => onChange(value - 1)}><Minus className="size-4" /></button>
      <span className="num w-8 text-center font-semibold" aria-live="polite">{value}</span>
      <button type="button" className={b} disabled={value >= MAX_QTY} aria-label={t('product.more')} onClick={() => onChange(value + 1)}><Plus className="size-4" /></button>
    </div>
  )
}
