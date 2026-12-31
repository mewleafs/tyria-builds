// Which boons and special effects a build gives and which conditions it inflicts, with what, and how much. A trait only counts when the build itself has
// what triggers it, such as a cantrip or both halves of a combo, never what other players could bring. No interface code here.

import type { Upgrade } from '../scripts/data/types.ts'
import { FOR_ANOTHER_HAND, IN_A_STATE, IN_ITS_PLACE, SAME_PRESS } from './chains.ts'
import { CASTS, everyIn, HARMS, inflictedBy, LONGER_CONDITIONS } from './conditions.ts'
import { factOf, FOOD, gainId, giftFacts, isBetter, LONGER, ownEffects, RELICS, SHARED, SIGILS, type GearGift } from './effects.ts'
import { isTwoHanded, isUnlocked, type Build, type Profession, type Skill, type Trait } from './game.ts'
import { activeTraits } from './gear.ts'
import { say, t } from './i18n.ts'
import { liveFacts, type LiveFact } from './live.ts'
import { ATTUNE_SKILLS, type Mechanics } from './mechanics.ts'
import { WHEN, type Event, type When } from './triggers.ts'
import {
  attunement, BOON_IDS, comboName, CONDITION_IDS, conditionId, ELEMENTS, legendName, listed, petName, removesConditions, weapon, WEAPON_IDS, whoGets,
} from './words.ts'

/** How much of a boon or condition a source gives. */
export interface Amount {
  stacks: number
  seconds: number
  /** Before the build made it better. Without it, and with `by`, a trait added the boon. */
  was?: { stacks: number; seconds: number }
  /** The traits that changed it, and what they add to its duration when that's a percentage. */
  by?: { name: string; percent?: number }[]
  /** What the boon or condition duration adds, in percentage. */
  longer?: number
}

export interface Source {
  id: number
  name: string
  icon?: string
  kind: 'skill' | 'trait' | 'combo' | 'relic' | 'sigil' | 'food'
  amounts: Amount[]
  /** Where a skill is when it isn't on the healing, utility or elite keys: its weapon and set, legend, key, kit or form, and what it comes after. */
  place?: string
  /** Who gets it, when the game's text says it. */
  who?: 'self' | 'group'
  /** Seconds until it can happen again. */
  cooldown?: number
  /** The percentage of times that it happens, when it isn't every time. */
  chance?: number
  /** What happens to trigger it. */
  on?: Event[]
  /** Where each of the skills named here is, in the same cases. */
  places?: Record<string, string>
  /** The skills of the build that trigger a trait. */
  skills?: string[]
  /** The boons that trigger it, when the build gives them. */
  boons?: string[]
  /** The skills whose combos trigger it, or give the boon themselves. */
  combo?: { fields: string[]; finishers: string[] }
}

/** What a skill does to foes or gives, by the number of its fact's icon: the same in both languages. */
const MARKS = {
  bleeding: ['102848'],
  poison: ['102840'],
  chill: ['102839'],
  burning: ['102849'],
  torment: ['598887'],
  confusion: ['102880'],
  blind: ['102837'],
  cripple: ['102838'],
  weakness: ['102853'],
  daze: ['433474', '522727'],
  superspeed: ['103458'],
  chaosAura: ['2261518'],
  aura: ['2261522', '2261527', '2261524', '2261521', '867451', '2261518', '1012539', '2261519'],
  // Daze, stun, knockdown, launch, knockback, pull, float, sink, fear and taunt.
  disable: ['433474', '522727', '2440716', '2440712', '2440715', '2440717', '2440713', '2440714', '102869', '1228472'],
  immobilize: ['102844'],
  fear: ['102869'],
  stunBreak: ['156654'],
  stealth: ['62777'],
  slow: ['961397'],
  vulnerability: ['102850'],
}

/**
 * What each combo does that matters here, from the English wiki's pages of the nine fields, read on 2026-12-28. The API
 * only gives the kind of field and finisher. What an aura does to whoever is struck isn't something that the build gives.
 * `gives` is a boon, effect or condition, with its stacks and seconds. Blasts and projectiles reach the group, and leaps
 * only you. The conditions were read on 2026-12-31.
 */
