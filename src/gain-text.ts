// How the sources of a boon or special effect read. No interface code here.

import type { Upgrade } from '../scripts/data/types.ts'
import type { Amount, Source } from './boons.ts'
import type { Harm } from './conditions.ts'
import { STRONGER } from './effects.ts'
import type { Build, Profession } from './game.ts'
import { activeTraits, boonPower, MIGHT, type SituationGain } from './gear.ts'
import { say, t } from './i18n.ts'
import { EVENTS } from './triggers.ts'
import { attunement, boon as boonName, boonId, conditionId, describeFact, either, gainText, listed, parseText, percent, points, seconds } from './words.ts'

/** What has to happen for a source to give it. `most` is how many names each list can have. */
export function whyText({ on = [], skills = [], boons, combo, places = {} }: Source, most = Infinity): string | undefined {
  const some = (names: string[]) => {
    const withPlaces = names.map((name) => (places[name] ? `${name} (${places[name]})` : name))
    const more = names.length - most
    return listed(more > 1 ? [...withPlaces.slice(0, most), t(`${more} más`, `${more} more`)] : withPlaces)
  }
  if (combo) return t(`al combinar ${some(combo.fields)} (campo) con ${some(combo.finishers)} (remate)`, `when combining ${some(combo.fields)} (field) with ${some(combo.finishers)} (finisher)`)
  const ways = [
    ...on.map((event) => say(EVENTS[event])),
    ...(boons ? [t(`cuando tienes ${listed(boons.map(boonName))}`, `when you have ${listed(boons.map(boonName))}`)] : []),
    ...(skills.length ? [t(`con ${some(skills)}`, `with ${some(skills)}`)] : []),
  ]
  return ways.length ? either(ways) : undefined
}

/** "×5 (12 s)", or "12 s" for a single one. */
export const amountText = ({ stacks, seconds: time }: { stacks: number; seconds: number }) =>
  (stacks > 1 ? `×${stacks} (${seconds(time)})` : seconds(time))

/** The traits behind a better amount: "por Legado duradero", "+25 % por Virtud de resolución". */
export function reasonText({ by, was }: Amount): string | undefined {
  if (!by?.length) return undefined
  return listed(by.map(({ name, percent: more }) => (more ? t(`+${percent(more)} por ${name}`, `+${percent(more)} from ${name}`)
    : was ? t(`mejorado por ${name}`, `improved by ${name}`) : t(`lo añade ${name}`, `added by ${name}`))))
}

/** Who gets it, and how often: "A tu grupo. Recarga: 20 s". */
export function restText({ who, chance, cooldown, kind }: Source): string | undefined {
  const parts = [
    ...(who ? [who === 'group' ? t('A tu grupo', 'To your group') : t('Solo a ti', 'Only to you')] : []),
    ...(chance ? [t(`${percent(chance)} de probabilidad`, `${percent(chance)} chance`)] : []),
    ...(cooldown ? [kind === 'skill' ? t(`Recarga: ${seconds(cooldown)}`, `Recharge: ${seconds(cooldown)}`)
      : t(`Como máximo cada ${seconds(cooldown)}`, `At most every ${seconds(cooldown)}`)] : []),
  ]
  return parts.join('. ') || undefined
}

/** Every name that gives the boon, triggers it or makes it better, to point at them on screen. */
export const namesOf = (sources: Source[]) => new Set(sources.flatMap((s) => [
  ...(s.kind === 'combo' ? [] : [s.name]), ...(s.skills ?? []),
  ...(s.combo ? [...s.combo.fields, ...s.combo.finishers] : []), ...s.amounts.flatMap((a) => (a.by ?? []).map((b) => b.name)),
]))

/** What the game says that a boon or condition does: some facts have another text or none, so the most common one. */
export function boonText(profession: Profession, boon: string): string | undefined {
  const times = new Map<string, number>()
  for (const { facts = [] } of [...profession.skills.values(), ...profession.traits.values()]) {
    for (const { status, description } of facts) {
      if (description && (boonId(status) ?? conditionId(status)) === boon) times.set(String(description), (times.get(String(description)) ?? 0) + 1)
    }
  }
  return [...times].sort((a, b) => b[1] - a[1])[0]?.[0]
}

