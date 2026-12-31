// The conditions that a build inflicts, beyond what the facts of its skills and traits say by themselves: which ones go
// on yourself, what casts another skill, the gear, what makes them last longer and how much they hurt. No interface code here.

import type { Fact } from '../scripts/data/types.ts'
import type { GearGift } from './effects.ts'
import type { Skill, Trait } from './game.ts'
import type { LiveFact } from './live.ts'
import type { Mode } from './modes.ts'
import { conditionId } from './words.ts'

/** The same everywhere, or in PvE, PvP and WvW. */
type Every = number | [pve: number, pvp: number, wvw: number]
const MODES: Mode[] = ['pve', 'pvp', 'wvw']
export const everyIn = (value: Every, mode: Mode): number => (Array.isArray(value) ? value[MODES.indexOf(mode)] : value)

const DAMAGING = ['Bleeding', 'Burning', 'Confusion', 'Poisoned', 'Torment']

// On yourself

/**
 * Skills that put a condition on whoever uses them, from the facts marked so on the English wiki, read on 2026-12-31. The
 * API doesn't tell them from the ones for the foe. With `last`, only the last fact of that condition is yours.
 */
export const SELF: Record<number, { condition: string; last?: true }> = {
  10529: { condition: 'Bleeding', last: true }, // Dark Pact
  10544: { condition: 'Bleeding', last: true }, // Blood Is Power
  10548: { condition: 'Vulnerability' }, // Consume Conditions
  10549: { condition: 'Bleeding', last: true }, // Plaguelands
  10602: { condition: 'Poisoned' }, // Corrupt Boon
  10606: { condition: 'Vulnerability' }, // Epidemic
  10643: { condition: 'Weakness' }, // Gathering Plague
  10689: { condition: 'Weakness', last: true }, // Corrosive Poison Cloud
  69302: { condition: 'Bleeding' }, // Life Siphon
  43845: { condition: 'Burning' }, // Cauterize
  63256: { condition: 'Vulnerability' }, // Mutate Conditions
  78615: { condition: 'Torment', last: true }, // Release Potential: Mesmer
}

/** Master of Corruption's conditions go on yourself, and Dark Sentry's venom is for your allies. */
const NOT_ON_FOES = [816, 2272]
/** Traits whose conditions don't count as theirs. Diabolic Inferno's already do in the skill that it makes better. */
export const NOT_INFLICTED = [...NOT_ON_FOES, 1795]

/** The conditions among the facts of something, without the ones that you suffer. */
export function inflictedBy(record: Skill | Trait, facts: LiveFact[]): { id: string; fact: LiveFact }[] {
  if (NOT_INFLICTED.includes(record.id)) return []
  const found = facts.flatMap((fact) => {
    const id = inflicts(fact)
    return id && !NOT_ON_FOES.includes(fact.by ?? 0) ? [{ id, fact }] : []
  })
  const self = SELF[record.id]
  if (!self) return found
  const own = found.filter(({ id, fact }) => id === self.condition && !(fact.by && !fact.was))
  const yours = self.last ? own.slice(-1) : own
  return found.filter((f) => !yours.includes(f))
}

/** The condition that a fact gives for a time. */
const inflicts = ({ type, status, duration }: Fact) =>
  (['Buff', 'PrefixedBuff'].includes(type!) && Number(duration) > 0 ? conditionId(status) : undefined)

// Skills that traits cast

/**
 * Traits that cast a skill of their own, which the API only links: its conditions are the trait's. What triggers them is in
 * `NEEDS` (src/boons.ts) and `WHEN` (src/triggers.ts), as with the rest. With `needs`, only with that skill or legend. Lock
 * On's other analysis, against stealthed foes, stays out.
 */
