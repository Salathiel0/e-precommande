import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Empty, ErrorState, Loading, Photo } from '@/components/bits'
import { Button } from '@/components/ui/button'
import { Field, Input, Select, Textarea, Toggle } from '@/components/ui/field'
import { Confirm, Dialog } from '@/components/ui/overlay'
import { useCategories } from '@/hooks/data'
import { api, errorText } from '@/lib/api'
import { fcfa } from '@/lib/format'
import type { Category, Product } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Head, Panel, UploadButton, useT } from './ui'

/** Après un changement du catalogue, le site public se met aussi à jour. */
const useRefresh = () => { const qc = useQueryClient(); return () => { for (const k of ['admin', 'home', 'products', 'product', 'categories', 'quote']) void qc.invalidateQueries({ queryKey: [k] }) } }
const useProducts = () => useQuery({ queryKey: ['admin', 'products'], queryFn: () => api.get<Product[]>('/admin/products') })
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function Products() {
  const t = useT()
  const refresh = useRefresh()
  const { data, error, refetch } = useProducts()
  const [q, setQ] = useState('')
  const [del, setDel] = useState<Product | null>(null)
  if (error && !data) return <ErrorState error={error} retry={refetch} />
  if (!data) return <Loading />
  const rows = data.filter((p) => plain(`${p.name} ${p.category.name}`).includes(plain(q.trim())))
  const patch = async (id: number, d: object) => { try { await api.patch(`/admin/products/${id}`, d) } catch (e) { toast.error(errorText(e)) } refresh() }
  const remove = async () => { try { const r = await api.del<{ archived: boolean }>(`/admin/products/${del!.id}`); toast.success(t(r.archived ? 'products.archived' : 'products.deleted')) } catch (e) { toast.error(errorText(e)) } setDel(null); refresh() }
  return (
    <>
      <Head title={t('nav.products')}><Button asChild><Link to="nouveau"><Plus />{t('products.add')}</Link></Button></Head>
      {!data.length ? <Empty title={t('products.empty')} text={t('products.emptyText')} /> : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><Input className="max-w-md" value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('products.search')} placeholder={t('products.search')} /><p className="num text-muted-foreground">{t('products.featuredCount', { count: data.filter((p) => p.featured).length })}</p></div>
          {!rows.length && <p className="py-8">{t('products.noMatch')}</p>}
          <ul className="grid gap-px border bg-border">
            {rows.map((p) => (
              <li key={p.id} className="grid grid-cols-[4rem_1fr] items-center gap-x-4 gap-y-2 bg-background p-3 lg:grid-cols-[4rem_1fr_13rem_13rem_auto]">
                <Photo src={p.images[0]} alt="" sizes="64px" className={cn(!p.active && 'opacity-40')} />
                <div className="min-w-0"><Link to={String(p.id)} className="font-semibold underline-offset-4 hover:underline">{p.name}</Link><p className="text-muted-foreground"><span className="num">{fcfa(p.price)}</span>, {p.category.name}</p>{!!p.ordered && <p className="num text-sm text-muted-foreground">{t('products.ordered', { count: p.ordered })}</p>}</div>
                <Toggle className="col-span-2 lg:col-span-1 lg:justify-end" label={t('products.active')} checked={p.active} onCheckedChange={(active) => patch(p.id, { active })} />
                <Toggle className="col-span-2 lg:col-span-1 lg:justify-end" label={t('products.featured')} checked={p.featured} onCheckedChange={(featured) => patch(p.id, { featured })} />
                <div className="col-span-2 flex justify-end lg:col-span-1"><Button asChild variant="quiet" size="icon"><Link to={String(p.id)} aria-label={`${t('products.edit')} : ${p.name}`}><Pencil /></Link></Button><Button variant="quiet" size="icon" aria-label={t('products.deleteTitle', { name: p.name })} onClick={() => setDel(p)}><Trash2 /></Button></div>
              </li>
            ))}
          </ul>
        </>
      )}
      <Confirm open={!!del} onOpenChange={(o) => !o && setDel(null)} title={t('products.deleteTitle', { name: del?.name })} description={t(del?.ordered ? 'products.archiveText' : 'products.deleteText')} action={t('common.delete', { ns: 'common' })} onConfirm={remove} />
    </>
  )
}

