// What the rest of the build does to a skill or trait: facts that a trait changes, damage with the
// current power, and which boons the build gives. No interface code here.

import type { Fact } from '../scripts/data/types.ts'
import type { Build, Profession, Skill, Trait } from './game.ts'
import { activeTraits } from './gear.ts'
import type { Mechanics } from './mechanics.ts'
import { factsIn, isPartial, type Mode, type ModesFile } from './modes.ts'
import { lang } from './i18n.ts'
import { boonId } from './words.ts'

/** The profession with every skill and trait as it is in a mode. `partial` marks those with some number still from PvE. */
export function inMode(profession: Profession, mode: Mode, modes: ModesFile): Profession {
  const all = <T extends Skill | Trait>(kind: 'skills' | 'traits', records: Map<number, T>) =>
    new Map([...records].map(([id, record]) => {
      const own = factsIn(mode, kind, record, modes, lang())
      return [id, isPartial(mode, kind, id, modes) ? { ...own, partial: true } : own]
    }))
  return { ...profession, skills: all('skills', profession.skills), traits: all('traits', profession.traits) }
}

export type LiveFact = Fact & { changed?: true }
type WithFacts = { facts?: Fact[]; traited_facts?: Fact[] }

/** The facts with what the chosen traits replace or add; `changed` marks those. */
export function liveFacts({ facts = [], traited_facts = [] }: WithFacts, traits: Set<number>): LiveFact[] {
  const live: LiveFact[] = [...facts]
  for (const { requires_trait, overrides, ...fact } of traited_facts) {
    if (!traits.has(requires_trait as number)) continue
    const index = overrides as number | undefined
    if (index === undefined || index >= facts.length) live.push({ ...fact, changed: true })
    // Some only change the text's numbers for another game mode, and read the same.
    else if (JSON.stringify(sorted(fact)) !== JSON.stringify(sorted(live[index]))) live[index] = { ...fact, changed: true }
  }
  return live
}

const sorted = (fact: Fact) => Object.entries(fact).sort(([a], [b]) => (a < b ? -1 : 1))

/** The game's tooltips assume a foe with this armour. */
const FOE_ARMOUR = 2597
/** Weapon strength that healing, utility and elite skills use at level 80. */
export const NO_WEAPON = 690.5

export const damage = (fact: Fact, power: number, strength: number) =>
  Math.round((strength * power * Number(fact.dmg_multiplier) * Number(fact.hit_count ?? 1)) / FOE_ARMOUR)

const boonsIn = (facts: Fact[]) => facts.flatMap((f) =>
  (['Buff', 'PrefixedBuff'].includes(f.type!) && Number(f.duration) > 0 ? boonId(f.status) ?? [] : []))

/** Each boon that the build can give, with the names of the skills and traits that do. */
export function boonSources(profession: Profession, build: Build, weaponSkills: (Skill | null)[], { keys, sets }: Mechanics) {
  const traits = activeTraits(profession, build)
  const active = new Set(traits)
  const all: (Skill | Trait | null | undefined)[] = [
    ...weaponSkills,
    ...build.skills.map((id) => (id === null ? null : profession.skills.get(id))),
    ...build.legends.flatMap((id) => {
      const legend = profession.legends.find((l) => l.id === id)
      return legend ? [legend.heal, ...legend.utilities, legend.elite].map((s) => profession.skills.get(s)) : []
    }),
    ...keys.map((k) => k.skill),
    ...sets.flatMap((s) => s.rows.flatMap((r) => r.skills)),
    ...traits.map((id) => profession.traits.get(id)),
  ]
  const sources = new Map<string, string[]>()
  for (const record of all) {
    if (!record) continue
    for (const boon of new Set(boonsIn(liveFacts(record, active)))) {
      const names = sources.get(boon) ?? []
      if (!names.includes(record.name)) sources.set(boon, [...names, record.name])
    }
  }
  return sources
}
