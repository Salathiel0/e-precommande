import { Dialog as D } from 'radix-ui'
import { X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Drawer } from 'vaul'
import { cn } from '@/lib/utils'
import { Button } from './button'

const overlay = 'fixed inset-0 z-50 bg-black/50 animate-overlay'
export function Dialog({ open, onOpenChange, title, description, children, wide }: { open: boolean; onOpenChange: (o: boolean) => void; title: ReactNode; description?: ReactNode; children?: ReactNode; wide?: boolean }) {
  const { t } = useTranslation()
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className={overlay} />
        <D.Content {...(description ? {} : { 'aria-describedby': undefined })} className={cn('fixed left-1/2 top-1/2 z-50 max-h-[92dvh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-control bg-background p-5 shadow-float animate-panel sm:p-7', wide ? 'max-w-3xl' : 'max-w-md')}>
          <div className="flex items-start justify-between gap-4">
            <D.Title className="pt-1.5 text-2xl">{title}</D.Title>
            <D.Close asChild><Button variant="quiet" size="icon" className="-mr-2 -mt-1" aria-label={t('common.close')}><X /></Button></D.Close>
          </div>
          {description && <D.Description className="mt-2 text-muted-foreground">{description}</D.Description>}
          {children && <div className="mt-5">{children}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
export function Confirm({ open, onOpenChange, title, description, action, onConfirm, children, disabled }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: ReactNode; action: string; onConfirm: () => Promise<unknown> | void; children?: ReactNode; disabled?: boolean }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} description={description}>
      {children}
      <div className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', !!children && 'mt-5')}>
        <Button variant="quiet" onClick={() => onOpenChange(false)}>{t('common.back')}</Button>
        <Button variant="danger" loading={busy} disabled={disabled} onClick={async () => { setBusy(true); try { await onConfirm() } finally { setBusy(false) } }}>{action}</Button>
      </div>
    </Dialog>
  )
}
/** Panneau qui monte du bas, à fermer d'un glissement. */
export function Sheet({ open, onOpenChange, title, children, footer }: { open: boolean; onOpenChange: (o: boolean) => void; title: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const { t } = useTranslation()
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Drawer.Content aria-describedby={undefined} className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col bg-background shadow-float outline-none">
          <Drawer.Handle className="mt-3 !bg-input" />
          <div className="flex items-center justify-between px-4 pt-2">
            <Drawer.Title className="text-2xl">{title}</Drawer.Title>
            <Button variant="quiet" size="icon" onClick={() => onOpenChange(false)} aria-label={t('common.close')}><X /></Button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
          {footer && <div className="border-t px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">{footer}</div>}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
