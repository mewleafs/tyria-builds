// Gear of a build and the attributes that come out of it, at level 80. No interface code here.

import type { GearFile, Slot, Stat, Upgrade } from '../scripts/data/types.ts'
import { isTwoHanded, type Build, type Profession, type SigilPair } from './game.ts'

export type Attribute =
  | 'Power' | 'Precision' | 'Toughness' | 'Vitality'
  | 'CritDamage' | 'ConditionDamage' | 'ConditionDuration' | 'BoonDuration' | 'Healing'
type Points = Partial<Record<Attribute, number>>

/** Every number assumes ascended gear, which has the same points as legendary gear. */
const RARITY = 'Ascended'
const RUNES = 6

/** A piece of gear: its place in the build, the kind of item that goes there and its name on the Spanish wiki. */
export interface Piece {
  place: string
  slot: string
  name: string
}

export const ARMOUR: Piece[] = [
  { place: 'Helm', slot: 'Helm', name: 'Casco' },
  { place: 'Shoulders', slot: 'Shoulders', name: 'Hombros' },
  { place: 'Coat', slot: 'Coat', name: 'Pecho' },
  { place: 'Gloves', slot: 'Gloves', name: 'Guantes' },
  { place: 'Leggings', slot: 'Leggings', name: 'Calzas' },
  { place: 'Boots', slot: 'Boots', name: 'Botas' },
]

export const TRINKETS: Piece[] = [
  { place: 'Back', slot: 'Back', name: 'Espaldar' },
  { place: 'Accessory1', slot: 'Accessory', name: 'Accesorio 1' },
  { place: 'Accessory2', slot: 'Accessory', name: 'Accesorio 2' },
  { place: 'Amulet', slot: 'Amulet', name: 'Amuleto' },
  { place: 'Ring1', slot: 'Ring', name: 'Anillo 1' },
  { place: 'Ring2', slot: 'Ring', name: 'Anillo 2' },
]

const PIECES = [...ARMOUR, ...TRINKETS]
const weaponPlace = (set: number, hand: 'main' | 'off') => `${hand}${set + 1}`
const WEAPON_PLACES = [0, 1].flatMap((set) => [weaponPlace(set, 'main'), weaponPlace(set, 'off')])

const WEIGHTS: Record<string, string> = {
  Guardian: 'Heavy', Warrior: 'Heavy', Revenant: 'Heavy',
  Engineer: 'Medium', Ranger: 'Medium', Thief: 'Medium',
  Elementalist: 'Light', Mesmer: 'Light', Necromancer: 'Light',
}

/** Health at level 80 without the part that comes from vitality. */
const HEALTH: Record<string, number> = {
  Warrior: 9212, Necromancer: 9212,
  Engineer: 5922, Ranger: 5922, Mesmer: 5922, Revenant: 5922,
  Guardian: 1645, Thief: 1645, Elementalist: 1645,
}

// Choosing gear

const withGear = (build: Build, gear: Partial<Build['gear']>): Build => ({ ...build, gear: { ...build.gear, ...gear } })

export function setStat(build: Build, place: string, stat: number | null): Build {
  const { [place]: _, ...stats } = build.gear.stats
  return withGear(build, { stats: stat === null ? stats : { ...stats, [place]: stat } })
}

/** Weapons too, even before they are chosen. */
export function setAllStats(build: Build, stat: number): Build {
  const places = [...PIECES.map((p) => p.place), ...WEAPON_PLACES]
  return withGear(build, { stats: Object.fromEntries(places.map((place) => [place, stat])) })
}

/** The combinations that a kind of gear can have. A few old ones only exist on trinkets. */
export const statOptions = (gear: GearFile, slot: string) => {
  const { kind } = findSlot(gear, slot)
  return gear.stats.filter((s) => s.slots.includes(kind))
}

export const freeRunes = (build: Build) => RUNES - build.gear.runes.reduce((sum, r) => sum + r.count, 0)

/** The new rune takes every free place, because most builds use six of the same. */
export function addRune(build: Build, id: number): Build {
  const count = freeRunes(build)
  if (!count || build.gear.runes.some((r) => r.id === id)) return build
  return withGear(build, { runes: [...build.gear.runes, { id, count }] })
}

export const replaceRune = (build: Build, from: number, id: number): Build =>
  withGear(build, { runes: build.gear.runes.map((r) => (r.id === from ? { ...r, id } : r)) })

