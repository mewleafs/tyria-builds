// Loads the saved game data and holds the rules of a build. No interface code here.

import type { Mode } from './modes.ts'
import type { ApiLegend, ApiPet, ApiRace, ApiSkill, ApiTrait, ApiSpecialization, ProfessionFile } from '../scripts/data/types.ts'

export type Skill = ApiSkill
export type Trait = ApiTrait & { icon: string; tier: number; order: number; slot: string }
export type Pet = ApiPet & { icon: string }
export type Specialization = ApiSpecialization & { icon: string; background: string }

export interface ProfessionSummary {
  id: string
  /** Its number in the game's build codes. */
  code: number
  name: string
  icon_big: string
  /** An official painting of somebody of this profession. */
  art: string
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
  /** The game's build codes name the profession by this number, and skills by their place in `palette`. */
  code: number
  palette: ProfessionFile['palette']
}

/**
 * The version goes in the address because browsers keep each file for ten minutes: without it, right after an update the
 * new code could get the data of before, which may lack what it needs.
 */
export async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${path}?v=${import.meta.env.DATA_VERSION}`)
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`)
  return response.json()
}

export function toProfession({ profession, specializations, traits, skills, legends, pets, races, palette }: ProfessionFile): Profession {
  const byId = <T extends { id: number }>(records: T[]) => new Map(records.map((r) => [r.id, r]))
  // Some of an elementalist's weapon skills don't say their attunement themselves, only in this list.
  const elements = new Map(Object.values(profession.weapons).flatMap((w) => (w.skills as { id: number; attunement?: string }[]).flatMap(({ id, attunement }) => (attunement ? [[id, attunement] as const] : []))))
  return {
    id: profession.id,
    name: profession.name,
    icon: profession.icon_big,
    specializations: byId(specializations as Specialization[]),
    traits: byId(traits as Trait[]),
    skills: byId(skills.map((s) => (!s.attunement && elements.has(s.id) ? { ...s, attunement: elements.get(s.id) } : s))),
    weapons: profession.weapons,
    slotSkills: profession.skills,
    legends: legends ?? [],
    pets: byId((pets ?? []) as Pet[]),
    races: races ?? [],
    code: profession.code,
    palette,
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
  gear: Gear
  /** Where it's for. The numbers change with it, and PvP has its own gear. */
  mode: Mode
  pvp: PvpGear
  /** What the character uses underwater. The fields above are for land; traits and the rest are shared. */
  water: Loadout
  /** Only in the build that `viewOf` gives: its weapons, skills and the rest are the underwater ones. */
  underwater?: true
  /** Only unlocks its own skills. */
  race: string | null
  /** Rangers take two pets. */
  pets: [number | null, number | null]
  /** Amalgams pick their skills F2 to F4. */
  morphs: [number | null, number | null, number | null]
  /** The element of an evoker's familiar. */
  familiar: string | null
  /** The weapon skills picked in place of the usual ones: the values of `VERSIONS`. */
  versions: number[]
}

/** The choices that the game keeps apart for land and water. */
export interface Loadout {
  weapons: Build['weapons']
  skills: Build['skills']
  legends: Build['legends']
  pets: Build['pets']
  sigils: Gear['sigils']
}

/** Elite specializations whose choices go away with them. */
export const AMALGAM = 75
export const EVOKER = 80
export const UNTAMED = 72

/**
 * Weapon skills with another version to pick, which only the ranger's hammer has. Untameds don't pick: theirs change
 * when they unleash themselves.
 */
export const VERSIONS: Record<number, number> = { 69167: 63335, 69262: 63197, 69340: 63131, 69212: 63208 }

export interface Gear {
  /** The stat combination of each piece, by its place in `PIECES` or `WEAPON_PLACES` (src/gear.ts). */
  stats: Record<string, number>
  /** The places with an exotic piece, in the order of `PLACES`. The rest are ascended, or legendary, which is the same. */
  exotic: string[]
  /** Up to six in all. Which piece holds each rune makes no difference. */
  runes: { id: number; count: number }[]
  /** The attribute that each one raises. As with runes, which piece holds each makes no difference. */
  infusions: { id: string; count: number }[]
  /** Two per weapon set: a two-handed weapon holds both, and one-handed weapons hold one each. */
  sigils: [SigilPair, SigilPair]
  relic: number | null
  food: number | null
  /** A sharpening stone, an oil, a crystal or a potion. One of these and one food last at the same time. */
  utility: number | null
  /** The jade bot's, for its vitality. */
  core: number | null
}

/** The gear that PvP uses in place of the character's own. */
export interface PvpGear {
  amulet: number | null
  rune: number | null
  sigils: [SigilPair, SigilPair]
  relic: number | null
}

export type SigilPair = [number | null, number | null]

export const SKILL_SLOTS = ['Heal', 'Utility', 'Utility', 'Utility', 'Elite'] as const

const emptyLoadout = (): Loadout => ({
  weapons: [{ main: null, off: null }, { main: null, off: null }],
  skills: [null, null, null, null, null],
  legends: [null, null],
  pets: [null, null],
  sigils: [[null, null], [null, null]],
})

const { sigils: NO_SIGILS, ...EMPTY_LAND } = emptyLoadout()

export const emptyBuild = (): Build => ({
  specs: [null, null, null],
  ...EMPTY_LAND,
  gear: { stats: {}, exotic: [], runes: [], infusions: [], sigils: NO_SIGILS, relic: null, food: null, utility: null, core: null },
  mode: 'pve',
  pvp: { amulet: null, rune: null, sigils: NO_SIGILS, relic: null },
  water: emptyLoadout(),
  race: null,
  morphs: [null, null, null],
  familiar: null,
  versions: [],
})

const loadoutOf = ({ weapons, skills, legends, pets, gear: { sigils } }: Build): Loadout =>
  ({ weapons, skills, legends, pets, sigils })

const withLoadout = (build: Build, { sigils, ...rest }: Loadout): Build =>
  ({ ...build, ...rest, gear: { ...build.gear, sigils } })

/** The build as the character uses it on land or underwater. `fromView` puts its changes back. */
export const viewOf = (build: Build, underwater: boolean): Build =>
  (underwater ? { ...withLoadout(build, build.water), underwater: true } : build)

export function fromView(build: Build, view: Build): Build {
  if (!view.underwater) return view
  const { underwater: _, ...rest } = view
  return { ...withLoadout(rest, loadoutOf(build)), water: loadoutOf(view) }
}

export const replace = <T,>(list: readonly T[], index: number, value: T) => list.map((item, i) => (i === index ? value : item))

/** Puts a choice in its place. One that was already in another changes places with it. */
export const swapIn = <T,>(list: readonly T[], index: number, value: T) => {
  const from = value === null ? -1 : list.indexOf(value)
  return replace(from < 0 ? list : replace(list, from, list[index]), index, value)
}

/** Elite specializations only fit in the third line. */
export function specOptions(profession: Profession, build: Build, line: number): Specialization[] {
  const taken = build.specs.filter((_, i) => i !== line).map((s) => s?.id)
  return [...profession.specializations.values()].filter((s) => (!s.elite || line === 2) && !taken.includes(s.id))
}

/** One that is in another line moves here with its traits, and the one that was here takes its place if it fits. */
export function setSpec(profession: Profession, build: Build, line: number, id: number | null): Build {
  const from = id === null ? -1 : build.specs.findIndex((s, i) => i !== line && s?.id === id)
  const spec: SpecLine | null = id === null ? null : build.specs[from] ?? { id, traits: [null, null, null] }
  const current = build.specs[line]
  const fits = current && (from === 2 || !profession.specializations.get(current.id)?.elite)
  const others = from < 0 ? build.specs : replace(build.specs, from, fits ? current : null)
  const next = { ...build, specs: replace(others, line, spec) as Build['specs'] }
  // Without its elite specialization, a skill or legend can't be used.
  const usable = (skill?: Skill) => skill && isUnlocked(skill, next)
  const keep = <T extends Pick<Loadout, 'skills' | 'legends'>>(loadout: T): T => ({
    ...loadout,
    skills: loadout.skills.map((s) => (s !== null && usable(profession.skills.get(s)) ? s : null)),
    legends: loadout.legends.map((id) => {
      const legend = profession.legends.find((l) => l.id === id)
      return legend && usable(profession.skills.get(legend.swap)) ? id : null
    }) as Build['legends'],
  })
  return {
    ...keep(next),
    water: keep(next.water),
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
  return [...profession.slotSkills.map((s) => s.id), ...(build.mode === 'pvp' ? [] : raceSkills(profession, build.race))]
    .map((id) => profession.skills.get(id)!)
    .filter((skill) => skill.slot === SKILL_SLOTS[slot] && !taken.includes(skill.id) && isUnlocked(skill, build)
      && !(build.underwater && isLandOnly(skill)))
}

/** The rest work underwater, or only there. */
export const isLandOnly = (skill: Skill) => ((skill.flags ?? []) as string[]).includes('NoUnderwater')

const raceSkills = (profession: Profession, race: string | null) =>
  profession.races.find((r) => r.id === race)?.skills ?? []

/** Changing race takes away the old one's skills. */
export function setRace(profession: Profession, build: Build, race: string | null): Build {
  const lost = raceSkills(profession, build.race).filter((id) => !raceSkills(profession, race).includes(id))
  const keep = (skills: Build['skills']) => skills.map((id) => (id !== null && lost.includes(id) ? null : id))
  return { ...build, race, skills: keep(build.skills), water: { ...build.water, skills: keep(build.water.skills) } }
}

export const setSkill = (build: Build, slot: number, id: number | null): Build =>
  ({ ...build, skills: swapIn(build.skills, slot, id) })

export function legendOptions(profession: Profession, build: Build, slot: number): ApiLegend[] {
  return profession.legends.filter(
    (l) => {
      const swap = profession.skills.get(l.swap)!
      return l.id !== build.legends[1 - slot] && isUnlocked(swap, build) && !(build.underwater && isLandOnly(swap))
    },
  )
}

export const setLegend = (build: Build, slot: number, id: string | null): Build =>
  ({ ...build, legends: swapIn(build.legends, slot, id) as Build['legends'] })

/** Weapons for one hand; a two-handed one counts as the main hand's. The spear works on land and underwater. */
export function weaponOptions(profession: Profession, hand: 'main' | 'off', underwater = false): string[] {
  return Object.entries(profession.weapons)
    .filter(([id, { flags, skills }]) => {
      const has = (flag: string) => (flags as string[]).includes(flag)
      if (underwater) {
        // The data gives elementalists and engineers no underwater skills for the spear.
        return hand === 'main' && has('Aquatic') && skills.some((s) => !isLandOnly(profession.skills.get(s.id)!))
      }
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
  if (hand === 'off' && id && isTwoHanded(profession, next.main)) next.main = null
  return { ...build, weapons: replace(build.weapons, set, next) as Build['weapons'] }
}

/** What a trait puts in a skill's place, by the skill that goes away: the traits' own texts say so. */
export const BY_TRAIT: Record<number, { trait: number; skill: number }> = {
  9194: { trait: 587, skill: 53482 }, // Mighty Blow, with Glacial Heart
  10709: { trait: 801, skill: 51647 }, // Feast of Corruption, with Lingering Curse
  10554: { trait: 905, skill: 18504 }, // Life Blast, with Dhuumfire
  10690: { trait: 905, skill: 24287 }, // The same underwater, Plague Blast
  44663: { trait: 2123, skill: 54870 }, // Desert Shroud, with Herald of Sorrow
}

/** The skill that this build has instead of that one, or the same. */
export const withTraits = (build: Build, id: number): number => {
  const other = BY_TRAIT[id]
  return other && hasTrait(build, other.trait) ? other.skill : id
}

/** Both versions of a weapon skill, the usual one first. Nothing if this build doesn't pick between them. */
export function versionsOf(profession: Profession, build: Build, skill: Skill | null): Skill[] | undefined {
  const other = skill && profession.skills.get(VERSIONS[skill.id])
  return other && !hasSpec(build, UNTAMED) ? [skill, other] : undefined
}

export const setVersion = (build: Build, [usual, other]: Skill[], id: number): Build => {
  const rest = build.versions.filter((v) => v !== other.id)
  return { ...build, versions: id === usual.id ? rest : [...rest, id].sort((a, b) => a - b) }
}

/**
 * The five skills of a weapon set; null where no weapon gives one. A weaver has two attunements: the
 * main hand's gives skills 1 and 2, the off hand's 4 and 5, and the third belongs to the pair.
 */
export function weaponSkills(
  profession: Profession, { main, off }: WeaponSet, attunement?: string, offAttunement = attunement, underwater = false,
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
        : !s.dual_attunement) && (weapon !== 'Spear' || isLandOnly(s) !== underwater))
    // The data also lists what a skill turns into, and copies for other cases: the first one is the original.
    const after = new Set(candidates.map((s) => s.flip_skill))
    return candidates.filter((s) => !after.has(s.id)).sort((a, b) => a.id - b.id)[0] ?? null
  })
}