export const CASTS: Record<number, { skill: number; needs?: number }[]> = {
  // Elementalist: Evasive Arcana, Pyromancer's Puissance, Burning Fire, Lightning Rod
  238: [{ skill: 5794 }, { skill: 5792 }, { skill: 5795 }], 294: [{ skill: 13334 }], 335: [{ skill: 22521 }], 1672: [{ skill: 24305 }],
  // Engineer: Streamlined Kits (the pairs are from the English wiki, read on 2026-12-31), Bunker Down, Lock On, Thermal Release Valve
  512: [{ skill: 17813, needs: 5927 }, { skill: 17815, needs: 5933 }], 1680: [{ skill: 24329 }], 1946: [{ skill: 45709 }], 2066: [{ skill: 43630 }],
  // Guardian: Wrath of Justice
  578: [{ skill: 30255 }],
  // Mesmer: Method of Madness
  670: [{ skill: 13733 }],
  // Necromancer: Transfusion, Mark of Evasion, Death Nova, Chill of Death, Spiteful Spirit, Chilling Nova, Cascading Corruption
  778: [{ skill: 76506 }], 792: [{ skill: 13918 }], 842: [{ skill: 24356 }], 899: [{ skill: 13906 }], 903: [{ skill: 29560 }], 2020: [{ skill: 29604 }],
  2218: [{ skill: 62660 }],
  // Ranger: Clarion Bond, Child of Earth, Cultivated Synergy
  986: [{ skill: 29449 }], 1098: [{ skill: 13938 }], 2057: [{ skill: 31776 }],
  // Revenant: Song of the Mists, Invoking Torment, Planar Protection, Vassals of the Empire, Forerunner of Death
  1749: [{ skill: 46854, needs: 28134 }, { skill: 46843, needs: 28419 }, { skill: 46856, needs: 28494 }, { skill: 46857, needs: 28085 }, { skill: 46849, needs: 41858 }],
  1799: [{ skill: 59591 }], 1811: [{ skill: 27198 }], 2243: [{ skill: 62859 }], 2259: [{ skill: 62693 }],
  // Thief: Leeching Venoms, Uncatchable, Lotus Training, Collateral Damage
  1130: [{ skill: 13037 }], 1159: [{ skill: 14136 }], 1833: [{ skill: 31267 }], 2173: [{ skill: 50408 }],
}

// Gear

const inModes = (pve: [number, number], pvp: [number, number], wvw = pvp): [[number, number], [number, number], [number, number]] => [pve, pvp, wvw]

/**
 * Relics, sigils and food that inflict conditions, with their stacks and seconds. The relics' numbers come from the
 * English wiki, read on 2026-12-31, and the others from their own texts, except where it says so. Left out: what turns boons
 * into conditions.
 */
export const HARMS: Record<number, GearGift> = {
  // Relics
  100048: { gives: { Chilled: [1, 1.5], Vulnerability: [3, 5] }, cooldown: 30 }, // Ice
  100153: { gives: { Burning: inModes([2, 8], [1, 4]), Torment: inModes([3, 8], [2, 6]) }, cooldown: 20 }, // Fractal
  100158: { gives: { Torment: inModes([2, 6], [1, 6], [2, 6]) }, cooldown: 1, on: ['evade'] }, // Mirage
  100177: { gives: { Torment: inModes([2, 7], [2, 4]) }, cooldown: 4, on: ['shadowstepOrDeception'] }, // Peitha
  100230: { gives: { Bleeding: [1, 8], Poisoned: [1, 8], Torment: [1, 8] }, cooldown: 30 }, // Krait
  100400: { gives: { Poisoned: [1, 5], Crippled: [1, 1] }, cooldown: 30 }, // Sunless, each pulse
  100432: { gives: { Confusion: inModes([2, 10], [5, 2]), Torment: inModes([2, 10], [2, 5]) }, cooldown: 10 }, // Akeem
  100579: { gives: { Poisoned: [3, 8], Fear: [1, 2] }, cooldown: 30 }, // Nightmare
  100693: { gives: { Bleeding: inModes([2, 10], [2, 10], [1, 10]), Poisoned: inModes([2, 10], [2, 10], [1, 10]) }, cooldown: 10, on: ['kill'] }, // Afflicted
  100739: { gives: { Chilled: inModes([1, 2], [1, 1], [1, 2]) } }, // Reaper
  100775: { gives: { Poisoned: inModes([1, 5], [1, 3]) }, cooldown: 10 }, // Vass, with each of the next three attacks
  100942: { gives: { Vulnerability: [5, 8], Blinded: [1, 3], Weakness: [1, 4] }, cooldown: 30 }, // Dagda
  101166: { gives: { Poisoned: inModes([2, 3], [1, 3]) }, cooldown: 1 }, // Demon Queen
  101863: { gives: { Vulnerability: inModes([3, 8], [2, 6], [1, 6]) }, cooldown: 1 }, // Sorcerer
  102199: { gives: { Poisoned: inModes([3, 10], [2, 5], [2, 7]), Crippled: inModes([1, 5], [1, 3], [1, 4]), Weakness: inModes([1, 5], [1, 3], [1, 4]) }, cooldown: [8, 12, 8] }, // Blightbringer
  109264: { gives: { Burning: inModes([3, 10], [2, 6]) }, cooldown: 30 }, // Galdra
  109351: { gives: { Vulnerability: [8, 8] }, cooldown: 15 }, // Director
  109709: { gives: { Weakness: inModes([1, 3], [1, 2]) } }, // Watch
  109942: { gives: { Burning: inModes([2, 8], [1, 8]) }, cooldown: 12 }, // Last Tyrant
  // Sigils
  24555: { gives: { Chilled: [1, 2] }, cooldown: 10, on: ['behind'] }, // Ice
  24560: { gives: { Bleeding: [1, 6] }, cooldown: 2, on: ['crit'] }, // Earth
  24567: { gives: { Vulnerability: [2, 8] }, cooldown: 2, on: ['behind'] }, // Frailty
  24597: { gives: { Chilled: [1, 2] }, cooldown: 9, on: ['swapTo'] }, // Hydromancy
  24605: { gives: { Bleeding: [1, 8] }, cooldown: 9, on: ['swapTo'] }, // Geomancy
  24609: { gives: { Poisoned: [3, 8] }, cooldown: 9, on: ['swapTo'] }, // Doom
  48911: { gives: { Torment: [2, 5] }, cooldown: 5, on: ['crit'] }, // Torment
  67343: { gives: { Crippled: [1, 2] }, cooldown: 5, on: ['behind'] }, // Incapacitation
  67913: { gives: { Poisoned: [2, 4] }, cooldown: 8, on: ['crit'] }, // Blight
  68436: { gives: { Blinded: [1, 2] }, cooldown: 9, on: ['swapTo'] }, // Mischief, its time from the wiki
  73532: { gives: { Vulnerability: [5, 10] }, cooldown: 3, on: ['interrupt'] }, // Rending
  21150: { gives: { Poisoned: [1, 5] }, cooldown: 9, on: ['swapTo'] }, // Doom, PvP
  81239: { gives: { Crippled: [1, 3] }, cooldown: 9, on: ['swapTo'] }, // Stagnation, PvP, its time from the wiki
  81268: { gives: { Vulnerability: [5, 5] }, cooldown: 9, on: ['swapTo'] }, // Exposure, PvP
  // Food
  12479: { gives: { Chilled: [1, 1] }, chance: 40, cooldown: 1, on: ['critByNight'] }, // Ghost Pepper Popper, its times from the wiki
  83622: { gives: { Chilled: [1, 1], Burning: [1, 2], Poisoned: [1, 3] }, chance: 25, cooldown: 20, on: ['crit'] }, // Plate of Sugar Rib Roast
}

