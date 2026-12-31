// Gear of a build and the attributes that come out of it, at level 80. No interface code here.

import type { GearFile, Slot, Stat, Upgrade } from '../scripts/data/types.ts'
import { isTwoHanded, viewOf, type Build, type Profession, type SigilPair } from './game.ts'
import type { Pair } from './i18n.ts'
import { BOON_POINTS_IN, CONDITIONAL_IN, LEGENDS_IN, PVP_RARITY, statIn, TRAITS_IN, type Mode } from './modes.ts'
import type { AllGear } from './pvp.ts'
import { situationsOf } from './situations.ts'
import { lastingId } from './words.ts'

export type Attribute =
  | 'Power' | 'Precision' | 'Toughness' | 'Vitality'
  | 'CritDamage' | 'ConditionDamage' | 'ConditionDuration' | 'BoonDuration' | 'Healing'
export type Points = Partial<Record<Attribute, number>>

export const RUNES = 6
/** What each infusion adds. The +5 and +9 Agony ones and WvW's give the same (English wiki, Infusion). */
export const INFUSION_POINTS = 5
/** With every piece ascended: 6 on armour, 10 on trinkets and 2 on weapons. */
export const INFUSION_LIMIT = 18
/** The attributes that infusions come in. */
export const INFUSIONS: Attribute[] = [
  'Power', 'Precision', 'Toughness', 'Vitality', 'ConditionDamage', 'ConditionDuration', 'BoonDuration', 'Healing',
]

/** A piece of gear: its place in the build, the kind of item that goes there and its name on each language's wiki. */
export interface Piece {
  place: string
  slot: string
  name: Pair
}

export const ARMOUR: Piece[] = [
  { place: 'Helm', slot: 'Helm', name: ['Casco', 'Helm'] },
  { place: 'Shoulders', slot: 'Shoulders', name: ['Hombros', 'Shoulders'] },
  { place: 'Coat', slot: 'Coat', name: ['Pecho', 'Coat'] },
  { place: 'Gloves', slot: 'Gloves', name: ['Guantes', 'Gloves'] },
  { place: 'Leggings', slot: 'Leggings', name: ['Calzas', 'Leggings'] },
  { place: 'Boots', slot: 'Boots', name: ['Botas', 'Boots'] },
]

export const TRINKETS: Piece[] = [
  { place: 'Back', slot: 'Back', name: ['Espaldar', 'Back Item'] },
  { place: 'Accessory1', slot: 'Accessory', name: ['Accesorio 1', 'Accessory 1'] },
  { place: 'Accessory2', slot: 'Accessory', name: ['Accesorio 2', 'Accessory 2'] },
  { place: 'Amulet', slot: 'Amulet', name: ['Amuleto', 'Amulet'] },
  { place: 'Ring1', slot: 'Ring', name: ['Anillo 1', 'Ring 1'] },
  { place: 'Ring2', slot: 'Ring', name: ['Anillo 2', 'Ring 2'] },
]

/** It takes the helm's place underwater. Runes go by how many there are, so it carries the helm's. */
export const BREATHER: Piece = { place: 'HelmAquatic', slot: 'HelmAquatic', name: ['Respirador', 'Breather'] }

const PIECES = [...ARMOUR, ...TRINKETS]
const wornPieces = (view: Build) => (view.underwater ? PIECES.map((p) => (p.slot === 'Helm' ? BREATHER : p)) : PIECES)
/** Every underwater weapon needs both hands. */
const weaponPlace = (set: number, hand: 'main' | 'off', underwater = false) => `${underwater ? 'water' : hand}${set + 1}`
const WEAPON_PLACES = [0, 1].flatMap((set) =>
  [weaponPlace(set, 'main'), weaponPlace(set, 'off'), weaponPlace(set, 'main', true)])
/** Every place that takes a combination. */
export const PLACES = [...PIECES.map((p) => p.place), BREATHER.place, ...WEAPON_PLACES]

/** In the order in which the game lists professions: heavy, medium and light armour. */
export const WEIGHTS: Record<string, string> = {
  Guardian: 'Heavy', Warrior: 'Heavy', Revenant: 'Heavy',
  Engineer: 'Medium', Ranger: 'Medium', Thief: 'Medium',
  Elementalist: 'Light', Mesmer: 'Light', Necromancer: 'Light',
}

