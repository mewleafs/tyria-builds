// Loads the saved game data and holds the rules of a build. No interface code here.

import type { ApiLegend, ApiPet, ApiRace, ApiSkill, ApiTrait, ApiSpecialization, ProfessionFile } from '../scripts/data/types.ts'

export type Skill = ApiSkill
export type Trait = ApiTrait & { icon: string; tier: number; order: number; slot: string }
export type Pet = ApiPet & { icon: string }
export type Specialization = ApiSpecialization & { icon: string; background: string }

export interface ProfessionSummary {
  id: string
  name: string
  icon_big: string
}

export interface Profession {
  id: string
  name: string
  icon: string
  specializations: Map<number, Specialization>
  traits: Map<number, Trait>
  skills: Map<number, Skill>
  weapons: ProfessionFile['profession']['weapons']
  slotSkills: ProfessionFile['profession']['skills']
  legends: ApiLegend[]
  pets: Map<number, Pet>
  races: ApiRace[]
}

export async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${path}`)
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`)
  return response.json()
}

export function toProfession({ profession, specializations, traits, skills, legends, pets, races }: ProfessionFile): Profession {
  const byId = <T extends { id: number }>(records: T[]) => new Map(records.map((r) => [r.id, r]))
  return {
    id: profession.id,
    name: profession.name,
    icon: profession.icon_big,
    specializations: byId(specializations as Specialization[]),
    traits: byId(traits as Trait[]),
    skills: byId(skills),
    weapons: profession.weapons,
    slotSkills: profession.skills,
    legends: legends ?? [],
    pets: byId((pets ?? []) as Pet[]),
    races: races ?? [],
  }
}

export interface SpecLine {
  id: number
  /** The chosen major trait of each tier. */
  traits: [number | null, number | null, number | null]
}

export interface WeaponSet {
  main: string | null
  off: string | null
}

export interface Build {
  specs: [SpecLine | null, SpecLine | null, SpecLine | null]
  weapons: [WeaponSet, WeaponSet]
  /** Healing, three utilities and elite. */
  skills: (number | null)[]
  /** Revenants pick two legends, which bring their own skills. */
  legends: [string | null, string | null]
  /** Only unlocks its own skills. */
  race: string | null
  /** Rangers take two pets. */
  pets: [number | null, number | null]
  /** Amalgams pick their skills F2 to F4. */
  morphs: [number | null, number | null, number | null]
  /** The element of an evoker's familiar. */
  familiar: string | null
}

/** Elite specializations whose choices go away with them. */
export const AMALGAM = 75
export const EVOKER = 80

export const SKILL_SLOTS = ['Heal', 'Utility', 'Utility', 'Utility', 'Elite'] as const

export const emptyBuild = (): Build => ({
  specs: [null, null, null],
  weapons: [{ main: null, off: null }, { main: null, off: null }],
  skills: [null, null, null, null, null],
  legends: [null, null],
  race: null,
  pets: [null, null],
  morphs: [null, null, null],
  familiar: null,
})

export const replace = <T,>(list: readonly T[], index: number, value: T) => list.map((item, i) => (i === index ? value : item))

/** Elite specializations only fit in the third line. */
export function specOptions(profession: Profession, build: Build, line: number): Specialization[] {
  const taken = build.specs.filter((_, i) => i !== line).map((s) => s?.id)
  return [...profession.specializations.values()].filter((s) => (!s.elite || line === 2) && !taken.includes(s.id))
}

export function setSpec(profession: Profession, build: Build, line: number, id: number | null): Build {
  const spec: SpecLine | null = id === null ? null : { id, traits: [null, null, null] }
  const next = { ...build, specs: replace(build.specs, line, spec) as Build['specs'] }
  // Without its elite specialization, a skill or legend can't be used.
  const usable = (skill?: Skill) => skill && isUnlocked(skill, next)
  return {
    ...next,
    skills: next.skills.map((s) => (s !== null && usable(profession.skills.get(s)) ? s : null)),
    legends: next.legends.map((id) => {
      const legend = profession.legends.find((l) => l.id === id)
      return legend && usable(profession.skills.get(legend.swap)) ? id : null
    }) as Build['legends'],
    morphs: hasSpec(next, AMALGAM) ? next.morphs : [null, null, null],
    familiar: hasSpec(next, EVOKER) ? next.familiar : null,
  }
}

export const hasSpec = (build: Build, id: number) => build.specs.some((s) => s?.id === id)
export const hasTrait = (build: Build, id: number) => build.specs.some((s) => s?.traits.includes(id))

/** Picks a trait, or clears it when it was already picked. */
export function toggleTrait(build: Build, line: number, tier: number, trait: number): Build {
  const spec = build.specs[line]
  if (!spec) return build
  const traits = replace(spec.traits, tier, spec.traits[tier] === trait ? null : trait) as SpecLine['traits']
  return { ...build, specs: replace(build.specs, line, { ...spec, traits }) as Build['specs'] }
}

export function isUnlocked(skill: Skill, build: Build): boolean {
  return !skill.specialization || hasSpec(build, skill.specialization as number)
}