/** What each stack of a condition does: "145 de daño por segundo", and the other ways that some have of hurting. */
export function harmText({ second, still, use, stacks }: Harm): string[] {
  const each = stacks ? t(' por acumulación', ' per stack') : ''
  return [
    still === undefined ? t(`${points(second)} de daño por segundo${each}`, `${points(second)} damage per second${each}`)
      : t(`${points(second)} de daño por segundo${each} si se mueve`, `${points(second)} damage per second${each} while moving`),
    ...(still === undefined ? [] : [t(`${points(still)} si está quieto`, `${points(still)} while standing still`)]),
    ...(use === undefined ? [] : [t(`${points(use)} cada vez que usa una habilidad`, `${points(use)} each time it uses a skill`)]),
  ]
}

/** What a trait or sigil does to that: a percentage, or another formula. */
export const changeText = (condition: string, percentage?: number) => (percentage ? t(`+${percent(percentage)} de daño`, `+${percent(percentage)} damage`)
  : condition === 'Fear' ? t('Hace que cause daño', 'Makes it deal damage')
    : t('El daño va según tu poder, y no según tu daño de condición', 'The damage goes by your power, not by your condition damage'))

/** What a situation gives: "+10 % a todos los atributos", "−25 % de salud". */
export function situationText({ points, critChance, all, health, conditionDuration }: SituationGain): string {
  const signed = (n: number) => `${n < 0 ? '−' : '+'}${percent(Math.abs(n))}`
  return listed([
    ...(all ? [t(`${signed(all)} a todos los atributos`, `${signed(all)} to all attributes`)] : []),
    ...((!all && Object.keys(points).length) || critChance ? [gainText(all ? {} : points, critChance)] : []),
    ...(health ? [t(`${signed(health)} de salud`, `${signed(health)} health`)] : []),
    ...(conditionDuration ? [t(`${signed(conditionDuration)} de duración de condición`, `${signed(conditionDuration)} condition duration`)] : []),
  ])
}

export interface Strength {
  /** What the boon does to the attributes, with the chosen traits counted. */
  total?: { now: string; was?: string }
  /** The traits and the relic that make it do more, and how much. */
  by: { id: number; name: string; icon?: string; text: string }[]
}

/** How much a boon does in this build, and what makes it do more. */
export function strengthOf(profession: Profession, build: Build, boon: string, relic?: Upgrade): Strength {
  const { add, critChance, traits } = boonPower(profession, build, boon)
  const each = boon === MIGHT ? t(' por acumulación', ' per stack') : ''
  // Those that count the same as the boon itself, at any time.
  const same = traits.filter((x) => (boon !== MIGHT || x.perStack) && !x.from && !x.attunement)
  const sum = same.reduce((all, x) => {
    for (const [a, points] of Object.entries(x.add)) all[a] = (all[a] ?? 0) + points!
    return all
  }, { ...add } as Record<string, number>)
  const crit = same.reduce((all, x) => all + x.critChance, critChance)
  const base = gainText(add, critChance)
  const more = new Map<number, string[]>()
  const note = (id: number, text: string) => more.set(id, [...more.get(id) ?? [], text])
  for (const x of traits) {
    note(x.id, `${gainText(x.add, x.critChance)}${x.perStack ? each : ''}${x.from ? t(` con ${x.from} acumulaciones o más`, ` at ${x.from} stacks or more`) : ''}${
      x.attunement ? t(` en sintonía con ${attunement(x.attunement).toLowerCase()}`, ` while attuned to ${attunement(x.attunement).toLowerCase()}`) : ''}`)
  }
  const active = activeTraits(profession, build)
  for (const { trait, percent: which } of STRONGER[boon] ?? []) {
    if (!trait || !active.includes(trait)) continue
    const { description, facts = [] } = profession.traits.get(trait)!
    const fact = which === undefined ? undefined : facts.filter((f) => f.type === 'Percent').at(which)
    note(trait, fact ? describeFact(fact)! : sentencesAbout(description as string, boonName(boon)))
  }
  const by: Strength['by'] = [...more].map(([id, texts]) => {
    const { name, icon } = profession.traits.get(id)!
    return { id, name, icon: icon as string, text: listed(texts) }
  })
  if (relic && STRONGER[boon]?.some((s) => s.relic === relic.id)) {
    by.push({ id: relic.id, name: relic.name, icon: relic.icon, text: sentencesAbout(relic.description, boonName(boon)) })
  }
  const now = gainText(sum, crit)
  return { ...(base && { total: { now: now + each, ...(now !== base && { was: base + each }) } }), by }
}

/** The part of a text that names something. */
function sentencesAbout(text = '', name: string) {
  const sentences = parseText(text).map((p) => p.text).join('').split(/(?<=[.\n])\s*/)
  const about = sentences.filter((s) => s.toLowerCase().includes(name.toLowerCase()))
  return (about.length ? about : sentences).join(' ').trim()
}
