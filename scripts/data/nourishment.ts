// Food and enhancements: the consumables that change a character for a while. Pure functions: no network, no disk.

import type { Lang } from './api.ts'
import type { ApiItem, Upgrade } from './types.ts'
import { templates, type Page } from './wiki.ts'

/** What each dish gives, by its ID, for the ones that the API has without it. */
export type Dishes = Record<number, string[]>

/** The strongest ones. The rest are the same with smaller numbers, for lower levels. */
export const isNourishment = (item: ApiItem): boolean =>
  item.type === 'Consumable' && item.level === 80 && ['Food', 'Utility'].includes(item.details?.type ?? '')

/** What only helps to earn things, and a joke of the chilies: none of it changes a build. */
const LEFT_OUT = /experien|magic find|hallazgo|karma|\bgold\b|\boro\b|WXP|\bPEM\b|gastric|gástricas/i
/** What only works against some enemies, such as "+10% Damage vs. Undead". */
const AGAINST = /damage (?:vs\.?|to branded foes)|daño (?:contra|aumentado a los enemigos marcados)/i
/** Three ascended dishes start with this line. */
const ONLY_WVW = /^(?:Stats only apply in WvW|Las estadísticas solo se aplican en WvW):?$/i

const split = (text: string) => text.split(/\n|<br\s*\/?>/i).map((line) => line.replace(/<[^>]+>/g, '').trim()).filter(Boolean)
const useful = (lines: string[]) => lines.filter((line) => !LEFT_OUT.test(line))

/** Which items to look up in the wiki. */
export const lacksBonuses = (item: ApiItem): boolean => isNourishment(item) && !item.details!.description

/** The wiki's links and templates, as plain text. */
const plain = (text: string) => text.replace(/\{\{[^{}]*\}\}/g, '').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/'''?/g, '')

function readPage({ text }: Page): [number, string[]][] {
  const box = templates(text).find(({ name }) => name === 'item infobox' || name === 'objeto caja')
  const effect = templates(box?.params.variables ?? '').find(({ name }) => name === 'nourishment' || name === 'alimento')
  // The first parameter is how long it lasts.
  const lines = split(plain(effect?.params[2] ?? ''))
  return lines.length ? (box!.params.id?.match(/\d+/g) ?? []).map((id) => [Number(id), lines]) : []
}

/** From the pages of the wiki in each language. `items` are the ones in English that lack them, and `known`, all of them. */
export function readDishes(pages: Record<Lang, Page[]>, known: ApiItem[]): Record<Lang, Dishes> {
  const read = (list: Page[]): Dishes => Object.fromEntries(list.flatMap(readPage))
  const found = { es: read(pages.es), en: read(pages.en) }
  const same = (lines: string[]) => JSON.stringify(useful(lines).map((l) => l.toLowerCase()).sort())
  const single = new Set(known.filter((i) => i.details?.description).map((i) => same(split(i.details!.description!))))
  for (const item of known.filter(lacksBonuses)) {
    // A tray gives what a single portion does, which has its own item.
    const tray = item.rarity !== 'Ascended' && /to set out/.test(item.description ?? '')
    if (tray && found.en[item.id] && single.has(same(found.en[item.id]))) {
      delete found.es[item.id]
      delete found.en[item.id]
    }
  }
  return found
}

/** Each one once: the API repeats many, such as the ones that are found and the ones that are made. */
export function buildNourishment(items: ApiItem[], type: 'Food' | 'Utility', dishes: Dishes): Upgrade[] {
  const seen = new Set<string>()
  return items.filter((i) => isNourishment(i) && i.details!.type === type).sort((a, b) => a.id - b.id).flatMap((item) => {
    const lines = useful(item.details!.description ? split(item.details!.description) : dishes[item.id] ?? [])
    const bonuses = lines.filter((line) => !ONLY_WVW.test(line))
    const key = `${item.name}|${bonuses.join()}`.toLowerCase()
    if (!bonuses.length || seen.has(key)) return []
    seen.add(key)
    const group = item.rarity === 'Ascended' ? 'ascended' : bonuses.some((line) => AGAINST.test(line)) ? 'against' : undefined
    return [{
      id: item.id, name: item.name, icon: item.icon, bonuses,
      ...(group && { group }),
      ...(bonuses.length < lines.length && { onlyWvw: true }),
    }] as Upgrade[]
  })
}