export function skillOptions(profession: Profession, build: Build, slot: number): Skill[] {
  const taken = build.skills.filter((_, i) => i !== slot)
  return [...profession.slotSkills.map((s) => s.id), ...raceSkills(profession, build.race)]
    .map((id) => profession.skills.get(id)!)
    .filter((skill) => skill.slot === SKILL_SLOTS[slot] && !taken.includes(skill.id) && isUnlocked(skill, build))
}

const raceSkills = (profession: Profession, race: string | null) =>
  profession.races.find((r) => r.id === race)?.skills ?? []

/** Changing race takes away the old one's skills. */
export function setRace(profession: Profession, build: Build, race: string | null): Build {
  const lost = raceSkills(profession, build.race).filter((id) => !raceSkills(profession, race).includes(id))
  return { ...build, race, skills: build.skills.map((id) => (id !== null && lost.includes(id) ? null : id)) }
}

export const setSkill = (build: Build, slot: number, id: number | null): Build =>
  ({ ...build, skills: replace(build.skills, slot, id) })

export function legendOptions(profession: Profession, build: Build, slot: number): ApiLegend[] {
  return profession.legends.filter(
    (l) => l.id !== build.legends[1 - slot] && isUnlocked(profession.skills.get(l.swap)!, build),
  )
}

export const setLegend = (build: Build, slot: number, id: string | null): Build =>
  ({ ...build, legends: replace(build.legends, slot, id) as Build['legends'] })

/** Weapons used on land. The spear works in both places. */
export function weaponOptions(profession: Profession, hand: 'main' | 'off'): string[] {
  return Object.entries(profession.weapons)
    .filter(([id, { flags }]) => {
      const has = (flag: string) => (flags as string[]).includes(flag)
      if (has('Aquatic') && id !== 'Spear') return false
      return hand === 'off' ? has('Offhand') : has('Mainhand') || has('TwoHand')
    })
    .map(([id]) => id)
}

export const isTwoHanded = (profession: Profession, weapon: string | null) =>
  weapon !== null && (profession.weapons[weapon].flags as string[]).includes('TwoHand')

export function setWeapon(profession: Profession, build: Build, set: number, hand: 'main' | 'off', id: string | null): Build {
  const next = { ...build.weapons[set], [hand]: id }
  if (hand === 'main' && isTwoHanded(profession, id)) next.off = null
  return { ...build, weapons: replace(build.weapons, set, next) as Build['weapons'] }
}

/**
 * The five skills of a weapon set; null where no weapon gives one. A weaver has two attunements: the
 * main hand's gives skills 1 and 2, the off hand's 4 and 5, and the third belongs to the pair.
 */
export function weaponSkills(
  profession: Profession, { main, off }: WeaponSet, attunement?: string, offAttunement = attunement,
): (Skill | null)[] {
  return [1, 2, 3, 4, 5].map((n) => {
    // A main-hand weapon gives skills 1 to 3; the off-hand gives 4 and 5.
    const weapon = n <= 3 || isTwoHanded(profession, main) ? main : off
    if (!weapon) return null
    const current = n <= 3 ? attunement : offAttunement
    const dual = n === 3 && attunement !== offAttunement
    const candidates = profession.weapons[weapon].skills
      .filter((s) => {
        const { offhand, attunement: element } = s as { offhand?: string; attunement?: string }
        return s.slot === `Weapon_${n}` && (!element || dual || element === current) && (!offhand || offhand === (off ?? 'Nothing'))
      })
      .map((s) => profession.skills.get(s.id)!)
      .filter((s) => (dual
        ? [s.attunement, s.dual_attunement].sort().join() === [attunement, offAttunement].sort().join()
        : !s.dual_attunement) && (weapon !== 'Spear' || (s.flags as string[]).includes('NoUnderwater')))
    // The data also lists what a skill turns into, and copies for other cases: the first one is the original.
    const after = new Set(candidates.map((s) => s.flip_skill))
    return candidates.filter((s) => !after.has(s.id)).sort((a, b) => a.id - b.id)[0] ?? null
  })
}

/** Attributes at level 80 before any gear. */
export function baseAttributes(professionId: string): { name: string; value: string }[] {
  const health = ['Warrior', 'Necromancer'].includes(professionId) ? 19212
    : ['Guardian', 'Thief', 'Elementalist'].includes(professionId) ? 11645 : 15922
  const number = (n: number) => n.toLocaleString('es', { useGrouping: 'always' } as Intl.NumberFormatOptions)
  return [
    { name: 'Potencia', value: number(1000) },
    { name: 'Precisión', value: number(1000) },
    { name: 'Dureza', value: number(1000) },
    { name: 'Vitalidad', value: number(1000) },
    { name: 'Ferocidad', value: '0' },
    { name: 'Daño de condición', value: '0' },
    { name: 'Pericia', value: '0' },
    { name: 'Concentración', value: '0' },
    { name: 'Poder de curación', value: '0' },
    { name: 'Salud', value: number(health) },
    { name: 'Probabilidad de crítico', value: '5 %' },
    { name: 'Daño crítico', value: '150 %' },
  ]
}
