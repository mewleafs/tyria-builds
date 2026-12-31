// Which expansions a build needs, and what asks for each one. No interface code here.

import { hasSpec, viewOf, type Build, type Profession } from './game.ts'
import { ARMOUR, BREATHER, TRINKETS, weaponPieces } from './gear.ts'
import { t } from './i18n.ts'
import type { AllGear } from './pvp.ts'
import { either, listed, petName, statName, weapon } from './words.ts'

export const EXPANSIONS = ['HoT', 'PoF', 'EoD', 'SotO', 'JW', 'VoE'] as const
export type Expansion = (typeof EXPANSIONS)[number]

/** public/data/needs.json, by ID, which `npm run data` reads from the English wiki. Any of the ones listed is enough. What needs none isn't there. */
export interface NeedsFile {
  relics: Record<string, Expansion[]>
  pets: Record<string, Expansion[]>
  /** Only for gear that isn't legendary, which has every combination. */
  stats: Record<string, Expansion[]>
}

/** Their names are the same in Spanish. */
export const EXPANSION_NAMES: Record<Expansion, string> = {
  HoT: 'Heart of Thorns', PoF: 'Path of Fire', EoD: 'End of Dragons', SotO: 'Secrets of the Obscure', JW: 'Janthir Wilds', VoE: 'Visions of Eternity',
}

export interface Need {
  /** Any of them is enough. */
  any: Expansion[]
  /** What asks for it. */
  by: string[]
}

export interface Needs {
  needs: Need[]
  /** Combinations of attributes of an expansion that the rest of the build doesn't need: legendary gear has them all. */
  stats: Need[]
}

// The rules below are from the English wiki, read on 2026-12-30.

/** The expansions with elite specializations, in the order of each profession's. */
const WITH_ELITES: Expansion[] = ['HoT', 'PoF', 'EoD', 'VoE']
/** The revenant came with the first three, and any of them unlocks it. */
const WITH_REVENANT: Expansion[] = ['HoT', 'PoF', 'EoD']
/** The weapon that each profession got with Expanded Weapon Proficiency, in every hand that it takes. */
export const NEW_WEAPONS: Record<string, string> = {
  Elementalist: 'Pistol', Engineer: 'Shortbow', Guardian: 'Pistol', Mesmer: 'Rifle', Necromancer: 'Sword', Ranger: 'Mace', Revenant: 'Scepter',
  Thief: 'Axe', Warrior: 'Staff',
}
/** The API gives the whole weapon to the specialization, or to none, and here only one hand is its own. */
const ONE_HAND: Record<string, { weapon: string; hand: 'main' | 'off'; spec: number }> = {
  Ranger: { weapon: 'Dagger', hand: 'main', spec: 55 }, Guardian: { weapon: 'Sword', hand: 'off', spec: 65 },
}

export function expansionOf(profession: Profession, spec: number): Expansion | undefined {
  const elites = [...profession.specializations.values()].filter((s) => s.elite).map((s) => s.id).sort((a, b) => a - b)
  return WITH_ELITES[elites.indexOf(spec)]
}

/** The elite specialization that brought a weapon for that hand. */
function eliteOf(profession: Profession, id: string, hand: 'main' | 'off'): number | undefined {
  const own = ONE_HAND[profession.id]
  if (own?.weapon === id) return own.hand === hand ? own.spec : undefined
  return profession.weapons[id].specialization as number | undefined
}

