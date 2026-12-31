// What changes between PvE, PvP and WvW. No interface code here.

import type { Fact } from '../scripts/data/types.ts'
import type { Attribute, Conditional, Points, TraitBonus } from './gear.ts'
import { withListed } from './effects.ts'
import { boonId } from './words.ts'

export type Mode = 'pve' | 'pvp' | 'wvw'
const MODES: Mode[] = ['pve', 'pvp', 'wvw']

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
type Three = [pve: number | number[], pvp: number, wvw: number]
/**
 * Which of a trait's numbers is each mode's, by trait and by the skill or trait that it changes. The numbers are the API's,
 * and the English wiki says whose they are: the pages of these traits and skills with their version histories, read on
 * 2026-12-28. `npm run data` won't refresh them, and a test lists the ones that the data no longer has. When the numbers have
 * the same duration, these are their stacks.
 */
export const SORTED: Record<number, Record<number, Three[]>> = {
  // Arcane Resurrection
  265: { 5681: [[7, 1, 1]] },
  // Over Shield: its Ally Ward
  394: { 6053: [[3, 2, 3]], 6054: [[3, 2, 3]] },
  // Eternal Armory
  635: { 46170: [[20, 24, 24]] },
  // Overflowing Thirst
  788: { 10529: [[3, 2, 3]], 10705: [[3, 2, 3]], 10706: [[3, 2, 3]], 69302: [[3, 2, 3]] },
  // Speed of Synergy. Bandage Self also gives what a healing skill does, to allies too, and its own time adds up with it: 7 + 5
  // in PvE, where the most is 10, 4 + 3 in PvP and 4 + 2 in WvW. The API doesn't have the allies' time in the last two.
  2014: { 29772: [[[10, 5], 7, 6]] },
  // Eclipse: what it adds to the skill's own 0.75
  2055: { 1874: [[1.5, 1.25, 1.25]] },
  // Sand Savant
  2112: { 42297: [[10, 30, 30]], 46473: [[10, 30, 30]] },
  // Enhanced Capacity Storage Unit
  2137: {
    40507: [[50, 25, 25]], 40533: [[35, 10, 10]], 41843: [[25, 10, 10]], 42009: [[20, 10, 10], [50, 10, 10]], 42842: [[35, 10, 10]],
    43476: [[30, 20, 20]], 43845: [[6, 4, 4]], 45581: [[30, 20, 20]], 45732: [[35, 10, 10]], 45979: [[30, 20, 20]],
  },
  // Mantle of Sand, on Dhuumfire: the burning, and its recharge
  2147: { 905: [[2, 1, 1], [1, 5, 5]] },
  // Elevated Bond
  2151: { 1900: [[150, 75, 75]] },
  // Mechanical Genius: the same as the traits' own
  2291: { 433: [[33, 10, 10]], 515: [[33, 15, 15]] },
  // Evocation: with the skill's own might, which lasts 10 seconds in PvE and 8 in the others
  2344: { 77282: [[10, 8, 8]] },
}
/** Traits that add their own boons and conditions of the mode, to these skills. The API gives only some of the modes' there. */
const ADDS_ITS_OWN: Record<number, number[]> = {
  // Eclipse. The wiki doesn't say which stacks of Natural Convergence's burning (31503) are whose, so both stay.
  2055: [31796, 31406, 31318, 31894],
  // Spectacular Sphere
  2234: [62813, 62723, 62940, 62837],
  // Resplendent Weaponry, on the radiant weapons
  2330: [76708, 76924, 77197, 77339],
}
/**
 * Traits that give some boons and conditions only in some modes, where the API gives those of every mode together. The
 * wiki's pages of these traits say so (read on 2026-12-31), and the traits' own facts, already by mode, which ones they are.
 */
const ONLY_ITS_OWN = [
  1667, // Martial Cadence, on Marching Orders
  2289, // Shadestep, on Grasping Shadows
  2367, // Life of the Party, on Lively Lute and Crescendo
  2425, // Cloudburst, on Bluster and Hawkeye
]
const [SAND_SAVANT, SPECTACULAR_SPHERE, AIR_SPHERE, DHUUMFIRE] = [2112, 2234, 62940, 905]
/** Its numbers on other skills don't go the same way as its own. */
const NOT_ALIKE = [2055]

const amount = (f: Fact) => JSON.stringify([f.value, f.duration, f.percent, f.apply_count])
const numberOf = (f: Fact) => Number(f.value ?? f.percent ?? f.duration)

const isSame = (a: Fact, b: Fact) => a.status === b.status && amount(a) === amount(b)

/**
 * What a trait adds often comes with one mode's numbers alone. Where the trait's own facts have that boon or condition once in
 * each mode, they say which are this one's.
 */
function withItsChange(mode: Mode, record: WithFacts, traits: Map<number, WithFacts>, file: ModesFile): Fact[] {
  return (record.traited_facts ?? []).map((fact) => {
    const trait = traits.get(fact.requires_trait as number)
    if (!trait || !fact.status || SORTED[trait.id]?.[record.id] || [...NOT_ALIKE, ...ONLY_ITS_OWN].includes(trait.id)) return fact
    const own = (m: Mode) => {
      const all = (factsIn(m, 'traits', trait, file).facts ?? []).filter((f) => f.status === fact.status)
      return all.length && all.every((f) => isSame(f, all[0])) ? all[0] : undefined
    }
    const here = own(mode)
    if (!here || isSame(here, fact) || !MODES.some((m) => { const there = own(m); return there && isSame(there, fact) })) return fact
    return { ...fact, duration: here.duration, apply_count: here.apply_count }
  })
}