export const removeRune = (build: Build, id: number): Build =>
  withGear(build, { runes: build.gear.runes.filter((r) => r.id !== id) })

/** `count` can't take the places of the other runes. */
export function setRuneCount(build: Build, id: number, count: number): Build {
  const others = build.gear.runes.reduce((sum, r) => sum + (r.id === id ? 0 : r.count), 0)
  const fits = Math.max(1, Math.min(count, RUNES - others))
  return withGear(build, { runes: build.gear.runes.map((r) => (r.id === id ? { id, count: fits } : r)) })
}

export function setSigil(build: Build, set: number, index: number, id: number | null): Build {
  const sigils = build.gear.sigils.map((pair, s) =>
    (s === set ? pair.map((old, i) => (i === index ? id : old)) : pair) as SigilPair)
  return withGear(build, { sigils: sigils as [SigilPair, SigilPair] })
}

export const setRelic = (build: Build, relic: number | null): Build => withGear(build, { relic })

/** The weapons of a set, each with the places of its sigils. */
export function weaponPieces(profession: Profession, build: Build, set: number) {
  const { main, off } = build.weapons[set]
  return [
    ...(main ? [{ place: weaponPlace(set, 'main'), slot: main, sigils: isTwoHanded(profession, main) ? [0, 1] : [0] }] : []),
    ...(off ? [{ place: weaponPlace(set, 'off'), slot: off, sigils: [1] }] : []),
  ]
}

const findSlot = (gear: GearFile, id: string): Slot => gear.slots.find((s) => s.id === id)!

/** What a combination gives on a piece, as the game shows it on the item. */
export function pointsOf(stat: Stat, slot: Slot): Points {
  const trinket = slot.kind === 'Trinket' || slot.kind === 'Back'
  return Object.fromEntries(stat.attributes.map(({ attribute, multiplier, trinketValue }) =>
    [attribute, Math.round(multiplier * slot.adjustment[RARITY] + (trinket ? trinketValue : 0))]))
}

// Bonuses of runes and sigils. The API only gives them as Spanish text.

const ALL_ATTRIBUTES: Attribute[] = [
  'Power', 'Precision', 'Toughness', 'Vitality', 'CritDamage', 'ConditionDamage', 'ConditionDuration', 'BoonDuration', 'Healing',
]

const ATTRIBUTE_WORDS: Record<string, Attribute[]> = {
  potencia: ['Power'], precisión: ['Precision'], dureza: ['Toughness'], vitalidad: ['Vitality'],
  ferocidad: ['CritDamage'], 'daño de condición': ['ConditionDamage'],
  curación: ['Healing'], 'poder de curación': ['Healing'],
}

export const CONDITIONS = [
  'hemorragia', 'quemadura', 'veneno', 'tormento', 'confusión', 'congelación', 'incapacitación', 'debilidad',
  'vulnerabilidad', 'miedo',
]
export const BOONS = ['poder', 'furia', 'celeridad', 'rapidez', 'protección', 'regeneración']
/** Not conditions, so condition duration doesn't make them longer. */
const CONTROL = ['atontamiento', 'aturdimiento']

export interface Bonus {
  attributes?: Points
  /** Percentage by what lasts longer: "condición", "bendición", or a single one such as "quemadura". */
  duration?: Record<string, number>
  critChance?: number
  /** Real, but not an attribute: movement speed and shorter incoming conditions. */
  other?: true
}

/** Undefined when the wording is new, so that a test can report it. */
export function parseRuneBonus(text: string): Bonus | undefined {
  const all = /^\+(\d+) a todas las estadísticas$/.exec(text)
  if (all) return { attributes: Object.fromEntries(ALL_ATTRIBUTES.map((a) => [a, Number(all[1])])) }
  const flat = /^\+(\d+) de ([^%]+)$/.exec(text)
  if (flat && ATTRIBUTE_WORDS[flat[2]]) {
    return { attributes: Object.fromEntries(ATTRIBUTE_WORDS[flat[2]].map((a) => [a, Number(flat[1])])) }
  }
  if (/^\+\d+\s*% de velocidad de movimiento$/.test(text) || /^-\d+\s*% de duración de .+ recibidas?$/.test(text)) {
    return { other: true }
  }
  return parseDuration(text)
}

const LASTING = ['condición', 'bendición', ...CONDITIONS, ...BOONS, ...CONTROL]