export function ProductForm() {
  const { id } = useParams()
  const { data, error, refetch } = useProducts()
  const categories = useCategories()
  const t = useT()
  // Un formulaire ouvert reste affiché même si une mise à jour en arrière-plan échoue.
  if ((error && !data) || (categories.error && !categories.data)) return <ErrorState error={error ?? categories.error} retry={() => { void refetch(); void categories.refetch() }} />
  if (!data || !categories.data) return <Loading />
  const product = data.find((p) => String(p.id) === id)
  if (id !== 'nouveau' && !product) return <Empty title={t('errors.NOT_FOUND', { ns: 'common' })}><Button asChild><Link to="/admin/articles">{t('nav.products')}</Link></Button></Empty>
  if (!categories.data.length) return <Empty title={t('products.needCategory')}><Button asChild><Link to="/admin/categories">{t('categories.add')}</Link></Button></Empty>
  return <Form key={id} product={product} categories={categories.data} />
}
function Form({ product: p, categories }: { product?: Product; categories: Category[] }) {
  const t = useT()
  const { t: c } = useTranslation()
  const go = useNavigate()
  const refresh = useRefresh()
  const [d, setD] = useState({ name: p?.name ?? '', description: p?.description ?? '', price: p ? String(p.price) : '', categoryId: p ? String(p.category.id) : '', sizes: p?.sizes.join(', ') ?? '', prepDays: p?.prepDays ? String(p.prepDays) : '', images: p?.images ?? [] as string[], active: p?.active ?? true, featured: p?.featured ?? false })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (x: Partial<typeof d>) => { setD((o) => ({ ...o, ...x })); setErrors({}) }
  const move = (i: number, by: number) => { const a = [...d.images]; [a[i], a[i + by]] = [a[i + by], a[i]]; set({ images: a }) }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const price = Number(d.price.replace(/\s/g, ''))
    const prepDays = d.prepDays ? Number(d.prepDays) : null
    const x = { ...(prepDays !== null && (prepDays < 1 || prepDays > 60) && { prepDays: t('products.errorPrep') }), ...(!d.images.length && { images: t('products.errorPhoto') }), ...(!d.name.trim() && { name: c('form.required') }), ...(!(Number.isInteger(price) && price > 0) && { price: t('products.errorPrice') }), ...(!d.categoryId && { category: t('products.errorCategory') }) }
    setErrors(x)
    if (Object.keys(x).length) return
    setBusy(true)
    const body = { ...d, price, prepDays, categoryId: Number(d.categoryId), sizes: [...new Set(d.sizes.split(',').map((s) => s.trim()).filter(Boolean))] }
    try { await (p ? api.put(`/admin/products/${p.id}`, body) : api.post('/admin/products', body)); toast.success(t('products.saved')); refresh(); void go('/admin/articles') }
    catch (err) { toast.error(errorText(err)) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} noValidate>
      <Link to="/admin/articles" className="link mb-3 inline-flex min-h-11 items-center gap-2"><ArrowLeft className="size-4" aria-hidden />{t('nav.products')}</Link>
      <Head title={t(p ? 'products.edit' : 'products.add')}>{p?.active && <Button asChild variant="quiet"><Link to={`/article/${p.slug}`}>{t('products.view')}</Link></Button>}</Head>
      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="grid gap-6">
          <Panel title={t('products.photos')} hint={t('products.photosHint')}>
            <div className="grid max-w-xl grid-cols-3 gap-3">
              {d.images.map((src, i) => (
                <div key={src}><div className="relative"><Photo src={src} alt="" sizes="180px" /><Button size="icon" variant="outline" className="absolute right-1 top-1 bg-background" aria-label={t('products.removePhoto', { n: i + 1 })} onClick={() => set({ images: d.images.filter((x) => x !== src) })}><X /></Button>{i === 0 && <span className="absolute bottom-0 left-0 bg-background px-2 py-0.5 text-sm font-semibold">{t('products.cover')}</span>}</div>
                  {d.images.length > 1 && <div className="mt-1 flex justify-center"><Button size="icon" variant="quiet" disabled={i === 0} aria-label={t('products.movePrev', { n: i + 1 })} onClick={() => move(i, -1)}><ArrowLeft /></Button><Button size="icon" variant="quiet" disabled={i === d.images.length - 1} aria-label={t('products.moveNext', { n: i + 1 })} onClick={() => move(i, 1)}><ArrowRight /></Button></div>}
                </div>
              ))}
              {d.images.length < 3 && <UploadButton className="aspect-[4/5]" label={t('products.addPhoto')} max={3 - d.images.length} onUploaded={(urls) => setD((o) => ({ ...o, images: [...o.images, ...urls].slice(0, 3) }))} />}
            </div>
            {errors.images && <p role="alert" className="mt-2 font-medium text-destructive">{errors.images}</p>}
          </Panel>
          <Panel><div className="grid gap-5">
            <Field label={t('products.name')} error={errors.name}><Input maxLength={100} value={d.name} onChange={(e) => set({ name: e.target.value })} /></Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={t('products.price')} error={errors.price}><Input inputMode="numeric" className="num" value={d.price} onChange={(e) => set({ price: e.target.value.replace(/[^\d\s]/g, '') })} /></Field>
              <Field label={t('products.category')} error={errors.category}><Select value={d.categoryId} onChange={(e) => set({ categoryId: e.target.value })}><option value="">{t('categories.choose')}</option>{categories.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
            </div>
            <Field label={t('products.sizes')} optional hint={t('products.sizesHint')}><Input value={d.sizes} placeholder="S, M, L, XL" onChange={(e) => set({ sizes: e.target.value })} /></Field>
            <Field label={t('products.prepDays')} optional hint={t('products.prepHint')} error={errors.prepDays}><Input inputMode="numeric" className="num sm:max-w-40" maxLength={2} value={d.prepDays} onChange={(e) => set({ prepDays: e.target.value.replace(/\D/g, '') })} /></Field>
            <Field label={t('products.description')}><Textarea className="min-h-36" maxLength={2000} value={d.description} onChange={(e) => set({ description: e.target.value })} /></Field>
          </div></Panel>
        </div>
        <Panel className="lg:sticky lg:top-24"><div className="divide-y border-b"><Toggle label={t('products.active')} checked={d.active} onCheckedChange={(active) => set({ active })} /><Toggle label={t('products.featured')} hint={t('products.featuredHint')} checked={d.featured} onCheckedChange={(featured) => set({ featured })} /></div><Button type="submit" size="lg" className="mt-5 w-full" loading={busy}>{c('common.save')}</Button></Panel>
      </div>
    </form>
  )
}

