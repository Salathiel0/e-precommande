import { Pause, Play } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from './ui/button'

export function AutoplayButton({ playing, toggle }: { playing: boolean; toggle: () => void }) {
  const { t } = useTranslation()
  return <Button variant="quiet" size="icon" aria-label={t(playing ? 'home.pause' : 'home.play')} onClick={toggle}>{playing ? <Pause /> : <Play />}</Button>
}
