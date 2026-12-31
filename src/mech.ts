// The attributes of the mechanist's mech, which takes a share of the mechanist's own. No interface code here.

import { hasSpec, type Build, type Profession } from './game.ts'
import { activeTraits, ALL_ATTRIBUTES, cut, type Attribute, type Totals } from './gear.ts'
import { MECHANIST } from './mechanics.ts'

/** Mechanical Genius: what the mech takes of everything except precision. */
const GENIUS = 2291
/** Jade Cannons: critical chance. */
const CANNONS = 2279

/**
 * What each trait says that the mech takes, in the order of its percentages: they have no code, and their text depends on the
 * language. The numbers are the data's own, by mode. A test compares this with the English labels.
 */
export const SHARES: Record<number, Attribute[][]> = {
  [GENIUS]: [ALL_ATTRIBUTES.filter((a) => a !== 'Precision')],
  2266: [['Toughness', 'Vitality']], // Mech Fighter
  2270: [['ConditionDamage'], ['ConditionDuration']], // Conductive Alloys
  2276: [['BoonDuration'], ['Healing']], // Channeling Conduits
  2294: [['Precision']], // Variable Mass Distributor
}

/** At level 80 (English wiki, Jade Mech CJ-1, read on 2026-12-31). It shows 1 of precision while it takes none. */
const BASE: Partial<Record<Attribute, number>> = { Power: 1000, Toughness: 1000, Vitality: 1000 }
const LEAST_PRECISION = 1
/** With no vitality: the page says 15922 with 1000. */
const HEALTH = 5922

/**
 * The most that it reads of each of yours. The wiki's page has the limits of the mech's side, measured in PvE on 2022-03-05:
 * 2250 power, 2500 precision and 1500 of the rest, or half without their "Mech Frame" trait. With the shares of that day,
 * 50 % and 100 %, all of them are these ones, so the shares that came later go over the same limits. Nobody has measured
 * toughness and vitality, which have none here.
 */
export const MOST: Partial<Record<Attribute, number>> = {
  Power: 2500, Precision: 2500, CritDamage: 1500, ConditionDamage: 1500, ConditionDuration: 1500, BoonDuration: 1500, Healing: 1500,
}

/** A number of the mech's, with the traits that raise it over what it always takes. */
export interface MechValue {
  value: number
  by: number[]
}

export interface Mech {
  attributes: Record<Attribute, MechValue>
  health: MechValue
  /** Percentages. */
  critChance: MechValue
  critDamage: MechValue
}

const percents = (profession: Profession, trait: number) =>
  (profession.traits.get(trait)?.facts ?? []).filter((f) => f.type === 'Percent').map((f) => Number(f.percent))

/**
 * The mech with the mechanist's attributes, or undefined without one: underwater it doesn't come. `profession` has the traits
 * as they are in the mode, and `build` can be a view.
 *
 * It reads the finished total, with food, the jade bot core and conversions, and cuts the decimals of each share, as
 * gw2skills.net does (version 9.1.7, read on 2026-12-31). Might is the exception: ArenaNet left out what it gives you, to
 * not count it twice (the wiki's copy of the notes of 2021-11-30). Your own critical chance isn't an attribute, so it stays with you.
 */
export function mechOf(profession: Profession, build: Build, { attributes, might }: Pick<Totals, 'attributes' | 'might'>): Mech | undefined {
  if (!hasSpec(build, MECHANIST) || build.underwater) return undefined
  const traits = activeTraits(profession, build)
  const share = {} as Record<Attribute, { percent: number; by: number[] }>
  // In place of the general share, not on top of it.
  for (const id of [GENIUS, ...traits.filter((t) => t !== GENIUS)]) {
    if (!SHARES[id]) continue
    const numbers = percents(profession, id)
    SHARES[id].forEach((group, i) => { for (const a of group) share[a] = { percent: numbers[i], by: id === GENIUS ? [] : [id] } })
  }
  const all = Object.fromEntries(ALL_ATTRIBUTES.map((a): [Attribute, MechValue] => {
    const { percent, by } = share[a] ?? { percent: 0, by: [] }
    const taken = Math.floor(Math.min(attributes[a] - (might[a] ?? 0), MOST[a] ?? Infinity) * percent / 100)
    return [a, { value: (BASE[a] ?? 0) + taken, by: taken ? by : [] }]
  })) as Mech['attributes']
  if (!all.Precision.value) all.Precision = { value: LEAST_PRECISION, by: [] }

  const cannons = traits.includes(CANNONS) ? percents(profession, CANNONS)[0] : 0
  // Only what goes over 1000 raises it, as in any character of level 80 (ArenaNet's notes of 2021-11-30).
  const fromPrecision = Math.max(1000, all.Precision.value)
  return {
    attributes: all,
    health: { value: HEALTH + all.Vitality.value * 10, by: all.Vitality.by },
    critChance: {
      value: Math.min(100, cut(5 + (fromPrecision - 1000) / 21 + cannons, 2)),
      by: [...(fromPrecision > 1000 ? all.Precision.by : []), ...(cannons ? [CANNONS] : [])],
    },
    critDamage: { value: cut(150 + all.CritDamage.value / 15, 1), by: all.CritDamage.by },
  }
}