function parseDuration(text: string): Bonus | undefined {
  const found = /^\+\s*(\d+)\s*% de duración de (.+?)\.?$/.exec(text)
  return found && LASTING.includes(found[2]) ? { duration: { [found[2]]: Number(found[1]) } } : undefined
}

/** The fixed bonus of a sigil. Most of them only act in combat, and give undefined. */
export function parseSigil(text: string): Bonus | undefined {
  const crit = /^\+(\d+)\s*% de probabilidad de daño crítico$/.exec(text)
  if (crit) return { critChance: Number(crit[1]) }
  const longer = /^Aumentas? la duración del? (\S+?)(?: infligido un|:) (\d+)\s*%\.?$/.exec(text)
  if (longer && LASTING.includes(longer[1])) return { duration: { [longer[1]]: Number(longer[2]) } }
  return parseDuration(text)
}

// Bonuses of traits. The API doesn't say which value is for PvE nor what each bonus depends on, so
// they are written here; a test compares them with the saved data.

interface TraitBonus {
  add?: Points
  /** "Gain X based on Y": [from, to, percent]. */
  convert?: [Attribute, Attribute, number][]
  critChance?: number
  /** Percentage of maximum health. */
  health?: number
  /** Only while one of these weapons is in the active set. */
  wielding?: { weapons: string[]; add: Points }
  /** The API doesn't have these numbers: they come from the English wiki. */
  unlisted?: true
}

const ONE_HANDED = ['Axe', 'Dagger', 'Mace', 'Pistol', 'Scepter', 'Sword']

export const TRAITS: Record<number, TraitBonus> = {
  // Elementalist
  221: { critChance: 5 },
  223: { add: { CritDamage: 150 } },
  232: { convert: [['Precision', 'CritDamage', 7]] },
  275: { convert: [['Toughness', 'ConditionDamage', 10]] },
  325: { add: { ConditionDamage: 180 } },
  1938: { add: { BoonDuration: 240 } },
  2004: { add: { BoonDuration: 180 } },
  2028: { add: { Vitality: 300 } },
  2077: { add: { Vitality: 180 } },
  // Engineer
  413: { add: { BoonDuration: 240 } },
  1878: { add: { ConditionDamage: 120 } },
  1944: { convert: [['Power', 'Vitality', 10]] },
  2006: { add: { ConditionDuration: 150 } },
  2052: { convert: [['Power', 'BoonDuration', 13]] },
  2389: { add: { Vitality: 240 } },
  // Guardian
  557: { add: { BoonDuration: 120 } },
  566: { add: { Precision: 80 }, wielding: { weapons: ONE_HANDED, add: { Power: 80 } } },
  568: { add: { CritDamage: 150 } },
  580: { wielding: { weapons: ['Shield'], add: { Toughness: 240 } } },
  620: { convert: [['Vitality', 'ConditionDamage', 7]] },
  653: { add: { Power: 120 }, wielding: { weapons: ['Greatsword'], add: { Power: 120 } } },
  1556: { convert: [['Power', 'ConditionDamage', 10]] },
  1682: { add: { Vitality: 300 }, unlisted: true },
  1896: { add: { Vitality: 180 } },
  2187: { add: { Vitality: 180 } },
  2190: { add: { Power: 120 } },
  2191: { add: { ConditionDamage: 120 } },
  2394: { add: { Vitality: 180 } },
  // Mesmer
  2193: { convert: [['Vitality', 'CritDamage', 10]] },
  // Necromancer
  801: { add: { ConditionDamage: 200 } },
  803: { add: { Precision: 180 } },
  810: { convert: [['Precision', 'ConditionDamage', 13]] },
  829: { convert: [['Power', 'Vitality', 10]] },
  861: { add: { Vitality: 180 } },
  893: { critChance: 15 },
  2074: { convert: [['ConditionDamage', 'ConditionDuration', 7]] },
  2186: { add: { Vitality: 240 } },
  2192: { convert: [['Vitality', 'CritDamage', 13]] },
  2209: { convert: [['Vitality', 'ConditionDuration', 10]] },
  2220: { convert: [['Vitality', 'BoonDuration', 13]] },
  2371: { add: { BoonDuration: 180 } },
  // Ranger
  970: { add: { CritDamage: 120 }, wielding: { weapons: ['Axe'], add: { CritDamage: 120 } } },
  978: { convert: [['Power', 'Healing', 7]] },
  1059: { add: { BoonDuration: 240 } },
  1099: { add: { ConditionDuration: 150 } },
  1101: { add: { ConditionDamage: 120 }, wielding: { weapons: ['Torch', 'Dagger', 'Mace'], add: { ConditionDamage: 120 } } },
  1700: { add: { Power: 120 }, wielding: { weapons: ['Sword'], add: { Power: 120 } } },
  2286: { add: { Vitality: 240 } },
  // Revenant
  1737: { health: 10 },
  1746: { convert: [['Power', 'BoonDuration', 13]] },
  1770: { convert: [['Toughness', 'Power', 13]] },
  1788: { add: { BoonDuration: 240 } },
  1801: { add: { ConditionDamage: 120 } },
  1821: { add: { Healing: 120 }, convert: [['Healing', 'BoonDuration', 7]] },
  2142: { critChance: 10 },
  // Thief
  1164: { add: { ConditionDamage: 180 } },
  1192: { add: { Power: 120 }, wielding: { weapons: ['Sword'], add: { Power: 120 } } },
  1232: { add: { ConditionDuration: 150 } },
  1245: { add: { Power: 80 }, wielding: { weapons: ['Dagger'], add: { Power: 80 } } },
  1272: { convert: [['Precision', 'CritDamage', 10]] },
  1281: { critChance: 10 },
  1704: { add: { Power: 80 } },
  1884: { add: { Power: 120 }, wielding: { weapons: ['Staff'], add: { Power: 120 } } },
  1933: { convert: [['Power', 'Vitality', 7]] },
  2118: { add: { Precision: 120 } },
  2160: { add: { BoonDuration: 180 } },
  2264: { convert: [['Vitality', 'ConditionDuration', 13]] },
  2284: {
    add: { ConditionDamage: 90 }, wielding: { weapons: ['Scepter'], add: { ConditionDamage: 90 } },
    convert: [['ConditionDamage', 'Healing', 7]],
  },
  // Warrior
  1333: { add: { ConditionDuration: 120 }, wielding: { weapons: ['Sword'], add: { ConditionDamage: 120 } } },
  1338: { add: { Power: 120 }, wielding: { weapons: ['Greatsword'], add: { Power: 120 } } },
  1369: { add: { CritDamage: 120 }, wielding: { weapons: ['Axe'], add: { CritDamage: 120 } } },
  1449: { convert: [['Power', 'Vitality', 10], ['Power', 'CritDamage', 10]] },
  1453: { critChance: 5 },
  1455: { convert: [['Precision', 'ConditionDuration', 7]] },
  1470: { convert: [['Power', 'Healing', 13]] },
  1471: { add: { BoonDuration: 120 } },
  2011: { convert: [['Precision', 'CritDamage', 12], ['Power', 'ConditionDamage', 12]] },
  2418: { add: { BoonDuration: 180 } },
}

