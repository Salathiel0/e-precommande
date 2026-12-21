import { ImagePlus, LoaderCircle } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { api, errorText } from '@/lib/api'
import { cn } from '@/lib/utils'

export const useT = () => useTranslation('admin').t
export const Head = ({ title, children }: { title: string; children?: ReactNode }) => <div className="mb-6 flex min-h-11 flex-wrap items-center justify-between gap-3"><h1 className="text-3xl">{title}</h1>{children && <div className="flex flex-wrap gap-2">{children}</div>}</div>
export const Panel = ({ title, hint, aside, children, className }: { title?: string; hint?: string; aside?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={cn('border bg-background p-4 sm:p-5', className)}>
    {title && <div className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2"><div><h2 className="text-xl">{title}</h2>{hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}</div>{aside}</div>}
    {children}
  </section>
)
/** Deux ou trois choix exclusifs, côte à côte. */
export function Segments<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-control border border-input">
      {options.map(([v, l]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} className={cn('min-h-11 px-3.5 font-medium', v === value ? 'bg-foreground text-background' : 'hover:bg-surface')}>{l}</button>)}
    </div>
  )
}
export type Column<T> = { key: string; label: string; cell: (row: T) => ReactNode; right?: boolean; main?: boolean }
/** Tableau sur ordinateur, fiches sur téléphone. */
export function Table<T extends { id: number }>({ rows, columns, caption }: { rows: T[]; columns: Column<T>[]; caption: string }) {
  return (
    <>
      <div className="hidden overflow-x-auto border bg-background md:block">
        <table className="num w-full text-left">
          <caption className="sr-only">{caption}</caption>
          <thead><tr className="border-b bg-surface">{columns.map((c) => <th key={c.key} scope="col" className={cn('whitespace-nowrap px-4 py-3 text-sm font-semibold', c.right && 'text-right')}>{c.label}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id} className="relative border-b last:border-0 hover:bg-surface">{columns.map((c) => <td key={c.key} className={cn('px-4 py-2.5', c.right && 'text-right')}>{c.cell(r)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <ul className="grid gap-3 md:hidden">
        {rows.map((r) => (
          <li key={r.id} className="num relative border bg-background p-4">
            {columns.filter((c) => c.main).map((c) => <div key={c.key} className="mb-2 text-lg">{c.cell(r)}</div>)}
            <dl className="grid gap-1.5">{columns.filter((c) => !c.main).map((c) => <div key={c.key} className="flex items-baseline justify-between gap-4"><dt className="shrink-0 text-sm text-muted-foreground">{c.label}</dt><dd className="min-w-0 text-right">{c.cell(r)}</dd></div>)}</dl>
          </li>
        ))}
      </ul>
    </>
  )
}
export async function uploadImage(file: File) {
  const body = new FormData()
  body.append('image', file)
  return (await api.post<{ url: string }>('/admin/uploads', body)).url
}
export function UploadButton({ label, onUploaded, max = 1, className }: { label: string; onUploaded: (urls: string[]) => void; max?: number; className?: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    const urls: string[] = []
    try { for (const f of [...files].slice(0, max)) urls.push(await uploadImage(f)) } catch (e) { toast.error(errorText(e)) }
    if (urls.length) onUploaded(urls)
    setBusy(false)
    if (input.current) input.current.value = ''
  }
  return (
    <>
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className={cn('flex min-h-24 flex-col items-center justify-center gap-2 border border-dashed border-input p-3 text-center text-sm font-semibold hover:border-foreground hover:bg-surface', className)}>
        {busy ? <LoaderCircle className="size-6 animate-spin" aria-hidden /> : <ImagePlus className="size-6" aria-hidden />}{label}
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple={max > 1} className="hidden" onChange={(e) => pick(e.target.files)} />
    </>
  )
}
