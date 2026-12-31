// Which buttons lead to a skill that isn't in sight, such as the other weapon set or a kit. No interface code here.

import type { Source } from './boons.ts'
import { namesOf } from './gain-text.ts'
import type { Build, Profession } from './game.ts'
import { activeTraits } from './gear.ts'
import { ATTUNE_SKILLS } from './mechanics.ts'
import { attune, barsOf, inForm, swapTo, toggleForm, type Bars, type KeyCell } from './now.ts'
import type { Play } from './state.ts'

const isGear = ({ kind }: Source) => kind === 'relic' || kind === 'sigil' || kind === 'food'

/** A button that shows other skills, or a tab. */
export type Way = 'bar' | `${'set' | 'legend' | 'pet'}:${number}` | `${'attune' | 'form'}:${string}` | `list:${string}` | `tab:${'traits' | 'gear'}`

/** What to point at: the names of what does it, and the buttons that lead to the ones that aren't in sight. */
export interface Lit {
  names: Set<string>
  ways: Set<Way>
}

/** Enough for a weaver's two attunements in the other weapon set, and one more. */
const MOST_CLICKS = 4

/** The skill of the key that attunes. Once attuned, a tempest's key shows another one. */
export const attuneName = (profession: Profession, element: string) =>
  profession.skills.get(Number(Object.keys(ATTUNE_SKILLS).find((id) => ATTUNE_SKILLS[Number(id)] === element)))!.name

/** A key that shows a picture of what it opens, and not a skill of its own. */
export const isOnlyDoor = ({ name, list }: KeyCell) => Boolean(name || list)

/** The skills in sight, and the ones that a key only lists. */
export function inSight(profession: Profession, { bar, slots, keys }: Bars) {
  const names = new Set<string>()
  const listed = new Map<string, Way>()
  for (const cell of [...bar, ...slots, ...keys] as KeyCell[]) {
    for (const s of cell.list?.flatMap((row) => row.skills) ?? []) if (s) listed.set(s.name, `list:${cell.name!}`)
    if (isOnlyDoor(cell)) continue
    for (const s of cell.chain?.steps ?? [cell.skill]) if (s) names.add(s.name)
    if (cell.attunes) names.add(attuneName(profession, cell.attunes))
  }
  return { names, listed }
}

/** What each button of the bar would do now. The first way to the same place is the one that shows. */
function clicks(play: Play, { view, bar, slots, keys, form }: Bars): [Way, Play][] {
  const covered = form && !form.slots
  return [
    ...[0, 1].filter((set) => (view.weapons[set].main || view.weapons[set].off) && (set !== play.set || covered))
      .map((set): [Way, Play] => [`set:${set}`, swapTo(play, set, form)]),
    ...[0, 1].filter((legend) => view.legends[legend] && legend !== play.legend)
      .map((legend): [Way, Play] => [`legend:${legend}`, { ...inForm(play, null), legend }]),
    ...[0, 1].filter((pet) => view.pets[pet] !== null && pet !== play.pet).map((pet): [Way, Play] => [`pet:${pet}`, { ...play, pet }]),
    ...keys.flatMap(({ attunes }): [Way, Play][] => (attunes ? [[`attune:${attunes}`, attune(play, attunes)]] : [])),
    ...[...keys, ...slots, ...bar].flatMap(({ opens }): [Way, Play][] => (opens ? [[`form:${opens}`, toggleForm(play, opens)]] : [])),
    ...(form && form.bars > 1 ? [['bar', inForm(play, `${form.id}/${(form.bar + 1) % form.bars}`)] satisfies [Way, Play]] : []),
  ]
}

const place = ({ set, legend, pet, attunements, form }: Play) => [set, legend, pet, attunements, form].join()

/**
 * Where to look for what gives a boon. For what isn't in sight, the buttons of the shortest way there, found by trying them:
 * whatever changes the bar is then right by itself. `tab` is the open one, if it's one of these.
 */
export function litBy(profession: Profession, build: Build, play: Play, tab: string, sources: Source[]): Lit {
  const names = namesOf(sources)
  const ways = new Set<Way>()
  const traits = new Set(activeTraits(profession, build).map((id) => profession.traits.get(id)?.name))
  if (tab !== 'traits' && [...names].some((name) => traits.has(name))) ways.add('tab:traits')
  if (tab !== 'gear' && sources.some(isGear)) ways.add('tab:gear')

  // Gear has its own tab, and a legend is on its plate all the time.
  const others = [...sources.filter(isGear).map((s) => s.name), ...profession.legends.map((l) => profession.skills.get(l.swap)!.name)]
  // A skill can have the name of the trait that brings it, such as Dhuumfire.
  const own = new Set(sources.filter((s) => s.kind === 'skill').map((s) => s.name))
  const left = new Set([...names].filter((name) => own.has(name) || (!traits.has(name) && !others.includes(name))))
  const seen = new Set([place(play)])
  let next: { play: Play; way: Way[] }[] = [{ play, way: [] }]
  for (let i = 0; i <= MOST_CLICKS && next.length && left.size; i++) {
    const after: typeof next = []
    for (const { play, way } of next) {
      const bars = barsOf(profession, build, play)
      const { names: here, listed } = inSight(profession, bars)
      for (const name of [...left]) {
        if (!here.has(name) && !listed.has(name)) continue
        left.delete(name)
        way.forEach((w) => ways.add(w))
        if (!here.has(name)) ways.add(listed.get(name)!)
      }
      if (i === MOST_CLICKS) continue
      for (const [button, then] of clicks(play, bars)) {
        if (seen.has(place(then))) continue
        seen.add(place(then))
        after.push({ play: then, way: [...way, button] })
      }
    }
    next = after
  }
  return { names, ways }
}