/** What the mode doesn't have of what a trait gives to a record, by `SORTED`. Undefined if it says nothing about these facts. */
function unsorted(mode: Mode, id: number, record: number, group: Fact[]): Fact[] | undefined {
  const own = SORTED[id]?.[record]
  if (!own || group.length < 2) return undefined
  const isStacks = new Set(group.map(numberOf)).size === 1
  const number = (f: Fact) => (isStacks ? Number(f.apply_count) : numberOf(f))
  const key = (numbers: number[]) => String([...new Set(numbers)].sort((a, b) => a - b))
  const three = own.find((t) => key(t.flat()) === key(group.map(number)))
  if (!three) return undefined
  const mine = [three[(['pve', 'pvp', 'wvw'] as const).indexOf(mode)]].flat()
  return group.filter((f) => !mine.includes(number(f)))
}

/** The boons and conditions that a trait of `ADDS_ITS_OWN` gives in the mode, in place of what the API says. */
function itsOwn(mode: Mode, trait: WithFacts, record: number, group: Fact[], file: ModesFile): Fact[] {
  const { status } = group[0]
  // In WvW the air sphere gives quickness in place of fury, and the others don't have it (the wiki).
  if (trait.id === SPECTACULAR_SPHERE && mode === 'wvw' && record !== AIR_SPHERE && boonId(String(status)) === 'Quickness') return []
  const own = (withListed(factsIn(mode, 'traits', trait, file), mode).facts ?? []).filter((f) => f.status === status)
  return own.slice(0, 1).map(({ duration, apply_count }) => ({ ...group[0], duration, apply_count }))
}

/**
 * What a trait adds to a skill comes from the API with the numbers of every mode, one after another. `SORTED` says which one
 * counts here, or else the trait's own facts, already sorted by mode. Where neither says it, all of them stay.
 */
export function addedIn<T extends WithFacts>(mode: Mode, given: T, traits: Map<number, WithFacts>, file: ModesFile): T {
  if (!given.traited_facts) return given
  const one = given.id === DHUUMFIRE ? once(given) : given
  const traited_facts = withItsChange(mode, one, traits, file)
  const record = { ...one, traited_facts }
  const out = new Set<Fact>()
  const instead = new Map<Fact, Fact>()
  for (const fact of traited_facts) {
    const trait = traits.get(fact.requires_trait as number)
    if (!trait || !fact.status || !ONLY_ITS_OWN.includes(trait.id)) continue
    if (!factsIn(mode, 'traits', trait, file).facts?.some((f) => isSame(f, fact))) out.add(fact)
  }
  const groups = new Map<string, Fact[]>()
  for (const fact of traited_facts) {
    if (out.has(fact) || (fact.overrides !== undefined && !SORTED[fact.requires_trait as number]?.[record.id])) continue
    const key = JSON.stringify([fact.requires_trait, fact.type, fact.text, fact.status, (fact.prefix as Fact | undefined)?.status, fact.overrides])
    groups.set(key, [...(groups.get(key) ?? []), fact])
  }
  // In WvW a greater shade has no more targets than the others (the wiki).
  if (mode === 'wvw') for (const f of traited_facts) if (f.requires_trait === SAND_SAVANT && f.type === 'Number') out.add(f)
  for (const group of groups.values()) {
    const id = group[0].requires_trait as number
    const trait = traits.get(id)
    if (trait && ADDS_ITS_OWN[id]?.includes(record.id) && group[0].status) {
      const [own] = itsOwn(mode, trait, record.id, group, file)
      if (own) instead.set(group[0], own)
      for (const fact of own ? group.slice(1) : group) out.add(fact)
      continue
    }
    if (group.length === 1) continue
    const others = unsorted(mode, id, record.id, group)
    if (others) {
      for (const fact of others) out.add(fact)
      continue
    }
    let stay = group.filter((f, i) => group.findIndex((other) => amount(other) === amount(f)) === i)
    const each = PER_INITIATIVE[id]?.[mode]
    const patch = file.traits[id]?.[mode]?.facts
    if (each && typeof record.initiative === 'number') {
      const far = (f: Fact) => Math.abs(Number(f.value) - each * (record.initiative as number))
      stay = [stay.reduce((a, b) => (far(b) < far(a) ? b : a))]
    } else if (patch && !NOT_ALIKE.includes(id)) {
      const own = (trait?.facts ?? []).map((f, i) => ({ f, here: patch[i] !== null })).filter(({ f }) => (f.status ? f.status === group[0].status : f.type === group[0].type && f.text === group[0].text))
      const is = (here: boolean) => (f: Fact) => own.some((o) => o.here === here && amount(o.f) === amount(f))
      const known = stay.filter(is(true))
      const rest = stay.filter((f) => !is(false)(f))
      if (known.length) stay = known
      else if (rest.length) stay = rest
    }
    for (const fact of group) if (!stay.includes(fact)) out.add(fact)
  }
  return out.size || instead.size ? { ...record, traited_facts: traited_facts.flatMap((f) => (out.has(f) ? [] : instead.get(f) ?? f)) } : record
}

/** Dhuumfire has its burning twice, one for PvE and one for the others, with the same number: a scourge's change goes to the first. */
function once<T extends WithFacts>(record: T): T {
  const { facts = [], traited_facts = [] } = record
  if (facts.length !== 2 || facts[0].status !== facts[1].status || amount(facts[0]) !== amount(facts[1])) return record
  return { ...record, facts: facts.slice(0, 1), traited_facts: traited_facts.map((f) => (f.overrides === 1 ? { ...f, overrides: 0 } : f)) }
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
  1927: [{ boon: 'Alacrity', critChance: 10 }],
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