interface Combo {
  field: string
  finishers: string[]
  gives?: [id: string, stacks: number, seconds: number]
  who?: 'self' | 'group'
  marks?: (keyof typeof MARKS)[]
  cleanse?: true
}
const COMBOS: Combo[] = [
  { field: 'Fire', finishers: ['Blast'], gives: ['Might', 3, 20], who: 'group' },
  { field: 'Fire', finishers: ['Leap'], gives: ['Fire Aura', 1, 5], who: 'self', marks: ['aura'] },
  { field: 'Fire', finishers: ['Projectile', 'Whirl'], gives: ['Burning', 1, 1], marks: ['burning'] },
  { field: 'Lightning', finishers: ['Blast'], gives: ['Swiftness', 1, 10], who: 'group' },
  { field: 'Lightning', finishers: ['Leap'], marks: ['disable'] },
  { field: 'Lightning', finishers: ['Projectile', 'Whirl'], gives: ['Vulnerability', 2, 5], marks: ['vulnerability'] },
  { field: 'Water', finishers: ['Projectile', 'Whirl'], gives: ['Regeneration', 1, 2], who: 'group' },
  { field: 'Ice', finishers: ['Blast'], gives: ['Frost Aura', 1, 3], who: 'group', marks: ['aura'] },
  { field: 'Ice', finishers: ['Leap'], gives: ['Frost Aura', 1, 5], who: 'self', marks: ['aura'] },
  { field: 'Ice', finishers: ['Projectile', 'Whirl'], gives: ['Chilled', 1, 1], marks: ['chill'] },
  { field: 'Dark', finishers: ['Blast'], gives: ['Dark Aura', 1, 3], who: 'group', marks: ['aura'] },
  { field: 'Dark', finishers: ['Leap'], gives: ['Dark Aura', 1, 5], who: 'self', marks: ['aura'] },
  { field: 'Ethereal', finishers: ['Blast'], gives: ['Chaos Aura', 1, 3], who: 'group', marks: ['aura', 'chaosAura'] },
  { field: 'Ethereal', finishers: ['Leap'], gives: ['Chaos Aura', 1, 5], who: 'self', marks: ['aura', 'chaosAura'] },
  { field: 'Ethereal', finishers: ['Projectile', 'Whirl'], gives: ['Confusion', 1, 5], marks: ['confusion'] },
  { field: 'Light', finishers: ['Leap'], gives: ['Light Aura', 1, 5], who: 'self', marks: ['aura'] },
  { field: 'Light', finishers: ['Blast', 'Projectile', 'Whirl'], cleanse: true },
  { field: 'Poison', finishers: ['Projectile', 'Whirl'], gives: ['Poisoned', 1, 2], marks: ['poison'] },
  { field: 'Poison', finishers: ['Blast'], gives: ['Weakness', 1, 3], marks: ['weakness'] },
  { field: 'Poison', finishers: ['Leap'], gives: ['Weakness', 1, 8], marks: ['weakness'] },
  { field: 'Smoke', finishers: ['Blast'], gives: ['Stealth', 1, 3], who: 'group', marks: ['stealth'] },
  { field: 'Smoke', finishers: ['Leap'], gives: ['Stealth', 1, 3], who: 'self', marks: ['stealth'] },
  { field: 'Smoke', finishers: ['Projectile', 'Whirl'], gives: ['Blinded', 1, 3], marks: ['blind'] },
]

/** Any of these is enough. */
interface Need {
  /** The kinds of skill, as the API calls them. */
  type?: string[]
  skills?: number[]
  slot?: 'Heal' | 'Elite'
  /** A weapon in one of the sets. */
  weapon?: string[]
  /** It opens an engineering kit. */
  kit?: true
  marks?: (keyof typeof MARKS)[]
  /** The build already gives one of these boons. */
  boons?: string[]
  /** A combo with one of these finishers, and with a field: the build must have both. */
  combo?: string[]
  /** A finisher alone, when the trait makes the field. */
  finisher?: string
  /** One of these pets. */
  pets?: number[]
  /** It moves the character. */
  move?: true
  /** It removes conditions, or turns them into boons. */
  cleanse?: true
  /** What this boon doesn't need it for. */
  except?: string[]
}

const HEAL: Need = { slot: 'Heal' }
const ELITE: Need = { slot: 'Elite' }
const DISABLE: Need = { marks: ['disable'] }
const AURA: Need = { marks: ['aura'] }
const MOVE: Need = { move: true }
const COMBO: Need = { combo: ['Blast', 'Leap', 'Projectile', 'Whirl'] }
const CLEANSE: Need = { cleanse: true }
const type = (...names: string[]): Need => ({ type: names })
const marks = (...names: (keyof typeof MARKS)[]): Need => ({ marks: names })
const boons = (...ids: string[]): Need => ({ boons: ids })

/**
 * The skills of warriors and rangers that count as movement and aren't leap finishers, from the English wiki's
 * "Movement skill", read on 2026-12-28. The API doesn't say it.
 */
const MOVEMENT = [
  // Warrior
  14361, 14447, 14446, 71860, 14480, 34296, 73009, 14467, 46233, 62697, 62800, 14488, 14502, 14516, 14388, 62960, 30343, 14353, 14422,
  43566, 14387, 14512, 40601, 30879, 45252, 69297, 69433, 14489, 14490,
  // Ranger
  12482, 12517, 12521, 44991, 12475, 73020, 12530, 31535, 46123, 69212, 63208, 12494, 73733, 43726, 42894, 46432, 41461, 71282, 64038,
  41524, 45743, 42797,
]

/**
 * The traits that need something that not every build of theirs has, for a boon, an effect or a condition, from the game's
 * own descriptions. A few give nothing
 * by themselves, but combos or cleanses that trigger the others. The rest trigger with what everybody does (critical
 * hits, dodges, swapping weapons) or with the profession's own keys, and `WHEN` (src/triggers.ts) says it.
 */
