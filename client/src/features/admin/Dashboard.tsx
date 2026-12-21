import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Empty, ErrorState, Loading, Photo } from '@/components/bits'
import { Button } from '@/components/ui/button'
import { useShop } from '@/hooks/data'
import { api } from '@/lib/api'
import { dateTime, fcfa, longDate, monthLabel, shortDate, weekday } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Head, Panel, Segments, useT } from './ui'

type Stats = {
  products: number; catalogValue: number; clients: number; orders: number; ordersValue: number; pending: number; doneValue: number
  waiting: { id: number; name: string; image: string | null; size: string | null; quantity: number; number: string; createdAt: string; client: string }[]
  series: { date: string; count: number }[]; weekdays: { day: number; count: number }[]; top: { name: string; image: string | null; quantity: number }[]
}
type Range = '7d' | '30d' | '12m'
export default function Dashboard() {
  const t = useT()
  const [range, setRange] = useState<Range>('30d')
  const [top, setTop] = useState<'week' | 'month'>('month')
  const { data: s, error, refetch, isPlaceholderData } = useQuery({ queryKey: ['admin', 'stats', range, top], queryFn: () => api.get<Stats>(`/admin/stats?range=${range}&top=${top}`), placeholderData: keepPreviousData, staleTime: 0 })
  if (error && !s) return <ErrorState error={error} retry={refetch} />
  if (!s) return <Loading />
  const monthly = s.series[0]?.date.length === 7
  const label = (d: string) => (monthly ? monthLabel(`${d}-15`) : shortDate(d))
  const has = s.series.some((d) => d.count)
  const max = Math.max(1, ...s.top.map((x) => x.quantity))
  const small = [['products', s.products], ['catalogValue', fcfa(s.catalogValue)], ['clients', s.clients]] as const
  return (
    <>
      <Head title={t('nav.dashboard')} />
      <Todo />
      <section className="grid gap-px border bg-border sm:grid-cols-2 xl:grid-cols-4">
        <Link to="/admin/precommandes?statut=EN_ATTENTE" className="bg-veil p-5 hover:opacity-90"><p className="font-medium">{t('dash.pending')}</p><p className="num mt-2 font-display text-5xl font-semibold tracking-tight">{s.pending}</p><p className="mt-1 text-sm">{t('dash.pendingHint')}</p></Link>
        {([['orders', s.orders, 'ordersHint'], ['value', fcfa(s.ordersValue), 'ordersHint'], ['done', fcfa(s.doneValue)]] as const).map(([k, v, h]) => (
          <div key={k} className="bg-background p-5"><p className="font-medium text-muted-foreground">{t(`dash.${k}`)}</p><p className="num mt-2 whitespace-nowrap font-display text-3xl font-semibold tracking-tight">{v}</p>{h && <p className="mt-1 text-sm text-muted-foreground">{t(`dash.${h}`)}</p>}</div>
        ))}
      </section>
      <dl className="flex flex-wrap gap-x-10 gap-y-2 border border-t-0 bg-background px-5 py-4">{small.map(([k, v]) => <div key={k} className="flex items-baseline gap-2"><dt className="text-muted-foreground">{t(`dash.${k}`)}</dt><dd className="num font-semibold">{v}</dd></div>)}</dl>

      <div className="mt-8 flex flex-wrap items-center gap-3"><Segments label={t('dash.period')} value={range} onChange={setRange} options={[['7d', t('dash.7d')], ['30d', t('dash.30d')], ['12m', t('dash.12m')]]} /><p className="text-sm text-muted-foreground">{t('dash.excluded')}</p></div>
      <div className={cn('mt-4 grid gap-6 transition-opacity xl:grid-cols-[1.7fr_1fr]', isPlaceholderData && 'opacity-60')}>
        <Panel title={t(monthly ? 'dash.byMonth' : 'dash.byDay')}>{has ? <Bars data={s.series.map((d) => ({ x: label(d.date), full: monthly ? label(d.date) : longDate(d.date), count: d.count }))} first={t('dash.date')} /> : <Empty compact title={t('dash.noData')} text={t('dash.noDataText')} />}</Panel>
        <Panel title={t('dash.byWeekday')} hint={t('dash.byWeekdayHint')}>{has ? <Bars values data={s.weekdays.map((d) => ({ x: weekday(d.day, 'short'), full: weekday(d.day), count: d.count }))} first={t('dash.day')} /> : <Empty compact title={t('dash.noData')} text={t('dash.noDataText')} />}</Panel>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
        <Panel title={t('dash.top')} aside={<Segments label={t('dash.topPeriod')} value={top} onChange={setTop} options={[['week', t('dash.week')], ['month', t('dash.month')]]} />}>
          {s.top.length ? (
            <ol className="grid gap-4">{s.top.map((x, i) => (
              <li key={i} className="grid grid-cols-[3rem_1fr] items-center gap-3"><Photo src={x.image} alt="" sizes="48px" />
                <div><div className="flex justify-between gap-3"><span className="font-semibold">{x.name}</span><span className="num shrink-0">{t('dash.pieces', { count: x.quantity })}</span></div><div aria-hidden className="mt-2 h-2 bg-surface"><div className="h-full rounded-r-control bg-chart transition-[width] duration-300" style={{ width: `${(x.quantity / max) * 100}%` }} /></div></div>
              </li>))}</ol>
          ) : <Empty compact title={t('dash.noData')} text={t('dash.noDataText')} />}
        </Panel>
        <Panel title={t('dash.waiting')} hint={t('dash.waitingHint')}>
          {s.waiting.length ? (
            <ul className="max-h-[26rem] divide-y overflow-y-auto border-t">{s.waiting.map((w) => (
              <li key={w.id}><Link to={`/admin/precommandes/${w.number}`} className="grid grid-cols-[3rem_1fr] items-center gap-3 py-3 hover:bg-surface"><Photo src={w.image} alt="" sizes="48px" /><span><span className="block font-semibold">{w.name}{w.size && `, ${w.size}`} <span className="num">× {w.quantity}</span></span><span className="num text-sm text-muted-foreground">{w.client}, {w.number}, {dateTime(w.createdAt)}</span></span></Link></li>))}</ul>
          ) : <Empty compact title={t('dash.noWaiting')} text={t('dash.noWaitingText')} />}
        </Panel>
      </div>
    </>
  )
}
/** Une série, une teinte, un axe. Les mêmes valeurs existent en tableau pour les lecteurs d'écran. */
function Bars({ data, first, values }: { data: { x: string; full: string; count: number }[]; first: string; values?: boolean }) {
  const t = useT()
  const tick = { fill: 'var(--muted-foreground)', fontSize: 13 }
  return (
    <>
      <div className="h-64" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 18, right: 0, bottom: 0, left: -24 }} barCategoryGap={2} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="x" tickLine={false} axisLine={{ stroke: 'var(--input)' }} tick={tick} minTickGap={14} interval={values ? 0 : 'preserveStartEnd'} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={tick} width={56} />
            <Tooltip cursor={{ fill: 'var(--surface)' }} isAnimationActive={false} content={({ active, payload }) => active && payload?.[0] ? <div className="num rounded-control bg-foreground px-3 py-2 text-sm text-background"><p>{payload[0].payload.full}</p><p className="font-bold">{t('dash.count', { count: payload[0].payload.count })}</p></div> : null} />
            <Bar dataKey="count" fill="var(--chart)" maxBarSize={24} radius={[4, 4, 0, 0]} animationDuration={250}>{values && <LabelList dataKey="count" position="top" fill="var(--foreground)" fontSize={13} />}</Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3"><summary className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">{t('dash.table')}</summary>
        <div className="max-h-64 overflow-y-auto"><table className="num w-full text-sm"><thead><tr className="border-b text-left"><th className="py-1.5">{first}</th><th className="py-1.5 text-right">{t('dash.number')}</th></tr></thead><tbody>{data.map((d) => <tr key={d.full} className="border-b"><th scope="row" className="py-1.5 text-left font-normal">{d.full}</th><td className="text-right">{d.count}</td></tr>)}</tbody></table></div>
      </details>
    </>
  )
}
function Todo() {
  const t = useT()
  const shop = useShop()
  if (!shop) return null
  const missing = [...(['name', 'slogan', 'about', 'address', 'mapUrl', 'whatsapp', 'logo'] as const).filter((k) => !shop[k]), ...(shop.hoursSet ? [] : (['hours'] as const))]
  if (!missing.length) return null
  return (
    <section className="mb-6 flex flex-wrap items-center justify-between gap-4 border-l-4 border-warning bg-background p-4 sm:p-5">
      <div><h2 className="text-xl">{t('dash.todo')}</h2><p className="mt-1 text-muted-foreground">{t('dash.todoText')}</p><p className="mt-2 font-semibold">{missing.map((m) => t(`dash.m_${m}`)).join(', ')}</p></div>
      <Button asChild><Link to="/admin/boutique">{t('dash.todoGo')}</Link></Button>
    </section>
  )
}
