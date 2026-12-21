import i18n, { type BackendModule } from 'i18next'
import { initReactI18next } from 'react-i18next'
import fr from './fr/common.json'

export const LANGUAGES = { fr: 'Français', en: 'English', es: 'Español', zh: '中文' } as const
export type Lang = keyof typeof LANGUAGES
const isLang = (v: unknown): v is Lang => typeof v === 'string' && v in LANGUAGES
const files = import.meta.glob<{ default: object }>('./*/*.json')

/** Chaque langue, et les textes de l'espace admin, ne sont téléchargés que si on s'en sert. */
const backend: BackendModule = {
  type: 'backend', init() {},
  read(lng, ns, done) {
    const load = files[`./${lng}/${ns}.json`]
    if (!load) return done(new Error('Langue absente'), false)
    load().then((m) => done(null, m.default as never), (e) => done(e, false))
  },
}
const stored = (() => { try { return localStorage.getItem('lang') } catch { return null } })()
/** Le français est la langue du site ; une autre langue est un choix de la visiteuse. */
export const ready = i18n.use(backend).use(initReactI18next).init({
  lng: isLang(stored) ? stored : 'fr', fallbackLng: 'fr', supportedLngs: Object.keys(LANGUAGES), ns: ['common'], defaultNS: 'common', fallbackNS: 'common',
  resources: { fr: { common: fr } }, partialBundledLanguages: true, interpolation: { escapeValue: false }, react: { useSuspense: true },
})
const apply = (l: string) => { document.documentElement.lang = l }
i18n.on('languageChanged', apply)
apply(i18n.language ?? 'fr')
export function setLanguage(l: string) {
  if (!isLang(l)) return
  try { localStorage.setItem('lang', l) } catch { /* stockage bloqué */ }
  void i18n.changeLanguage(l)
}
export const hasLanguageChoice = () => isLang(stored)
export default i18n