// How long they last

interface Lasting {
  conditions: string[]
  percent: Every
  /** Only while this boon is on you. */
  boon?: string
}
const lasts = (percent: Every, ...conditions: string[]): Lasting => ({ conditions, percent })

/**
 * Traits, and a relic, that make a condition last longer. They add to the condition duration, and all together stop at
 * +100 % (English wiki, Condition Duration, read on 2026-12-31). What changes only some skills, such as the pistol's, is
 * already in the numbers that the API gives for each of them. A test checks these against the data.
 */
export const LONGER_CONDITIONS: Record<number, Lasting> = {
  296: lasts([20, 15, 15], 'Burning'), 363: lasts(33, 'Vulnerability'), 1507: lasts(20, 'Bleeding'), // Elementalist
  433: lasts([33, 10, 10], 'Burning'), 515: lasts([33, 15, 15], 'Bleeding'), 2383: lasts([33, 10, 10], 'Poisoned'), // Engineer
  567: lasts([20, 7, 7], 'Burning'), 2075: lasts(20, 'Bleeding'), // Guardian
  753: lasts(25, 'Confusion'), // Mesmer
  802: lasts(20, 'Bleeding'), 892: lasts([100, 50, 50], 'Fear'), 1879: lasts(20, 'Chilled'), // Necromancer
  1744: lasts(10, ...DAMAGING), 2079: { ...lasts(25, 'Bleeding'), boon: 'Fury' }, // Revenant
  1291: lasts([33, 5, 5], 'Poisoned'), // Thief
  1337: lasts([33, 15, 15], 'Bleeding'), 2038: lasts([33, 10, 10], 'Burning'), // Warrior
  109709: lasts(25, 'Immobile'), // Relic of Watch
}

// How much they hurt

/** Damage of a stack each second at level 80: `base` plus `rate` for each point of condition damage. */
interface Formula { base: number; rate: number }
const PVP = { still: { base: 26, rate: 0.07 }, moving: { base: 19.8, rate: 0.054 } }

