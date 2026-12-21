import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Empty, Missing } from '@/components/bits'
import { Button } from '@/components/ui/button'
import { useShop, useTitle } from '@/hooks/data'
import { phone } from '@/lib/format'

const Page = ({ title, children }: { title: string; children: ReactNode }) => { useTitle(title); return <article className="wrap pb-20 pt-10 lg:pb-32 lg:pt-20"><div className="max-w-2xl"><h1 className="title">{title}</h1><div className="mt-8 grid gap-8 text-lg">{children}</div></div></article> }
const Part = ({ title, children }: { title: string; children: ReactNode }) => <section><h2 className="text-2xl">{title}</h2><div className="mt-2">{children}</div></section>

export function LegalNotice() {
  const { t } = useTranslation()
  const shop = useShop()
  return (
    <Page title={t('legal.noticeTitle')}>
      <p className="bg-veil px-4 py-3 font-medium">{t('legal.todo')}</p>
      <Part title={t('legal.publisher')}><p>{shop?.name ?? <Missing>{t('shop.name')}</Missing>}</p><p><Missing>{t('legal.publisherFields')}</Missing></p></Part>
      <Part title={t('legal.host')}><Missing>{t('legal.hostFields')}</Missing></Part>
      <Part title={t('legal.contact')}><p>{shop?.address ?? <Missing>{t('shop.address')}</Missing>}</p><p className="num">{shop?.whatsapp ? phone(shop.whatsapp) : <Missing>{t('shop.phone')}</Missing>}</p></Part>
    </Page>
  )
}
export function Privacy() {
  const { t } = useTranslation()
  return <Page title={t('legal.privacyTitle')}>{['data', 'use', 'share', 'cookies', 'rights'].map((k) => <Part key={k} title={t(`legal.${k}`)}>{t(`legal.${k}Text`)}</Part>)}</Page>
}
export function NotFound() {
  const { t } = useTranslation()
  useTitle(t('notFound.title'))
  return <div className="wrap"><Empty page title={t('notFound.title')} text={t('notFound.text')}><Button asChild><Link to="/">{t('notFound.home')}</Link></Button></Empty></div>
}
