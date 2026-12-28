// What changes between PvE, PvP and WvW. No interface code here.

import type { Fact } from '../scripts/data/types.ts'
import type { Attribute, Conditional, Points, TraitBonus } from './gear.ts'

export type Mode = 'pve' | 'pvp' | 'wvw'

/** New numbers for a fact. `value` goes to the field that has the fact's number; `count` is stacks or hits. */
export interface Change {
  value?: number
  count?: number
}

/** A fact that the API lacks: a copy of another of the same record, or of one of the file's `protos`. */
export type Added = Change & ({ like: number } | { proto: string })

/** How a skill or trait is in a mode, from what the API says. */
export interface Patch {
  /** By the fact's place in `facts`; null when this mode doesn't have it. */
  facts?: Record<string, Change | null>
  /** The same for `traited_facts`. */
  traited?: Record<string, Change>
  add?: Added[]
  /** Energy. */
  cost?: number
  initiative?: number
}

export interface Proto {
  type: string
  /** The field that has its number. */
  field: string
  icon?: string
  target?: string
  es: Record<string, string>
  en: Record<string, string>
}

export interface RelicFact {
  /** The wiki's name for it, in lower case: "damage", "damage increase", "might", "recharge"… */
  label: string
  modes: Mode[]
  /** Duration, percentage, distance… or the damage coefficient of all the hits. */
  value: number
  /** Stacks or hits, when there are several. */
  count?: number
}

type Patches = Record<string, Partial<Record<Mode, Patch>>>

/** public/data/modes.json. PvE is there too, because the API mixes in some facts of the other modes. */
export interface ModesFile {
  skills: Patches
  traits: Patches
  /** What each relic does differently. The API has no numbers for relics, so here are those of the three modes. */
  relics: Record<string, RelicFact[]>
  /** Their PvP and WvW numbers are different, but not all of them are known: some shown are PvE's. */
  partial: { skills: number[]; traits: number[] }
  protos: Record<string, Proto>
}

// Skills and traits

type WithFacts = { id: number; facts?: Fact[]; traited_facts?: Fact[]; [field: string]: unknown }

const FIELDS = ['dmg_multiplier', 'duration', 'percent', 'distance', 'value']

function changed(fact: Fact, { value, count }: Change): Fact {
  const field = FIELDS.find((f) => typeof fact[f] === 'number') ?? 'value'
  return {
    ...fact,
    ...(value !== undefined && { [field]: value }),
    ...(count !== undefined && { [field === 'dmg_multiplier' ? 'hit_count' : 'apply_count']: count }),
  }
}

/**
 * The skill or trait as it is in a mode: its facts, what traits change in them, and its cost.
 * Everything that reads facts, such as `liveFacts`, works on what this gives.
 */
export function factsIn<T extends WithFacts>(mode: Mode, kind: 'skills' | 'traits', record: T, file: ModesFile, lang: 'es' | 'en' = 'es'): T {
  const patch = file[kind][record.id]?.[mode]
  if (!patch) return record
  const { facts = [], traited_facts } = record
  const next: Fact[] = []
  /** Where each fact went, because the traits' changes go by place. */
  const places = facts.map((fact, i) => {
    const change = patch.facts?.[i]
    if (change === null) return null
    return next.push(change ? changed(fact, change) : fact) - 1
  })
  for (const { value, count, ...from } of patch.add ?? []) {
    let base: Fact
    if ('like' in from) base = facts[from.like]
    else {
      const { es, en, field, ...proto } = file.protos[from.proto]
      base = { ...(lang === 'es' ? es : en), ...proto, [field]: 0, ...(proto.type === 'Buff' && { apply_count: 1 }) }
    }
    next.push(changed(base, { value, count }))
  }
  return {
    ...record,
    facts: next,
    ...(traited_facts && {
      traited_facts: traited_facts.flatMap((fact, i) => {
        const own = patch.traited?.[i]
        const live = own ? changed(fact, own) : fact
        if (typeof fact.overrides !== 'number') return [live]
        const place = fact.overrides < facts.length ? places[fact.overrides] : undefined
        if (place === null) return []
        const { overrides: _, ...added } = live
        return [place === undefined ? added : { ...live, overrides: place }]
      }),
    }),
    ...(patch.cost !== undefined && { cost: patch.cost }),
    ...(patch.initiative !== undefined && { initiative: patch.initiative }),
  }
}

