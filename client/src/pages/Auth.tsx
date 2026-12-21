import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Controller, useForm, type FieldErrors } from 'react-hook-form'
import { Trans, useTranslation } from 'react-i18next'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { ErrorState, Loading, Missing } from '@/components/bits'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, Input, PasswordInput } from '@/components/ui/field'
import { setSession, useAuth, useShop, useTitle } from '@/hooks/data'
import i18n from '@/i18n'
import { api, ApiError, errorText } from '@/lib/api'
import { useCartCount } from '@/lib/cart'
import { phone, wa } from '@/lib/format'
import type { User } from '@/lib/types'
import { cn, safeNext } from '@/lib/utils'

const text = z.string().trim().min(1, 'required')
const whatsapp = z.string().trim().min(1, 'required').refine((v) => { const d = v.replace(/[\s().-]/g, ''); return /^(\d{10}|(\+|00)?225\d{10}|(\+|00)[1-9]\d{7,14})$/.test(d) }, 'whatsapp')
const password = z.string().min(8, 'password').refine((v) => new TextEncoder().encode(v).length <= 72, 'passwordLong')
export const useFieldError = () => {
  const { t } = useTranslation()
  return (errors: FieldErrors, name: string) => { const m = errors[name]?.message as string | undefined; return m && t(`form.${m}`, { defaultValue: t('form.invalid') }) }
}

export function Strength({ value }: { value: string }) {
  const { t } = useTranslation()
  if (!value) return <>{t('auth.passwordHint')}</>
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(value)).length
  const score = value.length < 8 ? 1 : Math.min(4, 1 + (value.length >= 12 ? 1 : 0) + (value.length >= 16 ? 1 : 0) + (variety >= 3 ? 1 : 0) + (variety === 4 ? 1 : 0))
  return (
    <span className="block" aria-live="polite">
      <span aria-hidden className="mb-1.5 mt-0.5 grid grid-cols-4 gap-1">{[1, 2, 3, 4].map((n) => <span key={n} className={cn('h-1', n <= score ? (score === 1 ? 'bg-destructive' : score === 2 ? 'bg-warning' : 'bg-success') : 'bg-border')} />)}</span>
      {t('auth.strength', { level: t(`auth.strength${score}`) })}{value.length < 8 && `. ${t('auth.passwordHint')}`}
    </span>
  )
}
function Shell({ title, lead, children, kept }: { title: string; lead?: ReactNode; children: ReactNode; kept?: boolean }) {
  const { t } = useTranslation()
  useTitle(title)
  return (
    <div className="wrap pb-20 pt-10 lg:pb-32 lg:pt-20">
      <div className="mx-auto max-w-lg">
        <h1 className="text-5xl lg:text-6xl">{title}</h1>
        {lead && <p className="mt-4 text-lg text-muted-foreground">{lead}</p>}
        {kept && <p className="mt-5 bg-veil px-4 py-3 font-medium">{t('auth.cartKept')}</p>}
        <div className="mt-8">{children}</div>
      </div>
    </div>
  )
}
function useAfter() {
  const [params] = useSearchParams()
  const next = safeNext(params.get('retour'))
  const go = useNavigate()
  return { next, suffix: next ? `?retour=${encodeURIComponent(next)}` : '', done: (u: User) => { setSession(u); void go(next ?? (u.role === 'ADMIN' ? '/admin' : '/compte'), { replace: true }) } }
}
const target = (u: User, next: string | null) => next ?? (u.role === 'ADMIN' ? '/admin' : '/compte')

