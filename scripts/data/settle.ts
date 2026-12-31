// The API gives a few skills another slot, elite specialization or link in one language than in the other, and which one it is
// changes from one day to the next. The site needs the same skill in both. Pure functions: no network, no disk.

import type { Lang } from './api.ts'
import type { ApiProfession, ApiSkill } from './types.ts'

/** What does change with the language. The facts' texts are inside, so their numbers aren't compared. */
const TEXTS = ['name', 'description', 'facts', 'traited_facts', 'chat_link', 'icon']
/** These say together what kind of skill it is, so they all come from the same one. */
const KIND = ['type', 'slot', 'weapon_type']

type Fields = Record<string, unknown>
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const sorted = (value: unknown) => (Array.isArray(value) ? value.map((v) => JSON.stringify(v)).sort() : value)
const take = (record: Fields, keys: string[]) => keys.map((key) => record[key])

/** One answer out of two. `previous` is the saved one, which wins if one of them still says the same. */
function choose(es: unknown[], en: unknown[], previous?: unknown[]): unknown[] {
  if (previous && [es, en].some((one) => same(one.map(sorted), previous.map(sorted)))) return previous
  return es
}

/** Gives both languages the same skills. `lines` says what was different, to print. */
export function settle(skills: Record<Lang, ApiSkill[]>, previous: ApiSkill[] = []): { skills: Record<Lang, ApiSkill[]>; lines: string[] } {
  const saved = new Map(previous.map((s) => [s.id, s as unknown as Fields]))
  const english = new Map(skills.en.map((s) => [s.id, s]))
  const lines: string[] = []
  const next = new Map<number, Fields>()
  for (const spanish of skills.es) {
    const other = english.get(spanish.id)
    if (!other) continue
    const [es, en, old] = [spanish as unknown as Fields, other as unknown as Fields, saved.get(spanish.id)]
    const keys = [...new Set([...Object.keys(es), ...Object.keys(en)])].filter((key) => !TEXTS.includes(key))
    const changes: Fields = {}
    for (const group of [KIND, ...keys.filter((key) => !KIND.includes(key)).map((key) => [key])]) {
      const [a, b] = [take(es, group), take(en, group)]
      if (same(a, b)) continue
      // Between something and nothing, what lacks it is the mistake.
      const [first] = group
      const chosen = group.length === 1 && (a[0] === undefined || b[0] === undefined) ? [a[0] ?? b[0]] : choose(a, b, old && take(old, group))
      group.forEach((key, i) => { changes[key] = chosen[i] })
      if (!same(a.map(sorted), b.map(sorted))) lines.push(`${spanish.id} ${other.name}, ${group.length > 1 ? 'kind' : first}: ${JSON.stringify(a)} in Spanish, ${JSON.stringify(b)} in English; kept ${JSON.stringify(chosen)}`)
    }
    if (Object.keys(changes).length) next.set(spanish.id, changes)
  }
  const settled = (list: ApiSkill[]) => list.map((s) => (next.has(s.id) ? { ...s, ...next.get(s.id) } : s))
  return { skills: { es: settled(skills.es), en: settled(skills.en) }, lines }
}

/** A profession lists its skills with their kind, so it leaves out the ones that ended up being of another. */
export function settleProfession(profession: ApiProfession, skills: ApiSkill[]): ApiProfession {
  const types = new Map(skills.map((s) => [s.id, s.type]))
  return { ...profession, skills: profession.skills.filter(({ id, type }) => (types.get(id) ?? type) === type) }
}
