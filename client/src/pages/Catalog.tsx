import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { Empty, ErrorState } from '@/components/bits'
import { CardSkeletons, GRID, ProductCard } from '@/components/ProductCard'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/field'
import { Sheet } from '@/components/ui/overlay'
import { useCategories, useTitle } from '@/hooks/data'
import { api, errorText } from '@/lib/api'
import { fcfa } from '@/lib/format'
import type { ProductPage } from '@/lib/types'
import { cn } from '@/lib/utils'

type Filters = { q: string; categorie: string; taille: string; min: string; max: string; tri: string }
const KEYS = ['q', 'categorie', 'taille', 'min', 'max', 'tri'] as const
const NONE: Filters = { q: '', categorie: '', taille: '', min: '', max: '', tri: '' }
const SORTS = ['new', 'price-asc', 'price-desc'] as const
const digits = (v: string | null) => (v && /^\d{1,9}$/.test(v) ? v : '')

const query = (f: Filters, page: number) => {
  const p = new URLSearchParams()
  const map = { q: f.q, category: f.categorie, size: f.taille, min: f.min, max: f.max, sort: (SORTS as readonly string[]).includes(f.tri) ? f.tri : '' }
  for (const [k, v] of Object.entries(map)) if (v) p.set(k, v)
  p.set('page', String(page))
  return api.get<ProductPage>(`/products?${p}`)
}

