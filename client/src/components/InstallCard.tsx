import { Download, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useInstall } from '@/hooks/install'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'

/**
 * Installer le site comme une application : icône sur l'écran d'accueil, plein écran, notifications.
 * `compact` : un simple bouton, pour le pied de page. Rien ne s'affiche si c'est déjà installé ou impossible.
 */
export function InstallCard({ compact, className }: { compact?: boolean; className?: string }) {
  const { t } = useTranslation()
  const { state, install } = useInstall()
  const [help, setHelp] = useState(false)
  if (state === 'installed' || state === 'none') return null
  const click = () => (state === 'ready' ? void install() : setHelp((v) => !v))
  const steps = state === 'ios' && (help || !compact) && (
    <ol className="mt-3 list-decimal space-y-1.5 pl-5"><li>{t('install.ios1')}</li><li>{t('install.ios2')}</li><li>{t('install.ios3')}</li></ol>
  )
  if (compact)
    return (
      <div className={className}>
        <Button variant="outline" onClick={click} aria-expanded={state === 'ios' ? help : undefined}><Download />{t('install.button')}</Button>
        {steps}
      </div>
    )
  return (
    <section className={cn('flex flex-col gap-4 bg-surface p-5 sm:flex-row sm:items-start sm:p-6', className)}>
      <Smartphone className="size-7 shrink-0 text-brand" aria-hidden />
      <div className="flex-1">
        <h2 className="text-xl">{t('install.title')}</h2>
        <p className="mt-1 text-muted-foreground">{t('install.text')}</p>
        {steps}
      </div>
      {state === 'ready' && <Button onClick={click}><Download />{t('install.button')}</Button>}
    </section>
  )
}