export const NEEDS: Record<number, Need> = {
  // Elementalist
  275: marks('immobilize'), 1672: DISABLE,
  227: AURA, 229: { ...type('Glyph'), except: ['Resistance'] }, 282: HEAL, 289: AURA, 348: HEAL, 364: type('Cantrip'), 1673: DISABLE, 1891: type('Shout'),
  1952: HEAL, 2015: AURA, 2090: { boons: ['Swiftness'], marks: ['superspeed'] }, 2165: DISABLE, 2170: type('Stance'),
  2230: AURA, 2231: COMBO, 2233: COMBO, 2247: AURA, 2252: { marks: ['disable', 'immobilize'] }, 328: type('Conjure'),
  // Engineer
  507: marks('disable', 'immobilize'), 1680: DISABLE, 1946: DISABLE,
  396: { boons: ['Swiftness'], marks: ['superspeed'] }, 413: type('Elixir'), 469: boons('Might'), 470: HEAL, 472: boons('Protection'), 473: type('Elixir'), 508: HEAL, 512: { kit: true },
  520: CLEANSE, 536: { marks: ['bleeding'] }, 1849: boons('Might'), 1854: { combo: ['Blast', 'Leap'] }, 1871: DISABLE, 1901: HEAL,
  1930: { marks: ['bleeding'] }, 1984: { skills: [5927] }, 2052: { combo: ['Blast', 'Leap', 'Whirl'] }, 2387: { skills: [76959, 76798, 77163, 76815, 76806, 77103, 76927] },
  2014: HEAL,
  // Guardian
  635: type('SpiritWeapon'), 646: type('Symbol'), 1983: DISABLE,
  574: HEAL, 586: type('Meditation'), 633: { weapon: ['Focus'] }, 1683: boons('Resolution'), 1898: type('Trap'), 1963: DISABLE,
  2410: type('Stance'), 649: type('Symbol'), 2401: HEAL,
  // Mesmer
  670: HEAL, 691: { weapon: ['Torch'] }, 694: DISABLE, 1838: DISABLE,
  666: HEAL, 668: { marks: ['chaosAura'] }, 677: type('Manipulation'), 729: type('Phantasm'), 733: type('Phantasm'),
  708: { weapon: ['Sword', 'Spear'] }, 752: type('Signet'), 1980: type('Glamour'), 2009: { marks: ['slow'] }, 2205: type('Phantasm'), 2326: { skills: [76611, 76695, 76850, 76971, 77066, 77178] },
  // Necromancer
  815: marks('blind'), 1863: marks('chill'), 1879: marks('fear'), 1883: DISABLE, 1919: marks('chill'), 2020: marks('chill'), 2164: marks('torment'),
  788: { weapon: ['Dagger'] }, 857: { marks: ['poison'] }, 860: HEAL, 919: { marks: ['fear'] }, 2008: { marks: ['chill'] }, 2219: type('Elixir'),
  // Ranger. The pets are the canines, and the spiders and devourers (from the English wiki, read on 2026-12-31)
  1001: { pets: [4, 8, 22, 28, 29] }, 1075: type('Trap'), 1098: HEAL, 1099: { pets: [6, 26, 27, 33, 34, 35, 36] }, 1935: marks('disable', 'immobilize'),
  2057: { finisher: 'Blast' }, 2297: DISABLE,
  964: { weapon: ['Warhorn'] }, 978: HEAL, 1021: type('Signet'), 1047: DISABLE, 1698: { skills: [12511] }, 1699: type('Survival'),
  1015: boons('Fury'), 2016: type('Glyph'), 2127: DISABLE, 2263: DISABLE, 2370: MOVE,
  // Revenant
  1727: marks('chill'), 1740: DISABLE, 1811: HEAL, 1824: HEAL,
  1730: { weapon: ['Shield'] }, 1779: boons('Resolution'), 1781: boons('Fury'), 1784: { marks: ['stunBreak'] }, 1789: type('LegendaryDemon'), 1818: CLEANSE,
  1754: { marks: ['vulnerability'] }, 1755: HEAL, 1825: HEAL, 2079: boons('Fury'), 2142: boons('Fury'), 2166: HEAL,
  // Thief
  1164: type('DualWield'), 1300: marks('stealth'),
  1130: { marks: ['stealth'] }, 1136: { marks: ['stealth'] }, 1160: HEAL, 1209: boons('Fury'), 1280: { marks: ['poison'] }, 1904: boons('Fury'), 2285: type('Well'),
  // Warrior
  1469: marks('cripple'), 2000: DISABLE, 2039: type('Rage'), 2140: marks('daze'),
  1334: { marks: ['disable', 'immobilize'] }, 1350: HEAL, 1375: type('Stance'), 1440: DISABLE, 1447: MOVE, 1451: HEAL,
  1344: type('Signet'), 1367: DISABLE, 1444: type('Physical'), 1484: type('Banner'), 2130: DISABLE, 1708: DISABLE, 1711: boons('Might'),
}