/** Conduit's "Vínculos fortalecidos" gives attributes for each equipped legend. Wiki numbers too. */
const LEGEND_TRAIT = 2331
const LEGENDS: Record<string, Points> = {
  Legend2: { Power: 75, CritDamage: 75 },
  Legend3: { Toughness: 150, Vitality: 150 },
  Legend4: { ConditionDamage: 75, ConditionDuration: 75 },
  Legend6: { Healing: 150, BoonDuration: 150 },
  Legend8: Object.fromEntries(ALL_ATTRIBUTES.map((a) => [a, 75])),
}

/**
 * Traits that change an attribute only at times: with a boon, an attunement, some health, a shroud,
 * a kind of foe… The panel names them, so that nobody thinks that they are counted. Some also have
 * a fixed part in `TRAITS`.
 */
export const SITUATIONAL = new Set([
  214, 223, 263, 320, 334, 1503, 1511, 2081, 2177, 2249, 2250, 2252, // Elementalist
  519, 536, 1541, 1849, 1892, 1914, 1923, 2334, // Engineer
  568, 1683, // Guardian
  667, 708, 723, 1865, 1927, 2193, 2207, 2353, // Mesmer
  810, 855, 915, 1931, 2021, 2031, 2121, 2183, // Necromancer
  1011, 1068, 1888, 2056, 2127, // Ranger
  1719, 1765, 2142, 2331, // Revenant
  1215, 1268, 1281, 1704, 1833, 1904, 2093, // Thief
  1315, 1336, 1342, 1343, 1344, 1346, 1453, 2011, 2046, 2049, 2236, // Warrior
])

