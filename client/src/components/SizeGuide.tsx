import { Ruler } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShop } from '@/hooks/data'
import { wa } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import { Dialog } from './ui/overlay'

const PARTS = ['bust', 'waist', 'hips'] as const
/** Les mesures viennent de la boutique. Sans elles, on explique comment se mesurer et à qui demander. */
export function SizeGuide({ selected, question }: { selected: string | null; question: string }) {
  const { t } = useTranslation()
  const shop = useShop()
  const [open, setOpen] = useState(false)
  const rows = shop?.sizeGuide ?? []
  return (
    <>
      <Button variant="link" size="bare" className="mt-1" onClick={() => setOpen(true)}><Ruler />{t('sizes.title')}</Button>
      <Dialog open={open} onOpenChange={setOpen} title={t('sizes.title')} description={t(rows.length ? 'sizes.lead' : 'sizes.none')}>
        {rows.length > 0 && (
          <table className="num mb-7 w-full">
            <thead><tr className="border-b border-foreground text-left text-sm"><th scope="col" className="py-2 pr-2">{t('common.size')}</th>{PARTS.map((k) => <th key={k} scope="col" className="py-2 pr-2">{t(`sizes.${k}`)}</th>)}</tr></thead>
            <tbody>{rows.map((r) => <tr key={r.size} aria-current={r.size === selected || undefined} className={cn('border-b', r.size === selected && 'bg-veil font-semibold')}><th scope="row" className="px-2 py-2.5 text-left">{r.size}</th>{PARTS.map((k) => <td key={k} className="py-2.5 pr-2">{r[k] || '–'}</td>)}</tr>)}</tbody>
          </table>
        )}
        <h3 className="text-xl">{t('sizes.how')}</h3>
        <dl className="mt-3 grid gap-3">{PARTS.map((k) => <div key={k}><dt className="font-semibold">{t(`sizes.${k}`)}</dt><dd className="text-muted-foreground">{t(`sizes.${k}Text`)}</dd></div>)}</dl>
        {shop?.whatsapp && <Button asChild variant="outline" className="mt-6 w-full"><a href={wa(shop.whatsapp, question)} target="_blank" rel="noreferrer">{t('sizes.ask')}</a></Button>}
      </Dialog>
    </>
  )
}