export function needsOf(profession: Profession, build: Build, gear: AllGear, file: NeedsFile): Needs {
  const found: Need[] = []
  const add = (list: Need[], any: Expansion[] | undefined, by: string) => {
    if (!any?.length) return
    const old = list.find((n) => n.any.join() === any.join())
    if (!old) list.push({ any, by: [by] })
    else if (!old.by.includes(by)) old.by.push(by)
  }

  for (const line of build.specs) {
    const spec = profession.specializations.get(line?.id ?? 0)
    if (spec?.elite) add(found, [expansionOf(profession, spec.id)!], spec.name)
  }
  for (const set of build.weapons) {
    for (const hand of ['main', 'off'] as const) {
      const id = set[hand]
      if (!id) continue
      const spec = eliteOf(profession, id, hand)
      if (id === 'Spear') add(found, ['JW'], t(`${weapon(id)} en tierra`, `${weapon(id)} on land`))
      else if (NEW_WEAPONS[profession.id] === id) add(found, ['SotO'], weapon(id))
      else if (spec && !hasSpec(build, spec)) {
        const { name } = profession.specializations.get(spec)!
        add(found, ['SotO'], t(`${weapon(id)} sin ser ${name.toLowerCase()}`, `${weapon(id)} without ${name}`))
      }
    }
  }
  const inPvp = build.mode === 'pvp'
  // PvP has no underwater combat, and gives every relic.
  for (const id of new Set([...build.pets, ...(inPvp ? [] : build.water.pets)])) {
    if (id !== null) add(found, file.pets[id], petName(profession.pets.get(id)!.name))
  }
  const relic = !inPvp && gear.relics.find((r) => r.id === build.gear.relic)
  if (relic) add(found, file.relics[relic.id], relic.name)
  if (profession.id === 'Revenant') add(found, WITH_REVENANT, profession.name)

  // One that is needed anyway also serves for what takes any of several.
  const sure = new Set(found.flatMap((n) => (n.any.length === 1 ? n.any : [])))
  const needs = found.filter((n) => n.any.length === 1)
  for (const { any, by } of found.filter((n) => n.any.length > 1)) {
    const known = needs.find((n) => any.includes(n.any[0]) && sure.has(n.any[0]))
    if (known) known.by.push(...by)
    else needs.push({ any, by })
  }
  const order = (n: Need) => (n.any.length > 1 ? EXPANSIONS.length : EXPANSIONS.indexOf(n.any[0]))
  needs.sort((a, b) => order(a) - order(b))

  const stats: Need[] = []
  if (!inPvp) {
    const places = [
      ...ARMOUR, BREATHER, ...TRINKETS,
      ...[false, true].flatMap((underwater) => [0, 1].flatMap((set) => weaponPieces(profession, viewOf(build, underwater), set))),
    ].map((p) => p.place)
    for (const place of places) {
      const stat = gear.stats.find((s) => s.id === build.gear.stats[place])
      const any = stat && file.stats[stat.id]
      if (any && !any.some((e) => sure.has(e))) add(stats, any, statName(stat.name))
    }
  }
  return { needs, stats }
}

/** With something chosen: that an empty build needs none says nothing. */
export const saysNeeds = (build: Build, { needs, stats }: Needs) => needs.length > 0 || stats.length > 0 || isStarted(build)

const isStarted = ({ specs, weapons, skills, legends }: Build) =>
  specs.some(Boolean) || weapons.some(({ main, off }) => main || off) || skills.some((id) => id !== null) || legends.some(Boolean)

export const nameOf = ({ any }: Need) => either(any.map((e) => EXPANSION_NAMES[e]))

/** "End of Dragons", or how many when there is more than one: the names are long. */
export function shortNeeds({ needs }: Needs): string {
  if (!needs.length) return t('Sin expansiones', 'No expansions')
  if (needs.length > 1) return t(`Necesita ${needs.length} expansiones`, `Needs ${needs.length} expansions`)
  return needs[0].any.length > 1 ? t('Necesita una expansión', 'Needs an expansion') : t(`Necesita ${nameOf(needs[0])}`, `Needs ${nameOf(needs[0])}`)
}

/** With every name, for the clean view. */
export const longNeeds = ({ needs }: Needs) =>
  (needs.length ? t(`Necesita ${listed(needs.map(nameOf))}`, `Needs ${listed(needs.map(nameOf))}`) : t('Sin expansiones', 'No expansions'))
