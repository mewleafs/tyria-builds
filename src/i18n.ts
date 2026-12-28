// The language of the site: Spanish, until the visitor chooses English.
//
// Every text goes next to where it's used, in both languages: t('Deshacer', 'Undo'). It's read when it's
// shown, so never keep the result in a module's constant: keep the pair, and `say` it later.

import type { Lang } from '../scripts/data/api.ts'

export type { Lang }
export type Pair = [es: string, en: string]

const KEY = 'language'
const TITLE: Pair = ['TyriaBuilds · Fansite no oficial de Guild Wars 2', 'TyriaBuilds · Unofficial Guild Wars 2 fansite']
const DESCRIPTION: Pair = [
  'Editor de builds de Guild Wars 2 en español e inglés. Fansite no oficial, gratis y sin cuenta.',
  'Guild Wars 2 build editor in Spanish and English. Unofficial fansite, free and without an account.',
]

let current: Lang = saved()

function saved(): Lang {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'es'
  } catch {
    return 'es' // The browser blocks storage, or there is none, as in the tests.
  }
}

export const lang = () => current

/** Changes what `t` gives, and the page's own title. Whoever calls it also has to draw the page again. */
export function setLang(next: Lang) {
  current = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // It lasts until the page closes.
  }
  if (typeof document !== 'undefined') describePage()
}

export const t = <T,>(es: T, en: T): T => (current === 'es' ? es : en)
export const say = (pair: Pair) => t(...pair)

export function describePage() {
  document.documentElement.lang = current
  document.title = say(TITLE)
  document.querySelector('meta[name=description]')?.setAttribute('content', say(DESCRIPTION))
}