/** From the English wiki's pages of each condition, read on 2026-12-31. `use` is for each skill that the foe uses. */
const FORMULAS: Record<string, { second: Every2<Formula>; still?: Every2<Formula>; use?: Every2<Formula> }> = {
  Bleeding: { second: [{ base: 22, rate: 0.06 }] },
  Burning: { second: [{ base: 131, rate: 0.155 }] },
  Poisoned: { second: [{ base: 33.5, rate: 0.06 }] },
  Torment: { second: [{ base: 22, rate: 0.06 }, PVP.moving], still: [{ base: 31.8, rate: 0.09 }, PVP.still] },
  Confusion: { second: [{ base: 18.25, rate: 0.05 }, { base: 10, rate: 0 }], use: [{ base: 16.24, rate: 0.0325 }, { base: 49.5, rate: 0.0975 }] },
}
/** In PvE, and in PvP and WvW when it isn't the same. */
type Every2<T> = [pve: T, others?: T]
const inEither = <T,>([pve, others]: Every2<T>, mode: Mode): T => (mode === 'pve' ? pve : others ?? pve)

/** Terror makes fear hurt too. It doesn't stack. */
const TERROR = { trait: 1696, second: { base: 555, rate: 0.55 } }

/** Traits that make a condition read power instead of condition damage: the percentage, and the damage without any. */
export const FROM_POWER: Record<number, { condition: string; percent: Every; base: Every }> = {
  1675: { condition: 'Burning', percent: [8.25, 6, 6], base: 131 }, // Inferno
  526: { condition: 'Bleeding', percent: 4, base: [29, 22, 22] }, // Sharpshooter
}

/** Traits, and a sigil, that make them hurt more. Without `condition`, all of them. What depends on the fight stays out. */
export const HARDER: Record<number, { condition?: string; percent: Every }> = {
  1686: { condition: 'Burning', percent: [10, 15, 15] }, 2075: { condition: 'Bleeding', percent: 5 }, // Guardian
  2223: { condition: 'Bleeding', percent: 25 }, // Mesmer
  857: { condition: 'Poisoned', percent: 15 }, 2074: { condition: 'Burning', percent: 10 }, 2164: { condition: 'Torment', percent: [33, 20, 33] }, // Necromancer
  1701: { condition: 'Poisoned', percent: 25 }, 1846: { condition: 'Bleeding', percent: [20, 33, 33] }, // Ranger
  1793: { condition: 'Torment', percent: 10 }, 2092: { condition: 'Bleeding', percent: 25 }, // Revenant
  1291: { condition: 'Poisoned', percent: [33, 20, 20] }, 1706: { condition: 'Bleeding', percent: 25 }, 2264: { condition: 'Torment', percent: [20, 25, 25] }, // Thief
  44944: { percent: 5 }, // Superior Sigil of Bursting
}

export interface Harm {
  /** Each second, and also what torment does to a foe that stands still and confusion each time that the foe uses a skill. */
  second: number
  still?: number
  use?: number
  stacks: boolean
}

/** What a stack of a condition does with these attributes, and with what the build has on. Undefined if it doesn't hurt. */
export function harmOf(condition: string, mode: Mode, { ConditionDamage, Power }: { ConditionDamage: number; Power: number }, on: number[]): Harm | undefined {
  if (condition === 'Fear' && on.includes(TERROR.trait)) return { ...harm({ second: TERROR.second }, ConditionDamage, bonus(condition, mode, on)), stacks: false }
  const own = FORMULAS[condition]
  if (!own) return undefined
  const swap = on.map((id) => FROM_POWER[id]).find((f) => f?.condition === condition)
  if (swap) return { ...harm({ second: { base: everyIn(swap.base, mode), rate: everyIn(swap.percent, mode) / 100 } }, Power, bonus(condition, mode, on)), stacks: true }
  const all = Object.fromEntries(Object.entries(own).map(([when, formula]) => [when, inEither(formula, mode)])) as Parts
  return { ...harm(all, ConditionDamage, bonus(condition, mode, on)), stacks: true }
}

type Parts = { second: Formula; still?: Formula; use?: Formula }
const harm = (parts: Parts, points: number, times: number) =>
  Object.fromEntries(Object.entries(parts).map(([when, { base, rate }]) => [when, Math.round((base + rate * points) * times)])) as Omit<Harm, 'stacks'>

const bonus = (condition: string, mode: Mode, on: number[]) => hardening(condition, on).reduce((all, id) => all * (1 + everyIn(HARDER[id].percent, mode) / 100), 1)

const hardening = (condition: string, on: number[]) => on.filter((id) => HARDER[id] && (HARDER[id].condition ?? condition) === condition)

/** Which of these change how much a condition hurts: the percentage that they add, or none if it's another formula. */
export const changesOf = (condition: string, mode: Mode, on: number[]): { id: number; percent?: number }[] => [
  ...on.filter((id) => FROM_POWER[id]?.condition === condition || (id === TERROR.trait && condition === 'Fear')).map((id) => ({ id })),
  ...hardening(condition, on).map((id) => ({ id, percent: everyIn(HARDER[id].percent, mode) })),
]
