// What the rest of the build does to a skill or trait: facts that a trait changes, and damage with
// the current power. No interface code here.

import type { Fact } from '../scripts/data/types.ts'
import type { Profession, Skill, Trait } from './game.ts'
import { addedIn, factsIn, isPartial, type Mode, type ModesFile } from './modes.ts'
import { withListed } from './effects.ts'
import { lang } from './i18n.ts'

/** The profession with every skill and trait as it is in a mode. `partial` marks those with some number still from PvE. */
export function inMode(profession: Profession, mode: Mode, modes: ModesFile): Profession {
  const all = <T extends Skill | Trait>(kind: 'skills' | 'traits', records: Map<number, T>) =>
    new Map([...records].map(([id, record]) => {
      const own = withListed(addedIn(mode, factsIn(mode, kind, record, modes, lang()), profession.traits, modes), mode)
      return [id, isPartial(mode, kind, id, modes) ? { ...own, partial: true } : own]
    }))
  return { ...profession, skills: all('skills', profession.skills), traits: all('traits', profession.traits) }
}

/** `by` is the trait that changed or added it, and `was` what it was before. */
export type LiveFact = Fact & { changed?: true; by?: number; was?: Fact }
type WithFacts = { facts?: Fact[]; traited_facts?: Fact[] }

/** The facts with what the chosen traits replace or add; `changed` marks those. */
export function liveFacts({ facts = [], traited_facts = [] }: WithFacts, traits: Set<number>): LiveFact[] {
  const live: LiveFact[] = [...facts]
  for (const { requires_trait, overrides, ...fact } of traited_facts) {
    if (!traits.has(requires_trait as number)) continue
    const index = overrides as number | undefined
    if (index === undefined || index >= facts.length) live.push({ ...fact, changed: true, by: requires_trait as number })
    // Some only change the text's numbers for another game mode, and read the same.
    else if (JSON.stringify(sorted(fact)) !== JSON.stringify(sorted(plainFact(live[index])))) live[index] = { ...fact, changed: true, by: requires_trait as number, was: facts[index] }
  }
  return live
}

const plainFact = ({ changed: _, by: __, was: ___, ...fact }: LiveFact): Fact => fact
const sorted = (fact: Fact) => Object.entries(fact).sort(([a], [b]) => (a < b ? -1 : 1))

/** The game's tooltips assume a foe with this armour. */
const FOE_ARMOUR = 2597
/** Weapon strength that healing, utility and elite skills use at level 80. */
export const NO_WEAPON = 690.5

export const damage = (fact: Fact, power: number, strength: number) =>
  Math.round((strength * power * Number(fact.dmg_multiplier) * Number(fact.hit_count ?? 1)) / FOE_ARMOUR)