/** What a trait gives for each point of initiative: the skill's own cost says which number is this mode's. */
const PER_INITIATIVE: Record<number, Record<Mode, number>> = {
  1238: { pve: 151.2, pvp: 151.2, wvw: 151.2 },
  1884: { pve: 2, pvp: 1, wvw: 2 },
}
/** Its numbers on other skills don't go the same way as its own. */
const NOT_ALIKE = [2055]

/**
 * What a trait adds to a skill comes from the API with the numbers of every mode, one after another. The trait's own facts,
 * already sorted by mode, say which one counts here. Where they don't, all of them stay.
 */
export function addedIn<T extends WithFacts>(mode: Mode, record: T, traits: Map<number, WithFacts>, file: ModesFile): T {
  const { traited_facts } = record
  if (!traited_facts) return record
  const groups = new Map<string, Fact[]>()
  for (const fact of traited_facts) {
    if (fact.overrides !== undefined) continue
    const key = JSON.stringify([fact.requires_trait, fact.type, fact.text, fact.status, (fact.prefix as Fact | undefined)?.status])
    groups.set(key, [...(groups.get(key) ?? []), fact])
  }
  const out = new Set<Fact>()
  for (const group of groups.values()) {
    if (group.length === 1) continue
    const id = group[0].requires_trait as number
    const amount = (f: Fact) => JSON.stringify([f.value, f.duration, f.percent, f.apply_count])
    let stay = group.filter((f, i) => group.findIndex((other) => amount(other) === amount(f)) === i)
    const each = PER_INITIATIVE[id]?.[mode]
    const patch = file.traits[id]?.[mode]?.facts
    if (each && typeof record.initiative === 'number') {
      const far = (f: Fact) => Math.abs(Number(f.value) - each * (record.initiative as number))
      stay = [stay.reduce((a, b) => (far(b) < far(a) ? b : a))]
    } else if (patch && !NOT_ALIKE.includes(id)) {
      const own = (traits.get(id)?.facts ?? []).map((f, i) => ({ f, here: patch[i] !== null })).filter(({ f }) => (f.status ? f.status === group[0].status : f.type === group[0].type && f.text === group[0].text))
      const is = (here: boolean) => (f: Fact) => own.some((o) => o.here === here && amount(o.f) === amount(f))
      const known = stay.filter(is(true))
      const rest = stay.filter((f) => !is(false)(f))
      if (known.length) stay = known
      else if (rest.length) stay = rest
    }
    for (const fact of group) if (!stay.includes(fact)) out.add(fact)
  }
  return out.size ? { ...record, traited_facts: traited_facts.filter((f) => !out.has(f)) } : record
}

/** Some of its numbers in this mode aren't known, and what shows is PvE's. */
export const isPartial = (mode: Mode, kind: 'skills' | 'traits', id: number, { partial }: ModesFile) =>
  mode !== 'pve' && partial[kind].includes(id)

// PvP gear

type Text<T = string> = { es: T; en: T }

/** What an upgrade gives at all times. Durations go by the IDs of `lastingId` in `src/words.ts`. */
export interface Gives {
  attributes?: Points
  duration?: Record<string, number>
  critChance?: number
}

export interface PvpUpgrade {
  id: number
  name: Text
  icon?: string
  /** The PvE rune or sigil with the same name. */
  pve: number | null
  /** A rune's six lines; PvP always gives them all. */
  bonuses?: Text<string[]>
  /** A sigil's effect. */
  description?: Text
  gives?: Gives
}

/**
 * public/data/pvp.json. In PvP the character's own gear gives no attributes: they come from one amulet, one
 * rune, two sigils per weapon set and a relic (https://wiki.guildwars2.com/wiki/PvP_Build).
 */
export interface PvpFile {
  amulets: { id: number; name: Text; icon: string; attributes: Partial<Record<string, number>> }[]
  runes: PvpUpgrade[]
  sigils: PvpUpgrade[]
  /** PvP has the same relics as PvE, except these. */
  missingRelics: number[]
}

/** In PvP every piece counts as exotic: its armour, and the weapons' strength and defence. There is no food, infusions or race skills. */
export const PVP_RARITY = 'Exotic'

// Attributes. Written by hand from the English wiki (read on 2026-12-28), like the PvE ones of `gear.ts`: an entry
// here takes the place of the whole entry with the same ID there. What isn't here is the same in every mode.

type Competitive = 'pvp' | 'wvw'
const both = <T,>(shared: Record<number, T>, pvp: Record<number, T>, wvw: Record<number, T>): Record<Competitive, Record<number, T>> =>
  ({ pvp: { ...shared, ...pvp }, wvw: { ...shared, ...wvw } })