export default function Catalog() {
  const { t } = useTranslation()
  useTitle(t('catalog.title'))
  const [params, setParams] = useSearchParams()
  const f: Filters = { q: params.get('q') ?? '', categorie: params.get('categorie') ?? '', taille: params.get('taille') ?? '', min: digits(params.get('min')), max: digits(params.get('max')), tri: params.get('tri') ?? '' }
  // Les filtres vivent dans l'adresse : partage, retour et rechargement les retrouvent.
  // L'adresse est relue à chaque changement : une recherche en attente n'efface pas un filtre choisi entre-temps.
  const set = (patch: Partial<Filters>) => {
    const now = new URLSearchParams(location.search)
    const p = new URLSearchParams()
    for (const k of KEYS) { const v = patch[k] ?? now.get(k); if (v) p.set(k, v) }
    setParams(p, { replace: true, preventScrollReset: true })
  }
  const list = useInfiniteQuery({ queryKey: ['products', f], queryFn: ({ pageParam }) => query(f, pageParam), initialPageParam: 1, getNextPageParam: (l) => (l.page < l.pages ? l.page + 1 : undefined), placeholderData: keepPreviousData })
  const categories = useCategories().data ?? []
  const [open, setOpen] = useState(false)
  const first = list.data?.pages[0]
  const items = list.data?.pages.flatMap((p) => p.items) ?? []
  const chips = [
    f.q && { key: 'q', label: `« ${f.q} »`, off: { q: '' } },
    f.categorie && { key: 'c', label: categories.find((c) => c.slug === f.categorie)?.name ?? f.categorie, off: { categorie: '' } },
    f.taille && { key: 's', label: `${t('common.size')} ${f.taille}`, off: { taille: '' } },
    f.min && { key: 'min', label: t('catalog.from', { price: fcfa(+f.min) }), off: { min: '' } },
    f.max && { key: 'max', label: t('catalog.to', { price: fcfa(+f.max) }), off: { max: '' } },
  ].filter((c) => !!c)

  return (
    <div className="wrap pb-20 pt-8 lg:pb-32 lg:pt-14">
      <h1 className="title">{t('catalog.title')}</h1>
      <div className="mt-6 grid gap-x-12 lg:mt-10 lg:grid-cols-[14rem_1fr]">
        <aside className="hidden lg:block"><div className="sticky top-28"><FilterFields f={f} set={set} sizes={first?.sizes ?? []} /></div></aside>
        <div className="min-w-0">
          <div className="flex flex-wrap gap-3">
            <SearchBox value={f.q} onChange={(q) => set({ q })} autoFocus={params.has('recherche')} />
            <Button variant="outline" size="lg" className="min-h-12 flex-1 px-4 text-base lg:hidden" onClick={() => setOpen(true)}><SlidersHorizontal />{t('catalog.filters')}{chips.length > 0 && <span className="num">({chips.length})</span>}</Button>
            <Select aria-label={t('catalog.sort')} wrapperClass="flex-1 lg:w-52 lg:flex-none" value={f.tri || 'new'} onChange={(e) => set({ tri: e.target.value === 'new' ? '' : e.target.value })}>{SORTS.map((s) => <option key={s} value={s}>{t(`catalog.sort_${s}`)}</option>)}</Select>
          </div>
          <div className="mt-4 flex min-h-11 flex-wrap items-center gap-2">
            <p role="status" className="num mr-2 text-muted-foreground">{first ? t('catalog.results', { count: first.total }) : ' '}</p>
            {chips.length > 0 && (
              <ul aria-label={t('catalog.active')} className="contents">
                {chips.map((c) => <li key={c.key}><button type="button" onClick={() => set(c.off)} aria-label={t('catalog.removeFilter', { name: c.label })} className="inline-flex min-h-11 items-center gap-1.5 rounded-control bg-veil px-3 text-sm font-semibold hover:opacity-80">{c.label}<X className="size-4" aria-hidden /></button></li>)}
                {chips.length > 1 && <li><Button variant="link" size="bare" className="px-2 text-sm" onClick={() => set({ ...NONE, tri: f.tri })}>{t('catalog.clear')}</Button></li>}
              </ul>
            )}
          </div>
          <div className="mt-4">
            {list.error && !items.length ? <ErrorState error={list.error} retry={list.refetch} />
              : !first ? <div className={cn(GRID, 'lg:grid-cols-3 xl:grid-cols-4')}><CardSkeletons /></div>
              : !items.length ? <Empty title={t('catalog.emptyTitle')} text={t('catalog.emptyText')}><Button variant="outline" onClick={() => set(NONE)}>{t('catalog.clear')}</Button></Empty>
              : (
                <>
                  <div className={cn(GRID, 'transition-opacity lg:grid-cols-3 xl:grid-cols-4', list.isPlaceholderData && 'opacity-50')}>{items.map((p, i) => <ProductCard key={p.id} product={p} eager={i < 2} sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 26vw, 50vw" />)}</div>
                  <div className="mt-14 flex flex-col items-center gap-4">
                    <p className="num text-muted-foreground">{t('catalog.seen', { seen: items.length, total: first.total })}</p>
                    {list.isFetchNextPageError && <p role="alert" className="font-medium text-destructive">{errorText(list.error)}</p>}
                    {list.hasNextPage && <Button variant="outline" size="lg" loading={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>{t('catalog.more')}</Button>}
                  </div>
                </>
              )}
          </div>
        </div>
      </div>
      <FilterSheet key={String(open)} open={open} onOpenChange={setOpen} start={f} apply={(d) => { set(d); setOpen(false) }} />
    </div>
  )
}

function SearchBox({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus: boolean }) {
  const { t } = useTranslation()
  const [text, setText] = useState(value)
  const timer = useRef<number>(undefined)
  const input = useRef<HTMLInputElement>(null)
  // Pendant la frappe, l'espace final reste : sans lui, « robe longue » devenait « robelongue ».
  useEffect(() => setText((x) => (x.trim() === value ? x : value)), [value])
  useEffect(() => { if (autoFocus) input.current?.focus() }, [autoFocus])
  useEffect(() => () => clearTimeout(timer.current), [])
  const change = (v: string, delay = 350) => { setText(v); clearTimeout(timer.current); timer.current = window.setTimeout(() => onChange(v.trim()), delay) }
  return (
    <form role="search" className="relative w-full lg:w-auto lg:flex-1" onSubmit={(e) => { e.preventDefault(); change(text, 0); input.current?.blur() }}>
      <Search className="pointer-events-none absolute left-3 top-3.5 size-5 text-muted-foreground" aria-hidden />
      <Input ref={input} type="text" inputMode="search" enterKeyHint="search" value={text} onChange={(e) => change(e.target.value)} aria-label={t('catalog.search')} placeholder={t('catalog.searchHint')} className="px-11" maxLength={80} />
      {text && <button type="button" aria-label={t('catalog.clearSearch')} onClick={() => { change('', 0); input.current?.focus() }} className="absolute right-0 top-0 grid size-12 place-items-center"><X className="size-5" /></button>}
    </form>
  )
}
const pill = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-control border px-3 font-medium transition-colors'

function FilterFields({ f, set, sizes }: { f: Filters; set: (p: Partial<Filters>) => void; sizes: string[] }) {
  const { t } = useTranslation()
  const categories = (useCategories().data ?? []).filter((c) => c.count > 0)
  return (
    <div className="grid gap-8">
      <fieldset>
        <legend className="mb-2 font-display text-xl font-semibold">{t('catalog.category')}</legend>
        <div className="flex flex-wrap gap-2 lg:block">
          {[{ slug: '', name: t('catalog.all') }, ...categories].map((c) => (
            <button key={c.slug} type="button" aria-pressed={f.categorie === c.slug} onClick={() => set({ categorie: c.slug, taille: '' })}
              className={cn(pill, 'lg:flex lg:w-full lg:justify-start lg:border-0 lg:px-0 lg:hover:underline', f.categorie === c.slug ? 'border-brand bg-veil font-bold lg:bg-transparent lg:text-brand lg:underline lg:decoration-2 lg:underline-offset-4' : 'border-input')}>{c.name}</button>
          ))}
        </div>
      </fieldset>
      {(sizes.length > 0 || f.taille) && (
        <fieldset>
          <legend className="mb-2 font-display text-xl font-semibold">{t('common.size')}</legend>
          <div className="flex flex-wrap gap-2">{(sizes.length ? sizes : [f.taille]).map((s) => <button key={s} type="button" aria-pressed={f.taille === s} onClick={() => set({ taille: f.taille === s ? '' : s })} className={cn(pill, f.taille === s ? 'border-primary bg-primary text-primary-foreground' : 'border-input hover:border-foreground')}>{s}</button>)}</div>
        </fieldset>
      )}
      <fieldset>
        <legend className="mb-2 font-display text-xl font-semibold">{t('catalog.price')}</legend>
        <div className="flex items-center gap-2">{(['min', 'max'] as const).map((k) => <PriceInput key={k} label={t(`catalog.${k}`)} placeholder={k === 'min' ? 'Min' : 'Max'} value={f[k]} onChange={(v) => set({ [k]: v })} />)}</div>
      </fieldset>
    </div>
  )
}
function PriceInput({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  const commit = () => { const v = digits(text); setText(v); if (v !== value) onChange(v) }
  return <Input inputMode="numeric" aria-label={label} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value.replace(/\D/g, '').slice(0, 9))} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} className="num min-w-0" />
}
/** Les choix se préparent dans le panneau ; le bouton annonce le nombre d'articles avant de les appliquer. */
function FilterSheet({ open, onOpenChange, start, apply }: { open: boolean; onOpenChange: (o: boolean) => void; start: Filters; apply: (f: Filters) => void }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(start)
  const { data } = useQuery({ queryKey: ['products', 'count', draft], queryFn: () => query(draft, 1), enabled: open, placeholderData: keepPreviousData })
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t('catalog.filters')}
      footer={<div className="flex gap-2"><Button variant="outline" size="lg" className="text-base" onClick={() => setDraft({ ...NONE, tri: draft.tri, q: draft.q })}>{t('catalog.clear')}</Button><Button size="lg" className="num flex-1" onClick={() => apply(draft)}>{t('catalog.apply', { count: data?.total ?? 0 })}</Button></div>}>
      <FilterFields f={draft} set={(p) => setDraft((d) => ({ ...d, ...p }))} sizes={data?.sizes ?? []} />
    </Sheet>
  )
}
