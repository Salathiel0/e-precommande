import { useQueryClient } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Loading, Photo } from '@/components/bits'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, Input, Textarea, Toggle } from '@/components/ui/field'
import { useShop, useShopTheme } from '@/hooks/data'
import { api, ApiError, errorText } from '@/lib/api'
import { themeVars } from '@/lib/color'
import { weekday } from '@/lib/format'
import type { Shop, SizeRow } from '@/lib/types'
import { Head, Panel, UploadButton, useT } from './ui'

const BISSAP = '#7a1039'
export default function ShopPage() {
  const shop = useShop()
  return shop ? <Form shop={shop} /> : <Loading />
}
function Form({ shop }: { shop: Shop }) {
  const t = useT()
  const { t: c } = useTranslation()
  const qc = useQueryClient()
  const [d, setD] = useState(shop)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (x: Partial<Shop>) => { setD((o) => ({ ...o, ...x })); setDirty(true); setError('') }
  useShopTheme(d)
  useEffect(() => { if (!dirty) return; const stop = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', stop); return () => removeEventListener('beforeunload', stop) }, [dirty])
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const saved = await api.put<Shop>('/admin/shop', { ...d, socials: d.socials.filter((s) => s.label.trim() || s.url.trim()), sizeGuide: d.sizeGuide.filter((r) => Object.values(r).some((v) => v.trim())) })
      qc.setQueryData(['shop'], saved); setD(saved); setDirty(false); toast.success(c('common.saved'))
    } catch (x) {
      const names = x instanceof ApiError && x.code === "VALIDATION" ? [...new Set(Object.keys(x.details ?? {}).map((f) => f.split('.')[0]))].map((f) => t(`shop.${f}`)) : []
      setError(names.length ? t('shop.invalid', { fields: names.join(', ') }) : errorText(x))
    } finally { setBusy(false) }
  }
  const text = (k: 'name' | 'slogan' | 'address' | 'mapUrl' | 'whatsapp', p: object = {}, hint?: string) => <Field label={t(`shop.${k}`)} hint={hint}><Input value={d[k] ?? ''} onChange={(e) => set({ [k]: e.target.value })} {...p} /></Field>
  return (
    <form onSubmit={submit} noValidate>
      <Head title={t('nav.shop')} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title={t('shop.identity')}><div className="grid gap-5">
          {text('name', { maxLength: 60 })}{text('slogan', { maxLength: 120 })}
          <Field label={t('shop.about')} hint={t('shop.aboutHint')}><Textarea className="min-h-40" maxLength={3000} value={d.about ?? ''} onChange={(e) => set({ about: e.target.value })} /></Field>
          <div><p className="mb-2 font-semibold">{t('shop.logo')}</p><div className="flex items-stretch gap-3">{d.logo && <div className="relative grid min-h-24 place-items-center border bg-white p-3"><img src={`${d.logo}-400.webp`} alt="" className="max-h-16 max-w-40 object-contain" /><Remove label={c('common.delete')} onClick={() => set({ logo: null })} /></div>}<UploadButton className="flex-1" label={t('shop.logoAdd')} onUploaded={([u]) => set({ logo: u })} /></div></div>
          <div><p className="font-semibold">{t('shop.photos')}</p><p className="mb-2 text-sm text-muted-foreground">{t('shop.photosHint')}</p><div className="grid grid-cols-3 gap-3">{d.photos.map((p) => <div key={p} className="relative"><Photo src={p} alt="" sizes="160px" /><Remove label={c('common.delete')} onClick={() => set({ photos: d.photos.filter((x) => x !== p) })} /></div>)}{d.photos.length < 6 && <UploadButton className="aspect-[4/5]" label={t('products.addPhoto')} max={6 - d.photos.length} onUploaded={(u) => set({ photos: [...d.photos, ...u].slice(0, 6) })} />}</div></div>
        </div></Panel>
        <div className="grid gap-6">
          <Panel title={t('shop.contact')}><div className="grid gap-5">
            {text('whatsapp', { type: 'tel', inputMode: 'tel', placeholder: '+225' }, t('shop.whatsappHint'))}{text('address', { maxLength: 300 })}{text('mapUrl', { type: 'url', placeholder: 'https://' })}
            <div><p className="mb-2 font-semibold">{t('shop.socials')}</p><div className="grid gap-3">
              {d.socials.map((s, i) => <div key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[10rem_1fr_auto]"><Input aria-label={t('shop.socialLabel')} placeholder="Instagram" value={s.label} onChange={(e) => set({ socials: d.socials.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} /><Input className="col-start-1 sm:col-start-auto" aria-label={t('shop.socialUrl')} placeholder="https://" value={s.url} onChange={(e) => set({ socials: d.socials.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} /><Button variant="quiet" size="icon" className="col-start-2 row-start-1 sm:col-start-auto sm:row-start-auto" aria-label={t('shop.removeSocial', { name: s.label })} onClick={() => set({ socials: d.socials.filter((_, j) => j !== i) })}><X /></Button></div>)}
              {d.socials.length < 6 && <Button variant="outline" className="justify-self-start" onClick={() => set({ socials: [...d.socials, { label: '', url: '' }] })}><Plus />{t('shop.addSocial')}</Button>}
            </div></div>
          </div></Panel>
          <Panel title={t('shop.hours')} hint={t('shop.hoursHint')}>
            <div className="divide-y border-y">{[1, 2, 3, 4, 5, 6, 0].map((day) => {
              const slot = d.hours[day]
              const hour = (x: object) => set({ hours: { ...d.hours, [day]: { ...slot!, ...x } } })
              return <div key={day} className="grid grid-cols-[1fr_auto] items-center gap-x-3 py-1.5 sm:grid-cols-[11rem_1fr]"><Toggle className="col-span-2 sm:col-span-1 [&>label]:first-letter:uppercase" label={weekday(day)} checked={!!slot} onCheckedChange={(on) => set({ hours: { ...d.hours, [day]: on ? { open: '09:00', close: '19:00' } : null } })} />{slot && <div className="col-span-2 flex items-center gap-2 pb-2 sm:col-span-1 sm:justify-end sm:pb-0"><Input type="time" className="w-32" aria-label={t('shop.opens', { day: weekday(day) })} value={slot.open} onChange={(e) => hour({ open: e.target.value })} /><Input type="time" className="w-32" aria-label={t('shop.closes', { day: weekday(day) })} value={slot.close} onChange={(e) => hour({ close: e.target.value })} /></div>}</div>
            })}</div>
            <Checkbox label={t('shop.hoursConfirm')} checked={d.hoursSet} onCheckedChange={(v) => set({ hoursSet: v === true })} />
          </Panel>
          <Panel title={t('shop.sizeGuide')} hint={t('shop.sizeGuideHint')}>
            <div className="grid gap-4">
              {d.sizeGuide.map((r, i) => {
                const cell = (x: Partial<SizeRow>) => set({ sizeGuide: d.sizeGuide.map((y, j) => (j === i ? { ...y, ...x } : y)) })
                return <div key={i} className="grid grid-cols-3 items-end gap-2 border-b pb-4 sm:grid-cols-[5rem_1fr_1fr_1fr_auto]">
                  <label className="col-span-2 text-sm font-semibold sm:col-span-1">{c('common.size')}<Input maxLength={20} value={r.size} onChange={(e) => cell({ size: e.target.value })} /></label>
                  <Button variant="quiet" size="icon" className="justify-self-end sm:order-last" aria-label={t('shop.sizeRemove', { name: r.size })} onClick={() => set({ sizeGuide: d.sizeGuide.filter((_, j) => j !== i) })}><X /></Button>
                  {(['bust', 'waist', 'hips'] as const).map((k) => <label key={k} className="text-sm font-semibold">{c(`sizes.${k}`)}<Input className="num" maxLength={9} value={r[k]} onChange={(e) => cell({ [k]: e.target.value })} /></label>)}
                </div>
              })}
              {d.sizeGuide.length < 20 && <Button variant="outline" className="justify-self-start" onClick={() => set({ sizeGuide: [...d.sizeGuide, { size: '', bust: '', waist: '', hips: '' }] })}><Plus />{t('shop.sizeAdd')}</Button>}
            </div>
          </Panel>
          <Panel title={t('shop.colors')} hint={t('shop.colorsHint')}>
            <div className="grid gap-5 sm:grid-cols-2">{(['siteColor', 'buttonColor'] as const).map((k) => <Field key={k} label={t(`shop.${k}`)} hint={k === 'siteColor' ? t('shop.siteColorHint') : undefined}><input type="color" value={d[k] ?? BISSAP} onChange={(e) => set({ [k]: e.target.value })} className="h-12 w-full cursor-pointer rounded-control border border-input bg-background p-1" /></Field>)}</div>
            {(d.siteColor || d.buttonColor) && <Button variant="link" size="bare" className="mt-3 min-h-11" onClick={() => set({ siteColor: null, buttonColor: null })}>{t('shop.default')}</Button>}
            <div className="mt-5 grid gap-3 sm:grid-cols-2" aria-label={t('shop.preview')} role="group">{[false, true].map((dark) => <Preview key={String(dark)} dark={dark} site={d.siteColor ?? BISSAP} button={d.buttonColor ?? BISSAP} name={d.name ?? c('shop.name')} />)}</div>
          </Panel>
        </div>
      </div>
      <div className="sticky bottom-0 z-20 -mx-4 -mb-16 mt-6 flex flex-wrap items-center justify-end gap-x-5 gap-y-2 border-t bg-background p-4 sm:-mx-6 lg:-mx-8">
        {error ? <p role="alert" className="mr-auto font-medium text-destructive">{error}</p> : dirty && <p className="mr-auto text-muted-foreground">{t('shop.unsaved')}</p>}
        <Button type="submit" size="lg" loading={busy} disabled={!dirty}>{c('common.save')}</Button>
      </div>
    </form>
  )
}
const Remove = ({ label, onClick }: { label: string; onClick: () => void }) => <Button size="icon" variant="outline" className="absolute right-1 top-1 bg-background" aria-label={label} onClick={onClick}><X /></Button>
function Preview({ dark, site, button, name }: { dark: boolean; site: string; button: string; name: string }) {
  const t = useT()
  const v = themeVars(site, button, dark)
  const s: CSSProperties = { background: dark ? '#000' : '#fff', color: dark ? '#fff' : '#22101a' }
  return (
    <div style={s} className="border p-4"><p className="text-sm">{t(dark ? 'shop.previewDark' : 'shop.previewLight')}</p><p className="mt-2 font-display text-xl font-semibold">{name}</p><p className="mt-1 font-semibold underline underline-offset-4" style={{ color: v['--brand'] }}>{t('shop.previewLink')}</p>
      <p className="mt-3 p-2.5" style={{ background: v['--veil'] }}>{t('shop.previewVeil')}</p><p className="mt-3 rounded-control px-4 py-2.5 text-center font-semibold" style={{ background: v['--primary'], color: v['--primary-foreground'] }}>{t('shop.previewButton')}</p></div>
  )
}