/** What the relics, sigils and food of `effects.ts` and `conditions.ts` need of the build. The rest say there what triggers them. */
export const GEAR_NEEDS: Record<number, Need> = {
  100063: ELITE, 100385: HEAL, 100388: type('Signet'), 100435: ELITE, 100450: type('Well'), 100455: HEAL, 100694: { marks: ['stealth'] },
  100752: ELITE, 100794: HEAL, 100893: ELITE, 101116: HEAL, 101139: DISABLE, 101767: HEAL, 103984: HEAL, 104256: HEAL, 104501: HEAL,
  104733: type('Cantrip', 'Meditation'), 104994: boons('Might'), 106221: DISABLE, 109267: type('Well', 'Consecration'), 109998: type('Shout', 'Command'),
  24865: DISABLE, 48921: HEAL,
  // Those that inflict conditions
  100048: ELITE, 100153: marks('bleeding'), 100230: ELITE, 100400: ELITE, 100432: DISABLE, 100579: ELITE, 100739: type('Shout'),
  100775: { slot: 'Heal', type: ['Elixir'] }, 100942: ELITE, 101166: DISABLE, 101863: marks('cripple', 'chill', 'immobilize'), 102199: marks('poison'),
  109264: ELITE, 109351: HEAL, 109709: marks('immobilize'), 109942: marks('burning'),
}

/** What they give goes only to the ranger's pet, the illusions or the mech, or is something that you or the pet already had. */
export const NOT_GIVEN = [701, 722, 1056, 1995, 2134, 2267, 2360]

/** What these traits say of a basic virtue or shatter also counts for the one that an elite specialization has on its key. */
const BY_KEY = [621, 1925, 1687]

/** What these facts of a skill or trait give, and the conditions that they inflict. */
const gainsIn = (record: Skill | Trait, facts: LiveFact[]) => [
  ...facts.flatMap((fact) => {
    const gain = gainId(fact)
    // A trait that makes an effect better lists it, but doesn't give it.
    return !gain || (isBetter(fact) && !fact.by) ? [] : [{ gain, fact }]
  }),
  ...inflictedBy(record, facts).map(({ id, fact }) => ({ gain: id, fact })),
].map((found) => ({ ...found, prefix: found.fact.prefix as { status?: string; icon?: string } | undefined }))

/** The game's icon for combo finishers. */
const COMBO_ICON = 'https://render.guildwars2.com/file/A513F3653D33FBA4220D2D307799F8A327A36A3B/156656.png'

const iconNumber = (icon: unknown) => String(icon).split('/').pop()!.replace('.png', '')
const add = <T,>(list: T[], more: T[]) => [...new Set([...list, ...more])]

/** Every skill that the build has at hand, with the next steps of its chains, and where each one is. */
function skillsOf(profession: Profession, build: Build, weaponSkills: (Skill | null)[], { keys, sets }: Mechanics) {
  const all = new Map<number, Skill>()
  const places = new Map<number, string>()
  /** The name of the skill that does each one of `SAME_PRESS`. */
  const doneBy = new Map<number, string>()
  // A weapon can be used without the specialization that brought it, and its skills still carry that one.
  const take = (skill?: Skill | null, place?: string, ofWeapon = false) => {
    const known = all.size
    for (let s = skill; s && !all.has(s.id) && (s === skill || ![IN_A_STATE, IN_ITS_PLACE, FOR_ANOTHER_HAND].some((list) => list.has(s!.id))) && (isUnlocked(s, build) || (ofWeapon && s.specialization === skill!.specialization)); s = profession.skills.get(s.next_chain ?? s.flip_skill ?? 0)) {
      // A step of a chain is only in sight after the ones before it.
      if (SAME_PRESS.has(s.id)) doneBy.set(s.id, skill!.name)
      const after = all.size > known && !doneBy.has(s.id) && s.name !== skill!.name && t(`después de ${skill!.name}`, `after ${skill!.name}`)
      all.set(s.id, s)
      const where = [place, after].filter(Boolean).join(', ')
      if (where) places.set(s.id, where)
    }
  }
  for (const skill of weaponSkills) if (skill) take(skill, weaponPlace(profession, build, skill), true)
  build.skills.forEach((id) => take(profession.skills.get(id ?? 0)))
  for (const id of build.legends) {
    const legend = profession.legends.find((l) => l.id === id)
    const place = legend && legendName(profession.skills.get(legend.swap)!.name)
    if (legend) [legend.heal, ...legend.utilities, legend.elite].forEach((s) => take(profession.skills.get(s), place))
  }
  // What these turn into can need a trait, and `mechanics` already has it.
  for (const { key, skill, from } of keys) {
    if (!skill) continue
    all.set(skill.id, skill)
    // The same key can have a skill for each weapon, pet, legend or attunement.
    const shared = from && keys.some((k) => k.key === key && k.skill && k.skill.id !== skill.id)
    places.set(skill.id, shared ? `${key}, ${from}` : key)
  }
  sets.forEach((s) => s.rows.forEach((r) => r.skills.forEach((skill, i) =>
    take(skill, [s.name, ...(s.rows.length > 1 && r.label ? [r.label] : []), ...(r.keys ? [r.keys[i]] : [])].join(', '), true))))
  return { skills: [...all.values()], places, doneBy }
}