/** The fixed traits of each specialization and the ones that were picked. */
export function activeTraits(profession: Profession, build: Build): number[] {
  return build.specs.flatMap((line) =>
    line ? [...profession.specializations.get(line.id)!.minor_traits, ...line.traits.filter((t) => t !== null)] : [])
}

// The sum

export interface Totals {
  attributes: Record<Attribute, number>
  health: number
  armor: number
  /** Percentages. */
  critChance: number
  critDamage: number
  conditionDuration: number
  boonDuration: number
  /** Conditions, boons and control effects that last longer than the general duration says. */
  durations: { name: string; value: number }[]
  /** Active traits whose bonus depends on the situation, and isn't here. */
  situational: number[]
}

export function totals(profession: Profession, build: Build, gear: GearFile, set: number): Totals {
  const sum = Object.fromEntries(ALL_ATTRIBUTES.map((a) => [a, 0])) as Record<Attribute, number>
  for (const a of ['Power', 'Precision', 'Toughness', 'Vitality'] as const) sum[a] = 1000
  const add = (points: Points = {}) => {
    for (const [attribute, value] of Object.entries(points)) sum[attribute as Attribute] += value
  }
  const longer: Record<string, number> = {}
  let critChance = 0
  const apply = (bonus: Bonus | undefined) => {
    add(bonus?.attributes)
    critChance += bonus?.critChance ?? 0
    for (const [name, value] of Object.entries(bonus?.duration ?? {})) longer[name] = (longer[name] ?? 0) + value
  }
  const find = (list: Upgrade[], id: number | null) => list.find((u) => u.id === id)

  const weapons = weaponPieces(profession, build, set)
  let defense = 0
  for (const { place, slot: id } of [...PIECES, ...weapons]) {
    const slot = findSlot(gear, id)
    const stat = gear.stats.find((s) => s.id === build.gear.stats[place])
    if (stat) add(pointsOf(stat, slot))
    // An armour piece without a combination isn't worn yet; a shield is, once it's the weapon.
    if (slot.kind === 'Armor' && stat) defense += slot.defense![`${RARITY}/${WEIGHTS[profession.id]}`]
    if (slot.kind === 'Weapon') defense += slot.defense?.[RARITY] ?? 0
  }

  for (const { id, count } of build.gear.runes) {
    for (const text of find(gear.runes, id)?.bonuses?.slice(0, count) ?? []) apply(parseRuneBonus(text))
  }
  // Two sigils of the same kind don't add up.
  const sigils = new Set(weapons.flatMap((w) => w.sigils.map((i) => build.gear.sigils[set][i])))
  for (const id of sigils) apply(parseSigil(find(gear.sigils, id)?.description ?? ''))

  const active = activeTraits(profession, build)
  const traits = active.flatMap((id) => TRAITS[id] ?? [])
  for (const trait of traits) {
    add(trait.add)
    critChance += trait.critChance ?? 0
    if (trait.wielding && weapons.some((w) => trait.wielding!.weapons.includes(w.slot))) add(trait.wielding.add)
  }
  if (active.includes(LEGEND_TRAIT)) for (const legend of build.legends) add(LEGENDS[legend ?? ''])

  // Conversions read the sum before any other conversion.
  const before = { ...sum }
  for (const [from, to, percent] of traits.flatMap((t) => t.convert ?? [])) {
    sum[to] += Math.round(before[from] * percent / 100)
  }

  const health = HEALTH[profession.id] + sum.Vitality * 10
  const conditionDuration = sum.ConditionDuration / 15 + (longer['condición'] ?? 0)
  const boonDuration = sum.BoonDuration / 15 + (longer['bendición'] ?? 0)
  const general = (name: string) => (CONDITIONS.includes(name) ? conditionDuration : BOONS.includes(name) ? boonDuration : 0)
  return {
    attributes: sum,
    health: Math.round(health * (1 + traits.reduce((all, t) => all + (t.health ?? 0), 0) / 100)),
    armor: sum.Toughness + defense,
    critChance: 5 + (sum.Precision - 1000) / 21 + critChance,
    critDamage: 150 + sum.CritDamage / 15,
    // The game stops at 100 %.
    conditionDuration: Math.min(100, conditionDuration),
    boonDuration: Math.min(100, boonDuration),
    durations: Object.entries(longer)
      .filter(([name]) => LASTING.indexOf(name) > 1)
      .map(([name, value]) => ({ name, value: Math.min(100, general(name) + value) })),
    situational: active.filter((id) => SITUATIONAL.has(id)),
  }
}