/** In place of `TRAITS`. */
export const TRAITS_IN = both<TraitBonus>({
  413: { add: { BoonDuration: 75 } },
  557: { add: { BoonDuration: 60 } },
  620: { convert: [['Vitality', 'ConditionDamage', 13]] },
  1059: { add: { BoonDuration: 120 } },
  1164: { add: { ConditionDamage: 120 } },
  1272: { convert: [['Precision', 'CritDamage', 15]] },
  1281: { critChance: 5 },
  1455: { convert: [['Precision', 'ConditionDuration', 4]] },
  1471: { add: { BoonDuration: 60 } },
  1704: { add: { Power: 100 } },
  1770: { convert: [['Toughness', 'Power', 4]] },
  1788: { add: { BoonDuration: 60 } },
  1821: { add: { Healing: 120 }, convert: [['Healing', 'BoonDuration', 4]] },
  1938: { add: { BoonDuration: 120 } },
  2004: { add: { BoonDuration: 120 } },
  2006: { add: { ConditionDuration: 60 } },
  2052: { convert: [['Power', 'BoonDuration', 10]] },
  2074: { convert: [['ConditionDamage', 'ConditionDuration', 4]] },
  2160: { add: { BoonDuration: 60 } },
  2209: { convert: [['Vitality', 'ConditionDuration', 13]] },
  2371: { add: { BoonDuration: 60 } },
  2418: { add: { BoonDuration: 60 } },
}, {
  893: { critChance: 10 },
  1801: { add: { ConditionDamage: 240 } },
  2011: { convert: [['Precision', 'CritDamage', 10], ['Power', 'ConditionDamage', 10]] },
  2142: { critChance: 15 },
}, {
  2011: { convert: [['Precision', 'CritDamage', 5], ['Power', 'ConditionDamage', 10]] },
})

/** In place of `CONDITIONAL`. */
export const CONDITIONAL_IN = both<Conditional[]>({
  334: [{ boon: 'Might', from: 8, add: { Power: 150 } }, { boon: 'Might', from: 8, attunement: 'Fire', add: { Power: 150 } }],
  1719: [{ boon: 'Fury', critChance: 20 }],
  1888: [{ boon: 'Fury', critChance: 10, add: { CritDamage: 250 } }],
  1904: [{ boon: 'Fury', add: { CritDamage: 300 } }],
  2081: [
    { attunement: 'Fire', add: { Power: 120 } }, { attunement: 'Water', add: { Healing: 120 } },
    { attunement: 'Air', add: { CritDamage: 120 } }, { attunement: 'Earth', add: { ConditionDamage: 120 } },
  ],
  2193: [{ boon: 'Fury', critChance: 10 }],
}, {
  536: [{ boon: 'Fury', critChance: 10 }],
  1683: [{ boon: 'Resolution', critChance: 40 }],
  1849: [{ boon: 'Might', perStack: true, add: { Power: 15 } }],
  1865: [{ boon: 'Regeneration', add: { BoonDuration: 150, ConditionDuration: 150 } }],
}, {
  536: [{ boon: 'Fury', critChance: 5 }],
  1849: [{ boon: 'Might', perStack: true, add: { Power: 10 } }],
  1865: [{ boon: 'Regeneration', add: { BoonDuration: 250, ConditionDuration: 250 } }],
})

/** In place of `BOON_POINTS`: Fury gives 20 % instead of 25 %. Might is the same everywhere. */
export const BOON_POINTS_IN: Record<string, { add?: Points; critChance?: number }> = { Fury: { critChance: 20 } }

/** In place of `LEGENDS`, for the conduit's "Vínculos fortalecidos" (2331). */
export const LEGENDS_IN: Record<string, Points> = {
  Legend3: { Toughness: 75, Vitality: 75 },
  Legend6: { Healing: 75, BoonDuration: 75 },
  Legend8: {
    Power: 50, Precision: 50, Toughness: 50, Vitality: 50, CritDamage: 50, ConditionDamage: 50, ConditionDuration: 50, BoonDuration: 50, Healing: 50,
  },
}

/** Every signet's passive is the same in the three modes, so `SIGNETS` needs nothing here. */

/** In WvW the combination with every attribute gives no concentration or expertise. */
export function statIn<T extends { attributes: { attribute: string }[] }>(mode: Mode, stat: T): T {
  if (mode !== 'wvw' || stat.attributes.length < 9) return stat
  const lost: Attribute[] = ['BoonDuration', 'ConditionDuration']
  return { ...stat, attributes: stat.attributes.filter((a) => !lost.includes(a.attribute as Attribute)) }
}
