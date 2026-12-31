// Which expansion each relic, pet and combination of attributes asks for, from the English wiki: the API doesn't say it.
// Pure functions: no network, no disk.

import { EXPANSIONS, type Expansion, type NeedsFile } from '../../src/expansions.ts'
import type { ApiPet, Stat, Upgrade } from './types.ts'
import { templates, type Page } from './wiki.ts'

/** The page with the table of combinations. */
export const STATS_PAGE = 'Attribute combinations'
/** Where the page with the plain name only lists several things that are called the same. */
const OTHER_PAGES: Record<string, string> = { 'Relic of Dwayna': 'Relic of Dwayna (relic)' }
export const pageOf = ({ name }: { name: string }) => OTHER_PAGES[name] ?? name

/** "SotO, jw". An episode of the Living World, such as "lws3", asks for the expansion that is already beside it. */
const read = (text = ''): Expansion[] => {
  const words = text.toLowerCase().split(/[\s,]+/)
  return EXPANSIONS.filter((e) => words.includes(e.toLowerCase()))
}

/** `gear` and `pets` are the ones that the site saves, in English. `missing` lists what the wiki has no page for. */
export function buildNeeds(pages: Page[], gear: { relics: Upgrade[]; stats: Stat[] }, pets: ApiPet[]): { file: NeedsFile; missing: string[] } {
  const byTitle = new Map(pages.map((p) => [p.title, p]))
  const missing: string[] = []
  const own = (records: { id: number; name: string }[], box: string) => Object.fromEntries(records.flatMap((record) => {
    const { id, name } = record
    const found = templates(byTitle.get(pageOf(record))?.text ?? '').find((t) => t.name === box)
    if (!found) missing.push(name)
    const needs = read(found?.params.requires)
    return needs.length ? [[id, needs]] : []
  }))
  const rows = templates(byTitle.get(STATS_PAGE)?.text ?? '').filter((t) => t.name === 'attribute combinations table row')
  const release = new Map(rows.map(({ params }) => [params.prefix, read(params.release)]))
  return {
    file: {
      relics: own(gear.relics, 'relic infobox'),
      pets: own(pets, 'pet infobox'),
      stats: Object.fromEntries(gear.stats.flatMap(({ id, name }) => (release.get(name)?.length ? [[id, release.get(name)!]] : []))),
    },
    missing,
  }
}
