// The language of the site: the one in the address ("?lang=en"), or else the one that the visitor chose before, or
// else Spanish. The address says it so that a shared link opens in the language it was shared in.
//
// Every text goes next to where it's used, in both languages: t('Deshacer', 'Undo'). It's read when it's
// shown, so never keep the result in a module's constant: keep the pair, and `say` it later.

import type { Lang } from '../scripts/data/api.ts'

export type { Lang }
export type Pair = [es: string, en: string]

const KEY = 'language'
const PARAM = 'lang'
const DEFAULT: Lang = 'es'
const TITLE: Pair = ['TyriaBuilds | Fansite no oficial de Guild Wars 2', 'TyriaBuilds | Unofficial Guild Wars 2 fansite']
const DESCRIPTION: Pair = [
  'Editor de builds de Guild Wars 2 en español e inglés. Fansite no oficial, gratis y sin cuenta.',
  'Guild Wars 2 build editor in Spanish and English. Unofficial fansite, free and without an account.',
]

let current: Lang = fromAddress() ?? saved()

function fromAddress(): Lang | undefined {
  if (typeof location === 'undefined') return undefined
  const asked = new URLSearchParams(location.search).get(PARAM)
  return asked === 'en' || asked === 'es' ? asked : undefined
}

/** The page's address in a language, to open it like that. Spanish goes without saying it. */
export function addressIn(next: Lang, { pathname, search, hash }: Pick<Location, 'pathname' | 'search' | 'hash'>): string {
  const params = new URLSearchParams(search)
  if (next === DEFAULT) params.delete(PARAM)
  else params.set(PARAM, next)
  const query = params.toString()
  return `${pathname}${query && `?${query}`}${hash}`
}

function saved(): Lang {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : DEFAULT
  } catch {
    return DEFAULT // The browser blocks storage, or there is none, as in the tests.
  }
}

export const lang = () => current

/** Changes what `t` gives, and the page's own title. Whoever calls it also has to draw the page again. */
export function setLang(next: Lang) {
  current = next
  if (typeof document !== 'undefined') describePage()
}

/** Only for a choice of the visitor's own: opening somebody's link doesn't change theirs. */
export function rememberLang(next: Lang) {
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // It lasts until the page closes.
  }
}

export const t = <T,>(es: T, en: T): T => (current === 'es' ? es : en)
export const say = (pair: Pair) => t(...pair)

/** The build goes first, to tell the tabs apart. ArenaNet asks for the rest. */
export const titleFor = (build?: string) => (build ? `${build} | ${say(TITLE)}` : say(TITLE))

export function describePage() {
  document.documentElement.lang = current
  document.title = titleFor()
  document.querySelector('meta[name=description]')?.setAttribute('content', say(DESCRIPTION))
}