const loginForm = z.object({ whatsapp, password: z.string().min(1, 'required') })
export function Login() {
  const { t } = useTranslation()
  const { next, suffix, done } = useAfter()
  const { user } = useAuth()
  const count = useCartCount()
  const err = useFieldError()
  const f = useForm({ resolver: zodResolver(loginForm), defaultValues: { whatsapp: '', password: '' } })
  const e = f.formState.errors
  if (user && !f.formState.isSubmitted) return <Navigate to={target(user, next)} replace />
  const submit = f.handleSubmit(async (d) => { try { done((await api.post<{ user: User }>('/auth/login', d)).user) } catch (x) { f.setError('root', { message: errorText(x) }) } })
  return (
    <Shell title={t('auth.login')} lead={t('auth.loginLead')} kept={next === '/panier' && count > 0}>
      <form onSubmit={submit} noValidate className="grid gap-5">
        <Field label={t('auth.whatsapp')} error={err(e, 'whatsapp')}><Input type="tel" inputMode="tel" autoComplete="username" {...f.register('whatsapp')} /></Field>
        <Field label={t('auth.password')} error={err(e, 'password')}><PasswordInput autoComplete="current-password" {...f.register('password')} /></Field>
        {e.root && <p role="alert" className="font-medium text-destructive">{e.root.message}</p>}
        <Button type="submit" size="lg" loading={f.formState.isSubmitting}>{t('auth.login')}</Button>
      </form>
      <p className="mt-4"><Link to="/mot-de-passe-oublie" className="link inline-flex min-h-11 items-center">{t('auth.forgot')}</Link></p>
      <p className="border-t pt-5">{t('auth.noAccount')} <Link to={`/inscription${suffix}`} className="link">{t('auth.register')}</Link></p>
    </Shell>
  )
}
const registerForm = z.object({ firstName: text, lastName: text, whatsapp, residence: text, password, prefPromo: z.boolean() })
export function Register() {
  const { t } = useTranslation()
  const { next, suffix, done } = useAfter()
  const { user } = useAuth()
  const count = useCartCount()
  const err = useFieldError()
  const f = useForm({ resolver: zodResolver(registerForm), defaultValues: { firstName: '', lastName: '', whatsapp: '', residence: '', password: '', prefPromo: false } })
  const e = f.formState.errors
  if (user && !f.formState.isSubmitted) return <Navigate to={target(user, next)} replace />
  const submit = f.handleSubmit(async (d) => {
    try { const r = await api.post<{ user: User }>('/auth/register', { ...d, locale: i18n.language }); toast.success(t('auth.welcome', { name: r.user.firstName })); done(r.user) }
    catch (x) { if (x instanceof ApiError && x.code === 'VALIDATION' && x.details?.whatsapp) f.setError('whatsapp', { message: 'whatsapp' }); else f.setError('root', { message: errorText(x) }) }
  })
  return (
    <Shell title={t('auth.register')} lead={t('auth.registerLead')} kept={next === '/panier' && count > 0}>
      <form onSubmit={submit} noValidate className="grid gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t('auth.firstName')} error={err(e, 'firstName')}><Input autoComplete="given-name" maxLength={60} {...f.register('firstName')} /></Field>
          <Field label={t('auth.lastName')} error={err(e, 'lastName')}><Input autoComplete="family-name" maxLength={60} {...f.register('lastName')} /></Field>
        </div>
        <Field label={t('auth.whatsapp')} hint={t('auth.whatsappHint')} error={err(e, 'whatsapp')}><Input type="tel" inputMode="tel" autoComplete="tel" {...f.register('whatsapp')} /></Field>
        <Field label={t('auth.residence')} hint={t('auth.residenceHint')} error={err(e, 'residence')}><Input autoComplete="address-level2" maxLength={120} {...f.register('residence')} /></Field>
        <Field label={t('auth.password')} hint={<Strength value={f.watch('password')} />} error={err(e, 'password')}><PasswordInput autoComplete="new-password" {...f.register('password')} /></Field>
        <Controller control={f.control} name="prefPromo" render={({ field }) => <Checkbox label={t('auth.promo')} checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />} />
        {e.root && <p role="alert" className="font-medium text-destructive">{e.root.message}</p>}
        <Button type="submit" size="lg" loading={f.formState.isSubmitting}>{t('auth.register')}</Button>
        <p className="text-sm text-muted-foreground"><Trans i18nKey="auth.privacy" components={{ 1: <Link to="/confidentialite" className="link" /> }} /></p>
      </form>
      <p className="mt-5 border-t pt-5">{t('auth.hasAccount')} <Link to={`/connexion${suffix}`} className="link">{t('auth.login')}</Link></p>
    </Shell>
  )
}
export function Forgot() {
  const { t } = useTranslation()
  const shop = useShop()
  return (
    <Shell title={t('auth.forgotTitle')} lead={t(shop?.whatsapp ? 'auth.forgotText' : 'auth.forgotNone')}>
      {shop?.whatsapp ? <><p className="num mb-5 text-xl font-semibold">{phone(shop.whatsapp)}</p><Button asChild size="lg"><a href={wa(shop.whatsapp, t('auth.forgotMessage'))} target="_blank" rel="noreferrer">{t('home.whatsapp')}</a></Button></> : <Missing>{t('shop.phone')}</Missing>}
      <p className="mt-8"><Link to="/connexion" className="link">{t('auth.login')}</Link></p>
    </Shell>
  )
}
export function Reset() {
  const { t } = useTranslation()
  const { token } = useParams()
  const go = useNavigate()
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const check = useQuery({ queryKey: ['reset', token], queryFn: () => api.get<{ firstName: string }>(`/auth/reset/${token}`), staleTime: Infinity, retry: false })
  if (check.error) return <Shell title={t('auth.resetTitle')}><ErrorState error={check.error} /><Button asChild variant="outline"><Link to="/mot-de-passe-oublie">{t('auth.forgot')}</Link></Button></Shell>
  if (!check.data) return <Loading className="wrap" />
  return (
    <Shell title={t('auth.resetTitle')} lead={t('auth.resetText', { name: check.data.firstName })}>
      <form noValidate className="grid gap-5" onSubmit={async (ev) => {
        ev.preventDefault()
        const r = password.safeParse(value)
        if (!r.success) return setError(t(`form.${r.error.issues[0].message}`))
        setBusy(true)
        try { const { user } = await api.post<{ user: User }>(`/auth/reset/${token}`, { password: value }); setSession(user); toast.success(t('account.passwordChanged')); void go('/compte', { replace: true }) } catch (x) { setError(errorText(x)) } finally { setBusy(false) }
      }}>
        <Field label={t('account.newPassword')} hint={<Strength value={value} />} error={error}><PasswordInput autoComplete="new-password" value={value} onChange={(e) => { setValue(e.target.value); setError('') }} /></Field>
        <Button type="submit" size="lg" loading={busy}>{t('auth.resetSave')}</Button>
      </form>
    </Shell>
  )
}