/** "Staff", with the attunement of an elementalist's, and the set when the other one has other weapons: "Staff, Fire, set 2". */
function weaponPlace(profession: Profession, { weapons }: Build, { weapon_type, attunement: element, dual_attunement, dual_wield, slot }: Skill): string | undefined {
  const id = String(weapon_type)
  if (!WEAPON_IDS.includes(id)) return undefined
  const elements = [element, dual_attunement].map(String).filter((e) => ELEMENTS.includes(e))
  const isMain = Number(String(slot).at(-1)) <= 3 || isTwoHanded(profession, id)
  const has = weapons.map(({ main, off }) => (isMain ? main : off) === id && (!dual_wield || dual_wield === (off ?? 'Nothing')))
  const other = weapons.every(({ main, off }) => main || off) && has.filter(Boolean).length === 1
  return [weapon(id), ...(elements.length ? [listed(elements.map(attunement))] : []), ...(other ? [setName(has.indexOf(true))] : [])].join(', ')
}

const setName = (set: number) => `set ${set + 1}`

/** A special effect that the build gives. */
export interface Effect {
  id: string
  name: string
  icon?: string
  description?: string
  sources: Source[]
}

export interface Gains {
  boons: Map<string, Source[]>
  effects: Effect[]
  /** The ones that foes get, by their ID. */
  conditions: Map<string, Source[]>
}

/** What the build has on besides skills and traits, and how much longer its boons and conditions last. */
export interface Extras {
  relic?: Upgrade
  sigils?: Upgrade[]
  food?: Upgrade
  /** The percentage that a boon or condition lasts longer. */
  longer?: (id: string) => number
  /** The boons that are on you right now. */
  on?: string[]
}

const owns = new WeakMap<Profession, Set<string>>()
/** Always the same for a profession, and it reads all of it. */
function ownOf(profession: Profession): Set<string> {
  const known = owns.get(profession) ?? ownEffects([...profession.skills.values(), ...profession.traits.values()])
  owns.set(profession, known)
  return known
}

/** Each boon that the build can give, with what does. */
export const boonSources = (...build: Parameters<typeof gainsOf>): Map<string, Source[]> => gainsOf(...build).boons