/** Three of each weight, so a list of three columns has one row for each. */
export const byWeight = <T extends { id: string }>(professions: T[]): T[] => {
  const order = Object.keys(WEIGHTS)
  return [...professions].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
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

export const isExotic = (build: Build, place: string) => build.gear.exotic.includes(place)

/** Legendary pieces have the same points as ascended ones. PvP dresses everybody the same. */
export const rarityOf = (build: Build, place: string) =>
  (build.mode === 'pvp' ? PVP_RARITY : isExotic(build, place) ? 'Exotic' : 'Ascended')

export const setExotic = (build: Build, places: string[], exotic: boolean): Build =>
  withGear(build, { exotic: PLACES.filter((p) => (places.includes(p) ? exotic : isExotic(build, p))) })

/** Weapons too, even before they are chosen. */
export function setAllStats(build: Build, stat: number): Build {
  return withGear(build, { stats: Object.fromEntries(PLACES.map((place) => [place, stat])) })
}

/** The combinations that a kind of gear can have. A few old ones only exist on trinkets. */
export const statOptions = (gear: GearFile, slot: string) => {
  const { kind } = findSlot(gear, slot)
  return gear.stats.filter((s) => s.slots.includes(kind))
}

/** The rune on a piece of armour: the build only keeps how many there are of each, in order. */
export const runeAt = (build: Build, index: number): number | undefined =>
  build.gear.runes.flatMap(({ id, count }) => Array<number>(count).fill(id))[index]

/** The three parts of the gear that the game lets you change at once. */
export type GearPart = 'armour' | 'trinkets' | 'weapons'

export const partOf = (place: string): GearPart =>
  (WEAPON_PLACES.includes(place) ? 'weapons' : TRINKETS.some((p) => p.place === place) ? 'trinkets' : 'armour')

/**
 * Puts what one piece has on every other of its part: its rarity, its combination, and its rune or the sigils of its set. What the
 * piece doesn't have stays as it is on the others. `set` is the weapon set that the piece belongs to.
 */
export function copyToPart(build: Build, place: string, { set = 0, underwater = false } = {}): Build {
  const part = partOf(place)
  const stat = build.gear.stats[place]
  const places = part === 'weapons' ? WEAPON_PLACES : part === 'trinkets' ? TRINKETS.map((p) => p.place) : [...ARMOUR.map((p) => p.place), BREATHER.place]
  const same = setExotic(build, places, isExotic(build, place))
  const next = stat === undefined ? same
    : withGear(same, { stats: { ...build.gear.stats, ...Object.fromEntries(places.map((p) => [p, stat])) } })
  if (part === 'armour') {
    const rune = runeAt(build, ARMOUR.findIndex((p) => p.place === place))
    return rune === undefined ? next : withGear(next, { runes: [{ id: rune, count: RUNES }] })
  }
  if (part === 'trinkets') return next
  const own = (underwater ? build.water.sigils : build.gear.sigils)[set]
  const fill = (sets: Build['gear']['sigils']) => sets.map((pair) => pair.map((sigil, i) => own[i] ?? sigil)) as Build['gear']['sigils']
  return { ...withGear(next, { sigils: fill(next.gear.sigils) }), water: { ...next.water, sigils: fill(next.water.sigils) } }
}

// Runes and infusions go by how many there are of each, up to a limit in all.

export interface Count<Id> { id: Id; count: number }
export const countOf = (list: Count<unknown>[]) => list.reduce((sum, x) => sum + x.count, 0)

/** The new one takes all the free room, because most builds use the same everywhere. */
export const addCount = <Id,>(list: Count<Id>[], id: Id, limit: number): Count<Id>[] => {
  const count = limit - countOf(list)
  return count <= 0 || list.some((x) => x.id === id) ? list : [...list, { id, count }]
}

export const replaceCount = <Id,>(list: Count<Id>[], from: Id, id: Id) => list.map((x) => (x.id === from ? { ...x, id } : x))

/** `count` can't take the room of the others. */
export const setCount = <Id,>(list: Count<Id>[], id: Id, count: number, limit: number): Count<Id>[] => {
  const others = countOf(list.filter((x) => x.id !== id))
  return list.map((x) => (x.id === id ? { id, count: Math.max(1, Math.min(count, limit - others)) } : x))
}

export const setRunes = (build: Build, runes: Build['gear']['runes']): Build =>
  (runes === build.gear.runes ? build : withGear(build, { runes }))
export const addRune = (build: Build, id: number): Build => setRunes(build, addCount(build.gear.runes, id, RUNES))
export const setRuneCount = (build: Build, id: number, count: number): Build => setRunes(build, setCount(build.gear.runes, id, count, RUNES))

export function setSigil(build: Build, set: number, index: number, id: number | null): Build {
  const sigils = build.gear.sigils.map((pair, s) =>
    (s === set ? pair.map((old, i) => (i === index ? id : old)) : pair) as SigilPair)
  return withGear(build, { sigils: sigils as [SigilPair, SigilPair] })
}

export const setRelic = (build: Build, relic: number | null): Build => withGear(build, { relic })
/** One food and one enhancement at a time, as in the game. */
export const setNourishment = (build: Build, kind: 'food' | 'utility', id: number | null): Build => withGear(build, { [kind]: id })

/** The weapons of a set, each with the places of its sigils. */
export function weaponPieces(profession: Profession, build: Build, set: number) {
  const { main, off } = build.weapons[set]
  return [
    ...(main ? [{ place: weaponPlace(set, 'main', build.underwater), slot: main, sigils: isTwoHanded(profession, main) ? [0, 1] : [0] }] : []),
    ...(off ? [{ place: weaponPlace(set, 'off'), slot: off, sigils: [1] }] : []),
  ]
}

/** The relic, the sigils of both weapon sets and the food, from the gear of the build's mode. */
export function gearInUse(profession: Profession, view: Build, gear: AllGear): { relic?: Upgrade; sigils: Upgrade[]; food?: Upgrade } {
  const [lists, worn] = view.mode === 'pvp' ? [gear.pvp, view.pvp] as const : [gear, view.gear] as const
  const sigils = new Set([0, 1].flatMap((set) => weaponPieces(profession, view, set).flatMap((w) => w.sigils.map((i) => worn.sigils[set][i]))))
  return { relic: lists?.relics.find((r) => r.id === worn.relic), sigils: lists?.sigils.filter((s) => sigils.has(s.id)) ?? [], food: nourishmentOf(view, gear).find((f) => f.id === view.gear.food) }
}

export const findSlot = (gear: GearFile, id: string): Slot => gear.slots.find((s) => s.id === id)!

export const isTrinket = ({ kind }: Slot) => kind === 'Trinket' || kind === 'Back'

/** What a combination gives on a piece, as the game shows it on the item. An exotic trinket goes with its jewel. */
export function pointsOf(stat: Stat, slot: Slot, rarity = 'Ascended'): Points {
  const more = (a: Stat['attributes'][number]) => (!isTrinket(slot) ? 0 : rarity === 'Ascended' ? a.trinketValue : a.jewel ?? 0)
  return Object.fromEntries(stat.attributes.map((a) => [a.attribute, Math.round(a.multiplier * slot.adjustment[rarity] + more(a))]))
}

// Infusions. Only ascended and legendary pieces have room for them, and the amulet doesn't (English wiki, Equipment
// and Ascended equipment, read on 2026-12-28). A ring has three places once attuned and infused, and a back two.

const ROOM: Record<string, number> = { Back: 2, Ring1: 3, Ring2: 3, Amulet: 0 }

/** The room of what is worn with a weapon set. A hand without a weapon counts as if it had one. */
export function infusionRoom(profession: Profession, view: Build, set: number): number {
  const both = view.underwater || Boolean(view.weapons[set].main && isTwoHanded(profession, view.weapons[set].main))
  const hands: [string, number][] = both
    ? [[weaponPlace(set, 'main', view.underwater), 2]]
    : [[weaponPlace(set, 'main'), 1], [weaponPlace(set, 'off'), 1]]
  return [...wornPieces(view).map(({ place }): [string, number] => [place, ROOM[place] ?? 1]), ...hands]
    .reduce((sum, [place, room]) => sum + (isExotic(view, place) ? 0 : room), 0)
}

/** The most that the build can use, which is what its land set with more room takes. */
export const infusionLimit = (profession: Profession, build: Build): number => {
  const land = viewOf(build, false)
  return Math.max(infusionRoom(profession, land, 0), infusionRoom(profession, land, 1))
}

/** The infusions that fit. The build keeps the rest, for when a piece goes back to ascended. */
export function fitting(infusions: Build['gear']['infusions'], room: number) {
  let left = room
  return infusions.flatMap(({ id, count }) => {
    const fits = Math.min(count, left)
    left -= fits
    return fits ? [{ id, count: fits }] : []
  })
}

export const setInfusions = (build: Build, infusions: Build['gear']['infusions']): Build => withGear(build, { infusions })

// Bonuses of runes and sigils. The API only gives them as text, which is read here in both languages.

export const ALL_ATTRIBUTES: Attribute[] = [
  'Power', 'Precision', 'Toughness', 'Vitality', 'CritDamage', 'ConditionDamage', 'ConditionDuration', 'BoonDuration', 'Healing',
]

const ATTRIBUTE_WORDS: Record<string, Attribute> = {
  potencia: 'Power', precisión: 'Precision', dureza: 'Toughness', vitalidad: 'Vitality', ferocidad: 'CritDamage',
  'daño de condición': 'ConditionDamage', pericia: 'ConditionDuration', concentración: 'BoonDuration', curación: 'Healing', 'poder de curación': 'Healing',
  power: 'Power', precision: 'Precision', toughness: 'Toughness', vitality: 'Vitality', ferocity: 'CritDamage',
  'condition damage': 'ConditionDamage', expertise: 'ConditionDuration', concentration: 'BoonDuration', healing: 'Healing', 'healing power': 'Healing',
}

const CONDITIONS = [
  'Bleeding', 'Burning', 'Poison', 'Torment', 'Confusion', 'Chill', 'Cripple', 'Weakness', 'Vulnerability', 'Fear',
]
const BOONS = ['Might', 'Fury', 'Swiftness', 'Quickness', 'Protection', 'Regeneration']

export interface Bonus {
  attributes?: Points
  /** Percentage by what lasts longer: "Condition", "Boon", or a single one such as "Burning". */
  duration?: Record<string, number>
  critChance?: number
  /** Real, but not an attribute: movement speed and shorter incoming conditions. */
  other?: true
}

/** Undefined when the wording is new, so that a test can report it. */
export function parseRuneBonus(text: string): Bonus | undefined {
  const all = /^\+(\d+) (?:(?:a|en) tod[ao]s l[ao]s (?:estadísticas|atributos)|to All (?:Stats|Attributes))$/.exec(text)
  if (all) return { attributes: Object.fromEntries(ALL_ATTRIBUTES.map((a) => [a, Number(all[1])])) }
  const flat = /^\+(\d+) (?:de )?([^%]+)$/.exec(text)
  const attribute = flat && ATTRIBUTE_WORDS[flat[2].toLowerCase()]
  if (attribute) return { attributes: { [attribute]: Number(flat[1]) } }
  if (/^\+\d+\s*% (de velocidad de movimiento|Movement Speed)$/.test(text)
    || /^-\d+\s*% (de duración de .+ recibidas?|Incoming .+ Duration)$/.test(text)) {
    return { other: true }
  }
  return parseDuration(text)
}

const longer = (name: string, percent: string): Bonus | undefined => {
  const id = lastingId(name)
  return id ? { duration: { [id]: Number(percent) } } : undefined
}

function parseDuration(text: string): Bonus | undefined {
  const found = /^\+\s*(\d+)\s*% (?:(?:de aumento )?de duración de (.+?)|(?:increased )?(.+?) duration)\.?$/i.exec(text)
  return found ? longer(found[2] ?? found[3], found[1]) : undefined
}

/** "Gain X based on Y": [from, to, percent]. */
type Conversion = [Attribute, Attribute, number]

/**
 * What one line of a food or an enhancement gives at all times. Undefined for what depends on the fight, such as 100
 * power on a kill, and for what isn't an attribute.
 */
export function parseNourishment(line: string): Bonus & { convert?: Conversion } | undefined {
  // Some spaces are the kind that doesn't break, and one dish has the words of condition damage the other way round.
  const text = line.replace(/\s+/g, ' ').replace('condición de daño', 'daño de condición')
  const bonus = parseRuneBonus(text)
  if (bonus) return bonus.other ? undefined : bonus
  const [, to, percent, from] = /^Ganas (.+?) (?:igual )?al (\d+)\s*% de tu (.+)$/.exec(text)
    ?? /^Gain (.+?) Equal to (\d+)% of Your (.+)$/.exec(text) ?? []
  const [source, target] = [ATTRIBUTE_WORDS[from?.toLowerCase()], ATTRIBUTE_WORDS[to?.toLowerCase()]]
  return source && target ? { convert: [source, target, Number(percent)] } : undefined
}

/** The food and the enhancement of the build that count: PvP has none, and a few only work in WvW. */
export const nourishmentOf = (build: Build, gear: GearFile): Upgrade[] => (build.mode === 'pvp' ? []
  : [gear.food.find((f) => f.id === build.gear.food), gear.utility.find((u) => u.id === build.gear.utility)].filter((x) => x !== undefined && (!x.onlyWvw || build.mode === 'wvw')) as Upgrade[])

export const setCore = (build: Build, core: number | null): Build => withGear(build, { core })

/** The jade bot core that counts: it gives no vitality in PvP or WvW (English wiki, Jade Bot, read on 2026-12-30). */
export const coreOf = (build: Build, gear: GearFile): Upgrade | undefined =>
  (build.mode === 'pve' ? gear.cores.find((c) => c.id === build.gear.core) : undefined)

/** Dragon's Revelry Starcake: the game doesn't count its points for conversions (English wiki, Gain X Based on Y, read on 2026-12-28). */
const NOT_CONVERTED = 43550

/** The fixed bonus of a sigil. Most of them only act in combat, and give undefined. */
export function parseSigil(text: string): Bonus | undefined {
  const crit = /^\+(\d+)\s*% (?:de probabilidad de daño crítico|Critical Chance)$/.exec(text)
  if (crit) return { critChance: Number(crit[1]) }
  const found = /^Aumentas? la duración del? (\S+?)(?: infligid[oa] un|:)\s(\d+)\s*%\.?$/.exec(text)
    ?? /^Increase (?:the duration of )?inflicted (\S+?)(?: by| duration:) (\d+)%\.?$/i.exec(text)
  return found ? longer(found[1], found[2]) : parseDuration(text)
}

// Bonuses of traits. The API doesn't say which value is for PvE nor what each bonus depends on, so
// they are written here; a test compares them with the saved data.

export interface TraitBonus {
  add?: Points
  convert?: Conversion[]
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

/** What is going on while you play: boons with their stacks, attunements and the form taken. */
export interface Active {
  boons?: Record<string, number>
  attunements?: string[]
  /** The ID of the skill set in use, such as a shroud's. */
  form?: string
  /** The keys of src/situations.ts that are on. */
  situations?: string[]
}

export interface Conditional {
  boon?: string
  /** Stacks needed. */
  from?: number
  attunement?: string
  /** An evoker's familiar. */
  familiar?: string
  form?: string
  add?: Points
  /** Every point again for each stack. */
  perStack?: true
  critChance?: number
}

/**
 * Traits that only count with a boon, an attunement or a form. PvE numbers: where the data lists
 * several, gw2skills.net (data revision of 2026-11-10, read on 2026-12-28) told which one it is.
 */
export const CONDITIONAL: Record<number, Conditional[]> = {
  214: [{ boon: 'Fury', add: { CritDamage: 180 } }],
  223: [{ attunement: 'Air', add: { CritDamage: 150 } }],
  320: [{ attunement: 'Fire', add: { Power: 150 } }],
  334: [{ boon: 'Might', from: 10, add: { Power: 150 } }, { boon: 'Might', from: 10, attunement: 'Fire', add: { Power: 150 } }],
  2081: [
    { attunement: 'Fire', add: { Power: 200 } }, { attunement: 'Water', add: { Healing: 200 } },
    { attunement: 'Air', add: { CritDamage: 200 } }, { attunement: 'Earth', add: { ConditionDamage: 200 } },
  ],
  // The English wiki's numbers for the hare: 75 ferocity from its passive, the rest from this trait. The
  // fox also makes might better, but the wiki (5 condition damage a stack) and gw2skills.net (10) disagree.
  2382: [{ boon: 'Fury', familiar: 'Air', critChance: 15, add: { CritDamage: 75 } }],
  519: [{ boon: 'Regeneration', add: { Power: 250, Healing: 250 } }],
  536: [{ boon: 'Fury', critChance: 15 }],
  1849: [{ boon: 'Might', perStack: true, add: { Power: 30 } }],
  1923: [{ boon: 'Fury', add: { CritDamage: 150 } }],
  1683: [{ boon: 'Resolution', critChance: 25 }],
  1865: [{ boon: 'Regeneration', add: { BoonDuration: 250, ConditionDuration: 100 } }],
  2193: [{ boon: 'Fury', critChance: 15 }],
  2207: [{ boon: 'Fury', add: { ConditionDuration: 150 } }],
  915: [{ boon: 'Might', perStack: true, add: { Power: 10 } }],
  2021: [{ form: '30792', add: { CritDamage: 300 } }],
  1927: [{ boon: 'Alacrity', critChance: 15 }],
  2093: [{ boon: 'Quickness', add: { Power: 200, Precision: 200 } }], // with any quickness, says the English wiki
  1888: [{ boon: 'Fury', critChance: 15, add: { CritDamage: 250 } }],
  1719: [{ boon: 'Fury', critChance: 25 }],
  1765: [{ boon: 'Might', perStack: true, add: { Power: 10, ConditionDamage: -10 } }], // the English wiki's numbers
  1904: [{ boon: 'Fury', add: { CritDamage: 250 } }],
  1342: [{ boon: 'Fury', critChance: 5 }],
  1343: [{ boon: 'Fury', add: { ConditionDamage: 180 } }],
  1453: [{ boon: 'Might', perStack: true, add: { Power: 10 } }],
}

/** Boons that change an attribute by themselves, per stack, in PvE. */
const BOON_POINTS: Record<string, { add?: Points; critChance?: number }> = {
  Might: { add: { Power: 30, ConditionDamage: 30 } },
  Fury: { critChance: 25 },
}
export const MIGHT = 'Might'
export const MAX_STACKS = 25

/**
 * What a signet gives while it's equipped and ready. The data only says it in words; the numbers are
 * from the Spanish wiki and gw2skills.net, read on 2026-12-28.
 */
export const SIGNETS: Record<number, Points> = {
  9093: { Power: 180 }, 9151: { ConditionDamage: 180 }, 9163: { BoonDuration: 120 }, // Guardian
  5542: { Precision: 180 }, // Elementalist
  10232: { ConditionDamage: 180 }, 10234: { ConditionDuration: 180 }, // Mesmer
  10622: { Power: 180 }, // Necromancer
  12491: { CritDamage: 180 }, 12500: { Toughness: 180 }, // Ranger
  13046: { Power: 180 }, 13062: { Precision: 180 }, // Thief
  14404: { Power: 180 }, 14410: { Precision: 180 }, // Warrior
}
/** Guardian's "Inscripciones perfectas" makes them 20 % better. */
const BETTER_SIGNETS = 579

export const signetPoints = (id: number, traits: Set<number>): Points | undefined =>
  SIGNETS[id] && times(SIGNETS[id], traits.has(BETTER_SIGNETS) ? 1.2 : 1)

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
 * Traits that change an attribute by a number that isn't sure, which the panel names so that nobody thinks that they are counted:
 * the evoker's better might, with the fire familiar (see `CONDITIONAL`). What depends on the situation is in src/situations.ts.
 */
export const NOT_COUNTED: Record<number, (build: Build) => boolean> = { 2382: ({ familiar }) => familiar === 'Fire' }

// The other modes give their own numbers to some of these.

const traitIn = (mode: Mode, id: number): TraitBonus | undefined => (mode === 'pve' ? undefined : TRAITS_IN[mode][id]) ?? TRAITS[id]
const conditionalIn = (mode: Mode, id: number): Conditional[] => (mode === 'pve' ? undefined : CONDITIONAL_IN[mode][id]) ?? CONDITIONAL[id] ?? []
const boonPointsIn = (mode: Mode, id: string) => (mode === 'pve' ? undefined : BOON_POINTS_IN[id]) ?? BOON_POINTS[id]
const legendIn = (mode: Mode, id: string) => (mode === 'pve' ? undefined : LEGENDS_IN[id]) ?? LEGENDS[id]

/** The fixed traits of each specialization and the ones that were picked. */
export function activeTraits(profession: Profession, build: Build): number[] {
  return build.specs.flatMap((line) =>
    line ? [...profession.specializations.get(line.id)!.minor_traits, ...line.traits.filter((t) => t !== null)] : [])
}

// The sum

export interface Totals {
  attributes: Record<Attribute, number>
  /** The part of them that comes from might, by itself and through traits that make it better. */
  might: Points
  health: number
  armor: number
  /** Percentages. */
  critChance: number
  critDamage: number
  conditionDuration: number
  boonDuration: number
  /** Conditions, boons and control effects that last longer than the general duration says. */
  durations: { id: string; value: number }[]
  /** What adds to the attributes right now, and wouldn't at another time. */
  effects: Effect[]
  /** What the traits give in some situations, on or off. */
  situations: SituationGain[]
  /** Active traits whose bonus isn't here. */
  uncounted: number[]
}

/** What a situation gives this build, with all the traits that it's about. */
export interface SituationGain {
  key: string
  when: Pair
  traits: number[]
  on: boolean
  points: Points
  critChance: number
  /** Percentages. What `all` gives to every attribute is already in `points`. */
  all: number
  health: number
  conditionDuration: number
}

export interface Effect {
  kind: 'signet' | 'boon' | 'trait' | 'situation'
  /** The signet's or trait's ID, or the boon's. */
  id: number | string
  points: Points
  critChance: number
}

/** What one boon changes in the attributes by itself, per stack, and what each chosen trait adds to that. */
export function boonPower(profession: Profession, build: Build, boon: string) {
  const { add = {}, critChance = 0 } = boonPointsIn(build.mode, boon) ?? {}
  const traits = activeTraits(profession, build).flatMap((id) => conditionalIn(build.mode, id)
    .filter((c) => c.boon === boon && (!c.familiar || c.familiar === build.familiar))
    .map(({ add = {}, critChance = 0, perStack, from, attunement }) => ({ id, add, critChance, perStack, from, attunement })))
  return { add, critChance, traits }
}

/** The boons that change some attribute of this build, by themselves or through a trait. */
export function boonsThatCount(profession: Profession, build: Build): Set<string> {
  const reacting = activeTraits(profession, build).flatMap((id) => conditionalIn(build.mode, id)).flatMap((c) => c.boon ?? [])
  return new Set([...Object.keys(BOON_POINTS), ...reacting])
}

/**
 * The Hero panel cuts decimals instead of rounding them: two for chances and durations, one for the
 * critical damage. Screenshots on the English wiki show 130 concentration as 8.66 % and 70 ferocity as
 * 154.6 % (File:Hero panel equipment.jpg and File:Equipment slots.jpg, seen on 2026-12-28).
 */
export const cut = (n: number, decimals: number) => Math.floor(Number((n * 10 ** decimals).toFixed(4))) / 10 ** decimals

const times = (points: Points, n: number): Points =>
  Object.fromEntries(Object.entries(points).map(([a, value]) => [a, Math.round(value * n)]))

/** `build` can be a view: then it's the equipped skills, weapons and headgear of that place that count. */
export function effectsOf(profession: Profession, build: Build, { boons = {}, attunements = [], form }: Active): Effect[] {
  const traits = activeTraits(profession, build)
  const effects: Effect[] = []
  const { mode } = build
  const active = new Set(traits)
  for (const id of build.skills) {
    const points = id !== null && signetPoints(id, active)
    if (points) effects.push({ kind: 'signet', id, points, critChance: 0 })
  }
  for (const [id, stacks] of Object.entries(boons)) {
    const { add = {}, critChance = 0 } = boonPointsIn(mode, id) ?? {}
    if (stacks && BOON_POINTS[id]) effects.push({ kind: 'boon', id, points: times(add, stacks), critChance })
  }
  for (const id of traits) {
    const met = conditionalIn(mode, id).filter((c) =>
      (!c.boon || (boons[c.boon] ?? 0) >= (c.from ?? 1)) &&
      (!c.attunement || attunements.includes(c.attunement)) &&
      (!c.familiar || c.familiar === build.familiar) &&
      (!c.form || c.form === form))
    if (!met.length) continue
    const points: Points = {}
    for (const { add = {}, perStack, boon } of met) {
      for (const [a, value] of Object.entries(times(add, perStack ? boons[boon!] : 1))) {
        points[a as Attribute] = (points[a as Attribute] ?? 0) + value
      }
    }
    effects.push({ kind: 'trait', id, points, critChance: met.reduce((all, c) => all + (c.critChance ?? 0), 0) })
  }
  return effects
}

export function totals(profession: Profession, build: Build, gear: AllGear, set: number, active: Active = {}): Totals {
  const sum = Object.fromEntries(ALL_ATTRIBUTES.map((a) => [a, 0])) as Record<Attribute, number>
  for (const a of ['Power', 'Precision', 'Toughness', 'Vitality'] as const) sum[a] = 1000
  const add = (points: Points = {}) => {
    for (const [attribute, value] of Object.entries(points)) sum[attribute as Attribute] += value
  }
  const lasting: Record<string, number> = {}
  let critChance = 0
  const apply = (bonus: Bonus | undefined) => {
    add(bonus?.attributes)
    critChance += bonus?.critChance ?? 0
    for (const [id, value] of Object.entries(bonus?.duration ?? {})) lasting[id] = (lasting[id] ?? 0) + value
  }
  const find = (list: Upgrade[], id: number | null) => list.find((u) => u.id === id)

  const weapons = weaponPieces(profession, build, set)
  const { mode } = build
  let defense = 0
  for (const { place, slot: id } of [...wornPieces(build), ...weapons]) {
    const rarity = rarityOf(build, place)
    const slot = findSlot(gear, id)
    const stat = mode === 'pvp' ? undefined : gear.stats.find((s) => s.id === build.gear.stats[place])
    if (stat) add(pointsOf(statIn(mode, stat), slot, rarity))
    // An armour piece without a combination isn't worn yet; a shield is, once it's the weapon. PvP dresses everybody.
    if (slot.kind === 'Armor' && (stat || mode === 'pvp')) defense += slot.defense![`${rarity}/${WEIGHTS[profession.id]}`]
    if (slot.kind === 'Weapon') defense += slot.defense?.[rarity] ?? 0
  }
  if (mode === 'pvp') add(gear.pvp?.amulets.find((a) => a.id === build.pvp.amulet)?.attributes)
  else for (const { id, count } of fitting(build.gear.infusions, infusionRoom(profession, build, set))) add({ [id]: count * INFUSION_POINTS })

  for (const { attribute, modifier } of coreOf(build, gear)?.attributes ?? []) add({ [attribute]: modifier })

  const [runes, upgrades, sigilsOf] = mode === 'pvp'
    ? [[{ id: build.pvp.rune, count: RUNES }], gear.pvp, build.pvp.sigils] as const
    : [build.gear.runes, gear, build.gear.sigils] as const
  for (const { id, count } of runes) {
    for (const text of find(upgrades?.runes ?? [], id)?.bonuses?.slice(0, count) ?? []) apply(parseRuneBonus(text))
  }
  // Two sigils of the same kind don't add up.
  const sigils = new Set(weapons.flatMap((w) => w.sigils.map((i) => sigilsOf[set][i])))
  for (const id of sigils) apply(parseSigil(find(upgrades?.sigils ?? [], id)?.description ?? ''))

  const chosen = activeTraits(profession, build)
  const traits = chosen.flatMap((id) => traitIn(mode, id) ?? [])
  for (const trait of traits) {
    add(trait.add)
    critChance += trait.critChance ?? 0
    if (trait.wielding && weapons.some((w) => trait.wielding!.weapons.includes(w.slot))) add(trait.wielding.add)
  }
  if (chosen.includes(LEGEND_TRAIT)) for (const legend of build.legends) add(legendIn(mode, legend ?? ''))

  const eaten = nourishmentOf(build, gear)
  const given = eaten.flatMap(({ id, bonuses = [] }) => bonuses.map((text) => ({ late: id === NOT_CONVERTED, bonus: parseNourishment(text) })))
  for (const { late, bonus } of given) if (!late) apply(bonus)

  const effects = effectsOf(profession, build, active)
  for (const { critChance: more } of effects) critChance += more
  const isPerStack = ({ kind, id }: Effect) => kind === 'trait' && conditionalIn(mode, id as number).some((c) => c.perStack)
  const pointsOfEffects = (converted: boolean) => {
    for (const effect of effects) if ((effect.kind === 'trait' && !isPerStack(effect)) === converted) add(effect.points)
  }
  const might: Points = {}
  for (const effect of effects) {
    if (effect.id !== MIGHT && !isPerStack(effect)) continue
    for (const [a, value] of Object.entries(effect.points)) might[a as Attribute] = (might[a as Attribute] ?? 0) + value
  }
  pointsOfEffects(true)

  const situations = situationsOf(chosen, mode).map((s) => ({ ...s, on: Boolean(active.situations?.includes(s.key)) }))
  for (const s of situations) if (s.on && !s.effect) add(s.add)

  // Conversions read the sum before any other conversion, and without signets, boons such as might or
  // what a trait adds to each stack of might (wiki.guildwars2.com/wiki/Gain_X_Based_on_Y, and
  // gw2skills.net does the same). Percentages to the same attribute add up before rounding.
  const gained: Points = {}
  for (const [from, to, percent] of [...traits.flatMap((t) => t.convert ?? []), ...given.flatMap(({ bonus }) => (bonus?.convert ? [bonus.convert] : []))]) {
    gained[to] = (gained[to] ?? 0) + sum[from] * percent / 100
  }
  // What a percentage gives reads the same sum as conversions. The wiki doesn't say which one it is.
  const inSituation = situations.map((s): Points => {
    const more: Points = { ...s.add }
    const give = (to: Attribute, value: number) => {
      more[to] = (more[to] ?? 0) + Math.round(value)
      if (s.on) gained[to] = (gained[to] ?? 0) + value
    }
    if (s.all) for (const a of ALL_ATTRIBUTES) give(a, sum[a] * s.all / 100)
    if (s.again) for (const [from, to, percent] of traitIn(mode, s.trait)?.convert ?? []) give(to, sum[from] * percent / 100)
    if (s.legends) for (const legend of build.legends) for (const [a, value] of Object.entries(legendIn(mode, legend ?? '') ?? {})) give(a as Attribute, value)
    return more
  })
  for (const [to, value] of Object.entries(gained)) sum[to as Attribute] += Math.round(value)
  for (const { late, bonus } of given) if (late) apply(bonus)
  pointsOfEffects(false)
  for (const s of situations) if (s.on && s.effect) add(s.add)

  const gains: SituationGain[] = []
  situations.forEach(({ key, when, on, trait, critChance: more, all, health, conditionDuration }, i) => {
    let gain = gains.find((g) => g.key === key)
    if (!gain) gains.push(gain = { key, when, traits: [], on, points: {}, critChance: 0, all: 0, health: 0, conditionDuration: 0 })
    gain.traits.push(trait)
    for (const [a, value] of Object.entries(inSituation[i])) gain.points[a as Attribute] = (gain.points[a as Attribute] ?? 0) + value
    gain.critChance += more
    gain.all += all
    gain.health += health
    gain.conditionDuration += conditionDuration
    if (!on) return
    critChance += more
    effects.push({ kind: 'situation', id: trait, points: inSituation[i], critChance: more })
  })
  const during = gains.filter((g) => g.on)

  const health = HEALTH[profession.id] + sum.Vitality * 10
  const conditionDuration = sum.ConditionDuration / 15 + (lasting.Condition ?? 0) + during.reduce((all, g) => all + g.conditionDuration, 0)
  const boonDuration = sum.BoonDuration / 15 + (lasting.Boon ?? 0)
  const general = (id: string) => (CONDITIONS.includes(id) ? conditionDuration : BOONS.includes(id) ? boonDuration : 0)
  return {
    attributes: sum,
    might,
    health: Math.round(health * (1 + [...traits, ...during].reduce((all, t) => all + (t.health ?? 0), 0) / 100)),
    armor: sum.Toughness + defense,
    critChance: Math.min(100, cut(5 + (sum.Precision - 1000) / 21 + critChance, 2)),
    critDamage: cut(150 + sum.CritDamage / 15, 1),
    // The game stops at 100 %, also for the critical chance.
    conditionDuration: Math.min(100, cut(conditionDuration, 2)),
    boonDuration: Math.min(100, cut(boonDuration, 2)),
    durations: Object.entries(lasting)
      .filter(([id]) => id !== 'Condition' && id !== 'Boon')
      .map(([id, value]) => ({ id, value: Math.min(100, cut(general(id) + value, 2)) })),
    effects,
    situations: gains,
    uncounted: chosen.filter((id) => NOT_COUNTED[id]?.(build)),
  }
}