export function Categories() {
  const t = useT()
  const { t: c } = useTranslation()
  const refresh = useRefresh()
  const qc = useQueryClient()
  const { data, error, refetch } = useCategories()
  const products = useProducts().data ?? []
  const [edit, setEdit] = useState<Partial<Category> | null>(null)
  const [del, setDel] = useState<Category | null>(null)
  const [to, setTo] = useState('')
  useEffect(() => setTo(''), [del])
  if (error && !data) return <ErrorState error={error} retry={refetch} />
  if (!data) return <Loading />
  const move = async (i: number, by: number) => {
    const a = [...data]; [a[i], a[i + by]] = [a[i + by], a[i]]
    qc.setQueryData(['categories'], a)
    try { await api.put('/admin/categories/order', { ids: a.map((x) => x.id) }) } catch (e) { toast.error(errorText(e)) }
    refresh()
  }
  const inside = del ? products.filter((p) => p.category.id === del.id).length || del.count : 0
  const remove = async () => { try { await api.del(`/admin/categories/${del!.id}`, to ? { replacementId: Number(to) } : {}); toast.success(t('categories.deleted')); setDel(null) } catch (e) { toast.error(errorText(e)) } refresh() }
  return (
    <>
      <Head title={t('nav.categories')}><Button onClick={() => setEdit({})}><Plus />{t('categories.add')}</Button></Head>
      {!data.length ? <Empty title={t('categories.empty')} text={t('categories.emptyText')} /> : (
        <ul className="grid gap-px border bg-border">
          {data.map((x, i) => (
            <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-background p-3">
              <Photo src={x.image} alt="" sizes="56px" className="w-14" />
              <div className="min-w-32 flex-1"><p className="font-semibold">{x.name}</p><p className="num text-sm text-muted-foreground">{c('home.items', { count: x.count })}</p></div>
              <div className="ml-auto flex"><Button variant="quiet" size="icon" disabled={!i} aria-label={t('categories.up', { name: x.name })} onClick={() => move(i, -1)}><ArrowUp /></Button><Button variant="quiet" size="icon" disabled={i === data.length - 1} aria-label={t('categories.down', { name: x.name })} onClick={() => move(i, 1)}><ArrowDown /></Button><Button variant="quiet" size="icon" aria-label={`${t('categories.edit')} : ${x.name}`} onClick={() => setEdit(x)}><Pencil /></Button><Button variant="quiet" size="icon" aria-label={t('categories.deleteTitle', { name: x.name })} onClick={() => setDel(x)}><Trash2 /></Button></div>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)} title={t(edit?.id ? 'categories.edit' : 'categories.add')}>{edit && <CategoryForm category={edit} done={() => { setEdit(null); refresh() }} />}</Dialog>
      <Confirm open={!!del} onOpenChange={(o) => !o && setDel(null)} title={t('categories.deleteTitle', { name: del?.name })} description={t(inside ? 'categories.deleteMove' : 'categories.deleteEmpty')} action={c('common.delete')} onConfirm={remove} disabled={inside > 0 && !to}>
        {inside > 0 && <Field label={t('categories.replacement')}><Select value={to} onChange={(e) => setTo(e.target.value)}><option value="">{t('categories.choose')}</option>{data.filter((x) => x.id !== del?.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>}
      </Confirm>
    </>
  )
}
function CategoryForm({ category, done }: { category: Partial<Category>; done: () => void }) {
  const t = useT()
  const { t: c } = useTranslation()
  const [name, setName] = useState(category.name ?? '')
  const [image, setImage] = useState(category.image ?? null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form noValidate className="grid gap-5" onSubmit={async (e) => {
      e.preventDefault()
      if (!name.trim()) return setError(c('form.required'))
      setBusy(true)
      try { await (category.id ? api.put(`/admin/categories/${category.id}`, { name, image }) : api.post('/admin/categories', { name, image })); toast.success(t('categories.saved')); done() } catch (x) { setError(errorText(x)) } finally { setBusy(false) }
    }}>
      <Field label={t('categories.name')} error={error}><Input maxLength={60} value={name} onChange={(e) => { setName(e.target.value); setError('') }} /></Field>
      <div><p className="font-semibold">{t('categories.image')}</p><p className="mb-2 text-sm text-muted-foreground">{t('categories.imageHint')}</p><div className="grid grid-cols-2 gap-3">{image && <Photo src={image} alt="" sizes="200px" />}<UploadButton label={t(image ? 'categories.change' : 'products.addPhoto')} onUploaded={([u]) => setImage(u)} /></div></div>
      <Button type="submit" size="lg" loading={busy}>{c('common.save')}</Button>
    </form>
  )
}