/** Every boon and special effect that the build can give, and every condition, with the skills, traits, combos and gear that do. */
export function gainsOf(
  profession: Profession, build: Build, weaponSkills: (Skill | null)[], mechanics: Mechanics, { relic, sigils = [], food, longer = () => 0, on = [] }: Extras = {},
): Gains {
  const active = activeTraits(profession, build)
  const chosen = new Set(active)
  // Gear works like one more trait.
  const gifts = new Map<Skill | Trait, GearGift>()
  const gear = [relic, ...sigils, food].flatMap((item) => (item ? [RELICS[item.id], SIGILS[item.id], FOOD[item.id], HARMS[item.id]] : []).flatMap((gift): Trait[] => {
    if (!gift) return []
    const { id, name, icon } = item!
    const record = { id, name, icon, facts: giftFacts(gift, build.mode) } as unknown as Trait
    gifts.set(record, gift)
    return [record]
  }))
  const traits = [...active.flatMap((id) => profession.traits.get(id) ?? []), ...gear]
  const needOf = (trait: Trait): Need | undefined => (gifts.has(trait) ? (gifts.get(trait)!.on ? undefined : GEAR_NEEDS[trait.id]) : NEEDS[trait.id])
  const { skills, places, doneBy } = skillsOf(profession, build, weaponSkills, mechanics)
  const placeOf = new Map(skills.flatMap(({ id, name }) => (places.has(id) ? [[name, places.get(id)!] as const] : [])).reverse())
  const legends = build.legends.flatMap((id) => profession.skills.get(profession.legends.find((l) => l.id === id)?.swap ?? 0) ?? [])
  const atHand = [...skills, ...legends]
  const sources = new Map<string, Source[]>()

  const texts = new Map<string, Omit<Effect, 'id' | 'sources'>>()

  /** The traits that make each boon or condition last longer, with their percentage. */
  const lasting: { id?: number; boon: string; name: string; percent: number }[] = Object.entries(LONGER).flatMap(([id, boon]) => {
    const trait = chosen.has(Number(id)) && profession.traits.get(Number(id))
    const percent = trait && Number(liveFacts(trait, chosen).find((f) => f.type === 'Percent')?.percent)
    return trait && percent ? [{ boon, name: trait.name, percent }] : []
  })
  for (const { id, name } of [...active.flatMap((id) => profession.traits.get(id) ?? []), ...(relic ? [relic] : [])]) {
    const { conditions = [], percent = 0, boon } = LONGER_CONDITIONS[id] ?? {}
    if (!boon || on.includes(boon)) lasting.push(...conditions.map((c) => ({ id, boon: c, name, percent: everyIn(percent, build.mode) })))
  }

  /** What a fact gives, once the build has done its part. */
  const amountOf = (gain: string, live: LiveFact): Amount => {
    const count = (n: unknown) => Math.max(1, Number(n ?? 1))
    const varies = BOON_IDS.includes(gain) || CONDITION_IDS.includes(gain)
    const own = varies ? lasting.filter((l) => l.boon === gain) : []
    const general = varies ? longer(gain) : 0
    // A few skills already have in their numbers what one of those traits adds, rounded.
    const { apply_count, duration, was, by }: LiveFact = live.was && own.some((l) => l.id === live.by) ? live.was : live
    // The game stops at double, whatever the source (English wiki, Boon Duration, Condition Duration and Virtue of Resolution).
    const percent = Math.min(100, own.reduce((sum, l) => sum + l.percent, general))
    const before = by ? (was && (gainId(was) ?? conditionId(was.status)) === gain ? was : undefined) : { apply_count, duration }
    return {
      stacks: count(apply_count),
      seconds: Number(duration) * (1 + percent / 100),
      ...((by || percent) && before && { was: { stacks: count(before.apply_count), seconds: Number(before.duration) } }),
      ...((by || own.length > 0) && {
        by: [...(by ? [{ name: profession.traits.get(by)!.name }] : []), ...own.map(({ name, percent }) => ({ name, percent }))],
      }),
      ...(general && { longer: general }),
    }
  }

  type Why = Pick<Source, 'skills' | 'boons' | 'combo' | 'on'>
  const give = (gain: string, record: Skill | Trait, fact: LiveFact, more: Why = {}) => {
    const list = sources.get(gain) ?? []
    if (!texts.has(gain)) texts.set(gain, { name: String(fact.status), icon: fact.icon as string, description: fact.description as string })
    const amount = amountOf(gain, fact)
    const who = CONDITION_IDS.includes(gain) ? undefined : gifts.get(record)?.who ?? whoGets(record.description, String(fact.status))
    const chance = gifts.get(record)?.chance
    const cooldown = Number(facts(record).find((f) => f.type === 'Recharge')?.value) || undefined
    // Two versions of a skill share their name.
    const old = list.find((s) => s.name === record.name)
    if (!old) {
      const named = [...(more.skills ?? []), ...(more.combo?.fields ?? []), ...(more.combo?.finishers ?? [])]
      const where = Object.fromEntries(named.flatMap((name) => (placeOf.has(name) ? [[name, placeOf.get(name)!]] : [])))
      const isSkill = skills.includes(record as Skill)
      sources.set(gain, [...list, {
        id: record.id, name: record.name, icon: record.icon as string, amounts: [amount],
        kind: isSkill ? 'skill' : !gifts.has(record) ? 'trait' : record.id === relic?.id ? 'relic' : record.id === food?.id ? 'food' : 'sigil',
        ...(isSkill && places.has(record.id) && { place: places.get(record.id) }),
        ...(who && { who }), ...(chance && { chance }), ...(cooldown && { cooldown }), ...(Object.keys(where).length > 0 && { places: where }), ...more,
      }])
      return
    }
    if (!old.amounts.some((a) => JSON.stringify(a) === JSON.stringify(amount))) old.amounts.push(amount)
    if (old.who !== who) delete old.who
    if (old.skills && more.skills) {
      old.skills = add(old.skills, more.skills)
      for (const name of more.skills) if (placeOf.has(name)) (old.places ??= {})[name] = placeOf.get(name)!
    }
  }

  /** The skills that a fact is about, or nothing if it isn't about one. */
  const named = (prefix: { status?: string; icon?: string } | undefined, byKey: boolean): Skill[] | undefined => {
    if (!prefix) return undefined
    const same = (s: Skill) => (prefix.status ? s.name === prefix.status : iconNumber(s.icon) === iconNumber(prefix.icon))
    const about = [...profession.skills.values()].filter(same)
    if (!about.length) return undefined
    if (!byKey) return atHand.filter(same)
    const key = String(about[0].slot).replace('Profession_', 'F')
    return mechanics.keys.flatMap((k) => (k.key === key && k.skill ? k.skill : []))
  }

  const facts = (record: Skill | Trait) => liveFacts(record, chosen)
  /** The skills that a trait casts by itself, with the one of the build that each one needs. */
  const castsOf = (trait: Trait) => (gifts.has(trait) ? [] : CASTS[trait.id] ?? []).flatMap(({ skill, needs }) => {
    const [cast, by] = [profession.skills.get(skill), atHand.find((s) => s.id === needs)]
    return cast && (!needs || by) ? [{ cast, by }] : []
  })
  const marked = (record: Skill | Trait, marks: Need['marks'] = []) => {
    const icons = marks.flatMap((m) => MARKS[m])
    const casts = profession.traits.get(record.id) === record ? castsOf(record as Trait).flatMap(({ cast }) => facts(cast)) : []
    return [...facts(record), ...casts].some((f) => icons.includes(iconNumber(f.icon)))
  }
  const isKind = (need: Need, s: Skill) => Boolean(need.type?.some((t) => (s.categories as string[] | undefined)?.includes(t)))
  const has = (record: Skill | Trait, type: string, kinds?: string[]) =>
    facts(record).some((f) => f.type === type && (!kinds || kinds.includes(String(f.field_type ?? f.finisher_type))))
  const cleanses = (record: Skill | Trait) => facts(record).some((f) => f.type === 'Number' && removesConditions(f.text))
  const moves = (s: Skill) => MOVEMENT.includes(s.id) || has(s, 'ComboFinisher', ['Leap'])
  const skillsFor = (need: Need) => skills.filter((s) => isKind(need, s)
    || need.skills?.includes(s.id)
    || (need.slot && s.slot === need.slot)
    || (need.weapon?.includes(String(s.weapon_type)))
    || (need.finisher && has(s, 'ComboFinisher', [need.finisher]))
    || (need.kit && s.bundle_skills && build.skills.includes(s.id))
    || (need.move && moves(s))
    || (need.cleanse && cleanses(s))
    || marked(s, need.marks))
  const petsFor = (need: Need) => build.pets.flatMap((id) => (id !== null && need.pets?.includes(id) ? [petName(profession.pets.get(id)!.name)] : []))
  const givers = (needs: string[], trait: Trait) => needs.filter((n) => sources.get(n)?.some((s) => s.id !== trait.id))
  /** Whether a trait does something, to count what it does as the trigger of another. */
  const works = (trait: Trait): boolean => {
    const need = needOf(trait)
    return !need || skillsFor(need).length > 0 || petsFor(need).length > 0 || givers(need.boons ?? [], trait).length > 0 || Boolean(comboFor(need))
  }
  const triggers = (need: Need, trait: Trait) => [
    ...skillsFor(need),
    ...traits.filter((other) => other !== trait && (marked(other, need.marks) || (need.cleanse && cleanses(other))) && works(other)),
  ].map((r) => r.name).concat(petsFor(need))

  /** Never one that waits for a combo itself: it can't be half of what it needs. */
  const makesCombos = (trait: Trait) => {
    const need = needOf(trait)
    return has(trait, 'ComboField') || has(trait, 'ComboFinisher') ? !need?.combo && !need?.marks && !need?.cleanse : false
  }

  /** The fields and finishers of the build that go together. A skill doesn't count as finishing its own field. */
  function comboOf(finishers: string[], element?: string, field?: string): Source['combo'] {
    const all = [...skills, ...traits.filter((trait) => makesCombos(trait) && works(trait))]
    const fields = all.filter((r) => has(r, 'ComboField', field ? [field] : undefined))
    const ends = all.filter((r) => has(r, 'ComboFinisher', finishers) && (!element || !r.attunement || r.attunement === element))
    const names = (list: (Skill | Trait)[], others: (Skill | Trait)[]) =>
      add([], list.filter((r) => others.some((o) => o.name !== r.name)).map((r) => r.name))
    const combo = { fields: names(fields, ends), finishers: names(ends, fields) }
    return combo.fields.length ? combo : undefined
  }

  /** The first combo of the build that does what a trait needs. */
  function comboFor(need: Need, element?: string): Source['combo'] {
    if (need.combo) return comboOf(need.combo, element)
    for (const { field, finishers, marks, cleanse } of COMBOS) {
      if (!(need.cleanse && cleanse) && !need.marks?.some((m) => marks?.includes(m))) continue
      const combo = comboOf(finishers, element, field)
      if (combo) return combo
    }
  }

  /** What triggers a trait that every build can trigger. */
  const whenOf = (trait: Trait, gain: string): Why => {
    const all = gifts.get(trait) ?? WHEN[trait.id]
    const when: When | undefined = (all as When | undefined)?.only?.[gain] ?? all
    const found = [
      ...mechanics.keys.flatMap((k) => (when?.key?.includes(k.key) && k.skill ? [k.skill] : [])),
      ...atHand.filter((s) => when?.skills?.includes(s.id)),
    ]
    return { ...(when?.on && { on: when.on }), ...(found.length > 0 && { skills: add([], found.map((s) => s.name)) }) }
  }

  for (const skill of skills) {
    for (const { gain, fact, prefix } of gainsIn(skill, facts(skill))) if (named(prefix, false)?.length !== 0) give(gain, skill, fact, doneBy.has(skill.id) ? { skills: [doneBy.get(skill.id)!] } : {})
  }

  const waiting: { trait: Trait; need: Need; boon: string; fact: LiveFact; about?: Skill[]; done?: true }[] = []
  for (const trait of traits) {
    if (NOT_GIVEN.includes(trait.id)) continue
    const need = needOf(trait)
    for (const { gain: boon, fact, prefix } of gainsIn(trait, facts(trait))) {
      const about = named(prefix, BY_KEY.includes(trait.id))
      if (about?.length === 0) continue
      if (need && !need.except?.includes(boon)) waiting.push({ trait, need, boon, fact, about })
      else give(boon, trait, fact, about ? { skills: add([], about.map((s) => s.name)) } : whenOf(trait, boon))
    }
    for (const { cast, by } of castsOf(trait)) {
      for (const { id: boon, fact } of inflictedBy(cast, facts(cast))) {
        if (need && !by) waiting.push({ trait, need, boon, fact })
        else give(boon, trait, fact, by ? { skills: [by.name] } : whenOf(trait, boon))
      }
    }
  }
  /** What the build has for a trait to give this boon. */
  const reason = ({ trait, need, about }: (typeof waiting)[number]): Pick<Source, 'skills' | 'boons' | 'combo'> | undefined => {
    const found = add([], triggers(need, trait))
    // The skill that the fact is about says more than the whole kind.
    const exact = found.filter((name) => about?.some((s) => s.name === name))
    if (found.length && (exact.length || !about?.some((s) => isKind(need, s)))) return { skills: exact.length ? exact : found }
    const by = givers(need.boons ?? [], trait)
    if (by.length) return { boons: by }
    // The boon can depend on the attunement in which the combo ends.
    const combo = comboFor(need, about && ATTUNE_SKILLS[about[0].id])
    return combo && { combo }
  }
  // Some need a boon that another trait gives, so it goes on until none of them adds more.
  for (let found = true; found;) {
    found = false
    for (const [i, { field, finishers, gives, who }] of COMBOS.entries()) {
      const id = -1 - i // Combos have no number in the game.
      if (!gives || sources.get(gives[0])?.some((s) => s.id === id)) continue
      const combo = comboOf(finishers, undefined, field)
      if (!combo) continue
      const [gain, stacks, seconds] = gives
      if (!texts.has(gain)) texts.set(gain, { ...factOf(gain), name: factOf(gain).status })
      const where = [...combo.fields, ...combo.finishers].flatMap((name) => (placeOf.has(name) ? [[name, placeOf.get(name)!]] : []))
      sources.set(gain, [...sources.get(gain) ?? [], {
        id, name: comboName(field), icon: COMBO_ICON, kind: 'combo', combo, places: Object.fromEntries(where), who, amounts: [amountOf(gain, { apply_count: stacks, duration: seconds })],
      }])
      found = true
    }
    for (const wait of waiting) {
      const why = wait.done ? undefined : reason(wait)
      if (!why) continue
      wait.done = true
      give(wait.boon, wait.trait, wait.fact, why)
      found = true
    }
  }
  // A skill that only gives a boon because of a trait already shows with that trait.
  const own = new Set(skills.flatMap((s) => gainsIn(s, s.facts ?? []).map(({ gain }) => `${s.name} ${gain}`)))
  const ids = new Set(skills.map((s) => s.id))
  for (const [boon, list] of sources) {
    const told = new Set(list.flatMap((s) => (chosen.has(s.id) ? s.skills ?? [] : [])))
    const left = list.filter((s) => !ids.has(s.id) || !told.has(s.name) || own.has(`${s.name} ${boon}`))
    // Nor does what the trait adds to a skill that gives it by itself.
    for (const s of left) {
      const more = s.amounts.filter((a) => a.was || !a.by || !left.some((t) => t.kind === 'trait' && t.skills?.includes(s.name) && t.name === a.by![0].name))
      if (more.length) s.amounts = more
    }
    // And what a trait gives with a skill can be in that skill's numbers already.
    const counted = (trait: Source) => trait.kind === 'trait' && trait.skills?.length && trait.skills.every((name) => {
      const skill = skills.find((s) => s.name === name && left.some((l) => l.id === s.id))
      const is = (f: LiveFact) => (gainId(f) ?? conditionId(f.status)) === boon
      const own = facts(profession.traits.get(trait.id)!).find(is)
      const now = skill && facts(skill).find((f) => is(f) && f.by === trait.id && f.was)
      return own && now && (['apply_count', 'duration'] as const).some((n) =>
        now[n] !== now.was![n] && [now[n], Number(now[n]) - Number(now.was![n])].includes(own[n]))
    })
    sources.set(boon, left.filter((s) => !counted(s)))
  }
  const itself = ownOf(profession)
  const effects = [...sources].filter(([id, list]) => !BOON_IDS.includes(id) && !CONDITION_IDS.includes(id) && !itself.has(id) && list.length > 0)
  return {
    boons: new Map([...sources].filter(([id]) => BOON_IDS.includes(id))),
    conditions: new Map([...sources].filter(([id, list]) => CONDITION_IDS.includes(id) && list.length > 0)),
    // The better version of an effect goes under its plain name, which is its ID.
    effects: effects.map(([id, list]) => ({ id, ...texts.get(id)!, name: SHARED[id] ? say(SHARED[id].name) : id, sources: list })),
  }
}
