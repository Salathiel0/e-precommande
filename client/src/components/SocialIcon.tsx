import { Link2 } from 'lucide-react'
import { siFacebook, siInstagram, siPinterest, siSnapchat, siTelegram, siThreads, siTiktok, siWhatsapp, siX, siYoutube, type SimpleIcon } from 'simple-icons'
import { cn } from '@/lib/utils'

/** Le réseau se reconnaît à l'adresse du lien saisi par la boutique. Logos : Simple Icons (CC0). */
const NETWORKS: [RegExp, SimpleIcon][] = [
  [/(^|\.)instagram\.com$|(^|\.)instagr\.am$/, siInstagram],
  [/(^|\.)facebook\.com$|(^|\.)fb\.(com|me)$/, siFacebook],
  [/(^|\.)tiktok\.com$/, siTiktok],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, siYoutube],
  [/(^|\.)(x|twitter)\.com$/, siX],
  [/(^|\.)snapchat\.com$/, siSnapchat],
  [/(^|\.)pinterest\.[a-z.]+$|(^|\.)pin\.it$/, siPinterest],
  [/(^|\.)threads\.(net|com)$/, siThreads],
  [/(^|\.)(t\.me|telegram\.me|telegram\.org)$/, siTelegram],
  [/(^|\.)(wa\.me|whatsapp\.com)$/, siWhatsapp],
]
function network(url: string) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '')
    return NETWORKS.find(([re]) => re.test(host))?.[1]
  } catch { return undefined }
}
/** Icône du réseau, dans la couleur du texte. Un lien non reconnu garde une icône de lien neutre. */
export function SocialIcon({ url, className }: { url: string; className?: string }) {
  const icon = network(url)
  if (!icon) return <Link2 className={cn('size-5 shrink-0', className)} aria-hidden />
  return <svg viewBox="0 0 24 24" fill="currentColor" className={cn('size-5 shrink-0', className)} aria-hidden><path d={icon.path} /></svg>
}
