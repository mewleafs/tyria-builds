// What is being played, and the check of a build that comes from a link. No interface code here.

import {
  emptyBuild, setRace, setSpec, skillOptions, toggleTrait, viewOf, fromView, setSkill, weaponOptions, setWeapon,
  legendOptions, setLegend, isTwoHanded, VERSIONS, type Build, type Profession,
} from './game.ts'
import { addCount, addRune, INFUSION_LIMIT, INFUSIONS, PLACES, setCount, setExotic, setInfusions, setRuneCount, setSigil } from './gear.ts'
import { setPvp, setPvpSigil, type AllGear } from './pvp.ts'
import { legendName } from './words.ts'
import { choiceOptions, petOptions, setChoice, setPet } from './mechanics.ts'

/** What is in use right now. It doesn't belong to the build, so links don't carry it. */
export interface Play {
  underwater: boolean
  set: number
  legend: number
  pet: number
  /** The attunement of each hand. Only weavers can have two different ones. */
  attunements: [main: string, off: string]
  /** The skill set that replaces the bar: a kit, a shroud… */
  form: string | null
  /** How far along its chain each skill is, by the ID of the first one. The ones on their first step may be missing. */
  steps: Record<number, number>
  boons: Record<string, number>
  /** The situations that are on, by their key in src/situations.ts. */
  situations: string[]
}

export const newPlay = (): Play => ({
  underwater: false, set: 0, legend: 0, pet: 0, attunements: ['Fire', 'Fire'], form: null, steps: {}, boons: {}, situations: [],
})

type Loose = Record<string, any>

/**
 * Rebuilds a build from a link choice by choice, so that whatever a game update removed, or damaged data,
 * comes back empty instead of breaking the page.
 */
export function restore(profession: Profession, gear: AllGear, stored: unknown): Build {
  let build = emptyBuild()
  if (!stored || typeof stored !== 'object') return build
  const old = stored as Loose
  if (['pvp', 'wvw'].includes(old.mode)) build = { ...build, mode: old.mode }
  const list = (value: unknown): any[] => (Array.isArray(value) ? value : [])

  list(old.specs).slice(0, 3).forEach((line: Loose | null, i) => {
    const spec = line && profession.specializations.get(line.id)
    if (!spec || (spec.elite && i !== 2) || build.specs.some((s) => s?.id === spec.id)) return
    build = setSpec(profession, build, i, spec.id)
    // Packed links say the place of each trait in its tier, from 1.
    const traits = line.choices ? list(line.choices).map((n, tier) => spec.major_traits[tier * 3 + n - 1]) : list(line.traits)
    traits.slice(0, 3).forEach((trait, tier) => {
      if (spec.major_traits.slice(tier * 3, tier * 3 + 3).includes(trait)) build = toggleTrait(build, i, tier, trait)
    })
  })
  if (profession.races.some((r) => r.id === old.race) || (!profession.races.length && typeof old.race === 'string')) {
    build = setRace(profession, build, old.race)
  }

  for (const underwater of [false, true]) {
    const from: Loose = underwater ? old.water ?? {} : { ...old, sigils: old.gear?.sigils }
    let view = viewOf(build, underwater)
    list(from.weapons).slice(0, 2).forEach((set: Loose | null, i) => {
      if (weaponOptions(profession, 'main', underwater).includes(set?.main)) view = setWeapon(profession, view, i, 'main', set!.main)
      const free = !isTwoHanded(profession, view.weapons[i].main)
      if (free && weaponOptions(profession, 'off', underwater).includes(set?.off)) view = setWeapon(profession, view, i, 'off', set!.off)
    })
    list(from.skills).slice(0, 5).forEach((id, slot) => {
      if (skillOptions(profession, view, slot).some((s) => s.id === id)) view = setSkill(view, slot, id)
    })
    list(from.legends).slice(0, 2).forEach((id, slot) => {
      if (legendOptions(profession, view, slot).some((l) => l.id === id)) view = setLegend(view, slot, id)
    })
    list(from.pets).slice(0, 2).forEach((id, slot) => {
      if (petOptions(profession, view, slot).some((p) => p.id === id)) view = setPet(view, slot, id)
    })
    list(from.sigils).slice(0, 2).forEach((pair, set) => list(pair).slice(0, 2).forEach((id, i) => {
      if (gear.sigils.some((s) => s.id === id)) view = setSigil(view, set, i, id)
    }))
    build = fromView(build, view)
  }

  list(old.morphs).slice(0, 3).forEach((id, slot) => {
    const choice = { kind: 'morph', slot } as const
    if (choiceOptions(profession, build, choice).some((o) => o.value === id && o.skill)) build = setChoice(build, choice, id)
  })
  if (['Fire', 'Water', 'Air', 'Earth'].includes(old.familiar)) build = { ...build, familiar: old.familiar }

  build = { ...build, versions: Object.values(VERSIONS).filter((id) => profession.skills.has(id) && list(old.versions).includes(id)).sort((a, b) => a - b) }

  const stats = Object.fromEntries(Object.entries((old.gear?.stats ?? {}) as Record<string, number>)
    .filter(([place, id]) => PLACES.includes(place) && gear.stats.some((s) => s.id === id)))
  const valid = (options: { id: number }[] | undefined, id: unknown) => options?.find((o) => o.id === id)?.id ?? null
  build = { ...build, gear: {
    ...build.gear, stats, relic: valid(gear.relics, old.gear?.relic), food: valid(gear.food, old.gear?.food), utility: valid(gear.utility, old.gear?.utility),
    core: valid(gear.cores, old.gear?.core),
  } }
  for (const { id, count } of list(old.gear?.runes).filter(Boolean)) {
    if (gear.runes.some((r) => r.id === id)) build = setRuneCount(addRune(build, id), id, Number(count) || 1)
  }

  build = setExotic(build, list(old.gear?.exotic), true)
  for (const { id, count } of list(old.gear?.infusions).filter(Boolean)) {
    if (!INFUSIONS.includes(id)) continue
    build = setInfusions(build, setCount(addCount(build.gear.infusions, id, INFUSION_LIMIT), id, Number(count) || 1, INFUSION_LIMIT))
  }

  const { amulet, rune, relic: pvpRelic, sigils } = (old.pvp ?? {}) as Loose
  build = setPvp(build, {
    amulet: valid(gear.pvp?.amulets, amulet), rune: valid(gear.pvp?.runes, rune), relic: valid(gear.pvp?.relics, pvpRelic),
  })
  list(sigils).slice(0, 2).forEach((pair, set) => list(pair).slice(0, 2).forEach((id, i) => {
    build = setPvpSigil(build, set, i, valid(gear.pvp?.sigils, id))
  }))
  return build
}

/** The skills and legends that changing the mode, race or specializations took away, on land or underwater. */
export function takenAway(profession: Profession, before: Build, after: Build): string[] {
  if (before.mode === after.mode && before.race === after.race && before.specs === after.specs) return []
  const gone = <T,>(of: (loadout: Pick<Build, 'skills' | 'legends'>) => (T | null)[]) => {
    const left = [...of(after), ...of(after.water)]
    return [...new Set([...of(before), ...of(before.water)])].filter((id): id is T => id !== null && !left.includes(id))
  }
  return [
    ...gone((l) => l.skills).map((id) => profession.skills.get(id)!.name),
    ...gone((l) => l.legends).map((id) => legendName(profession.skills.get(profession.legends.find((l) => l.id === id)!.swap)!.name)),
  ]
}
