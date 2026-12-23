import { Bell, BellRing } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { usePush } from '@/hooks/push'
import { Button } from './ui/button'

/** `prompt` : version affichée après la première précommande, que l'on peut écarter. */
export function PushCard({ prompt }: { prompt?: boolean }) {
  const { t } = useTranslation()
  const { state, enable, disable } = usePush()
  const [busy, setBusy] = useState(false)
  const [hidden, setHidden] = useState(false)
  if (state === 'loading' || hidden || (prompt && (state === 'on' || state === 'unsupported' || state === 'denied'))) return null
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true)
    try { if ((await f()) === true) toast.success(t('push.enabled')) } catch (e) { console.error('Notifications :', e); toast.error(t('push.failed')) } finally { setBusy(false) }
  }
  const later = prompt && <Button variant="quiet" onClick={() => setHidden(true)}>{t('push.later')}</Button>
  if (state === 'ios-install')
    return (
      <section className="bg-surface p-5 sm:p-6">
        <h2 className="text-2xl">{t('push.iosTitle')}</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5"><li>{t('push.ios1')}</li><li>{t('push.ios2')}</li><li>{t('push.ios3')}</li></ol>
        <p className="mt-3 text-sm text-muted-foreground">{t('push.iosNote')}</p>
        {later}
      </section>
    )
  const text = { unsupported: 'push.unsupported', denied: 'push.denied', on: 'push.on', off: 'push.text' }[state]
  return (
    <section className="flex flex-col gap-4 bg-surface p-5 sm:flex-row sm:items-center sm:p-6">
      {state === 'on' ? <BellRing className="size-7 shrink-0 text-success" aria-hidden /> : <Bell className="size-7 shrink-0 text-brand" aria-hidden />}
      <div className="flex-1"><h2 className="text-xl">{t('push.title')}</h2><p className="mt-1 text-muted-foreground">{t(text)}</p></div>
      {state === 'off' && <div className="flex flex-wrap gap-2"><Button loading={busy} onClick={() => run(enable)}>{t('push.enable')}</Button>{later}</div>}
      {state === 'on' && <Button variant="outline" loading={busy} onClick={() => run(disable)}>{t('push.disable')}</Button>}
    </section>
  )
}
