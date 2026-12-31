// What each profession adds to its bar: the F keys, and the skill sets that replace the weapon skills.
// The game's data doesn't say which skill goes on which key for every specialization, so the IDs are
// here. They were checked against the data and the English wiki on 2026-12-28. No interface code.

import {
  AMALGAM, EVOKER, hasSpec, hasTrait, isLandOnly, replace, swapIn, UNTAMED, VERSIONS, weaponSkills, withTraits, type Build, type Pet, type Profession, type Skill,
} from './game.ts'
import { t } from './i18n.ts'
import { wikiSkills } from './wiki-skills.ts'
import { attunement as elementName, byName, petName, weapon as weaponName } from './words.ts'

/** The skills that attune, with their element. */
export const ATTUNE_SKILLS: Record<number, string> = { 5492: 'Fire', 5493: 'Water', 5494: 'Air', 5495: 'Earth' }

/** A skill on one of the profession's own keys. */
export interface KeySkill {
  key: string
  skill: Skill | null
  /** Where the skill comes from, when the key alone doesn't tell: its weapon or its pet. */
  from?: string
  /** What is missing to have a skill here. */
  empty?: string
  /** The player picks this one. */
  choice?: { kind: 'morph' | 'familiar'; slot: number }
}

/** Skills that take the place of others for a while, such as a kit or a shroud. */
export interface SkillSet {
  id: string
  name: string
  rows: SetRow[]
  /** It takes the place of the healing, utility and elite skills instead. */
  slots?: true
}

export interface SetRow {
  label?: string
  /** The keys, when they aren't the weapon skills' 1 to 5. */
  keys?: string[]
  /** Null leaves a gap, so that the rest stay under their key. */
  skills: (Skill | null)[]
}

export interface Mechanics {
  keys: KeySkill[]
  sets: SkillSet[]
}

export const WEAVER = 56
const TEMPEST = 48
const CATALYST = 67
const SCRAPPER = 43, HOLOSMITH = 57
export const MECHANIST = 70
const DRAGONHUNTER = 27, FIREBRAND = 62, WILLBENDER = 65, LUMINARY = 81
const CHRONOMANCER = 40, MIRAGE = 59, VIRTUOSO = 66, TROUBADOUR = 73
const REAPER = 34, SCOURGE = 60, HARBINGER = 64, RITUALIST = 76
const DRUID = 5, SOULBEAST = 55, GALESHOT = 78
const HERALD = 52, RENEGADE = 63, VINDICATOR = 69, CONDUIT = 79
const DAREDEVIL = 7, DEADEYE = 58, SPECTER = 71, ANTIQUARY = 77
const BERSERKER = 18, SPELLBREAKER = 61, BLADESWORN = 68, PARAGON = 74

type Rules = (profession: Profession, build: Build, attunement: string) => Mechanics

export const mechanics: Rules = (profession, build, attunement) => {
  const own = RULES[profession.id](profession, build, attunement)
  const sets = [...own.sets, ...chosenSets(profession, build)]
  if (!build.underwater) return { ...own, sets }
  const blocked = own.keys.filter(({ skill }) => skill && isLandOnly(skill))
  const usable = (skill: Skill | null) => (skill && !isLandOnly(skill) ? skill : null)
  return {
    ...own,
    keys: own.keys.map((k) => (blocked.includes(k) ? { key: k.key, skill: null, empty: t('No funciona bajo el agua', "Doesn't work underwater") } : k)),
    sets: sets
      .filter(({ id }) => !blocked.some(({ skill }) => String(skill!.id) === id))
      .map((set) => ({ ...set, rows: set.rows.map((row) => ({ ...row, skills: row.skills.map(usable) })).filter((row) => row.skills.some(Boolean)) }))
      .filter(({ rows }) => rows.length),
  }
}

/** The build with only what is in use: one weapon set, one legend and one pet. */
export const inUse = (build: Build, { set, legend, pet }: { set: number; legend: number; pet: number }): Build => ({
  ...build,
  weapons: [build.weapons[set], { main: null, off: null }],
  legends: [build.legends[legend], null],
  pets: [build.pets[pet], null],
})

// Helpers

const byIds = (profession: Profession, ids: (number | null)[]) =>
  ids.map((id) => (id === null ? null : profession.skills.get(id) ?? null))

const keysFrom = (profession: Profession, ids: number[], first = 1): KeySkill[] =>
  byIds(profession, ids).map((skill, i) => ({ key: `F${first + i}`, skill }))

/** The set that a skill opens, under that skill's name. */
const openedBy = (profession: Profession, opener: number, ...rows: (number | null)[][]): SkillSet => ({
  id: String(opener),
  name: profession.skills.get(opener)!.name,
  rows: rows.map((ids) => ({ skills: byIds(profession, ids) })),
})

/** The same, for skills that only the wiki has. */
const openedInWiki = (profession: Profession, opener: number): SkillSet =>
  ({ id: String(opener), name: profession.skills.get(opener)!.name, rows: [{ skills: wikiSkills(opener) }] })

const mainWeapons = (build: Build) => [...new Set(build.weapons.flatMap((w) => w.main ?? []))]

/** The one of these skills that goes with each chosen weapon, for land or for water. */
const perWeapon = (profession: Profession, build: Build, ids: number[]): SetRow[] =>
  mainWeapons(build).flatMap((weapon) => {
    const skill = ids
      .map((id) => profession.skills.get(id)!)
      .find((s) => s.weapon_type === weapon && isLandOnly(s) !== Boolean(build.underwater))
    return skill ? [{ label: weaponName(weapon), skills: [skill] }] : []
  })

const skillsOfTrait = (profession: Profession, trait: number) => profession.traits.get(trait)!.skills!.map((s) => s.id)

/** Short states that change the weapon skills. They have no key of their own: something else in the game brings them. */
const stateSet = (id: 'ambush' | 'stealth', rows: SetRow[]): SkillSet[] =>
  (rows.length ? [{ id, name: id === 'ambush' ? t('Emboscada', 'Ambush') : t('Sigilo', 'Stealth'), rows }] : [])

/** Daredevils and vindicators change what dodging does with a trait. */
const dodge = (profession: Profession, build: Build, skills: Record<number, number>): KeySkill[] =>
  Object.entries(skills)
    .filter(([trait]) => hasTrait(build, Number(trait)))
    .map(([, id]) => ({ key: t('Esquiva', 'Dodge'), skill: profession.skills.get(id)! }))

// Each profession

const guardian: Rules = (profession, build) => {
  const virtues = hasSpec(build, DRAGONHUNTER) ? [29887, 30783, 30029]
    : hasSpec(build, FIREBRAND) ? [44364, 41780, 42259]
    : hasSpec(build, WILLBENDER) ? [62668, 62603, 62648]
    : hasSpec(build, LUMINARY) ? [78837, 78604, 78358, 77073]
    : [9115, 9120, 9118]
  return {
    keys: keysFrom(profession, virtues),
    sets: hasSpec(build, LUMINARY)
      ? [openedBy(profession, 77073, [76982, 77339, 76708, 76924, 77197])]
      : hasSpec(build, FIREBRAND) ? virtues.map((tome) => openedInWiki(profession, tome)) : [],
  }
}

/** The burst skill of a main-hand weapon: the elite specialization's own, or else the basic one. */
export function burst(profession: Profession, weapon: string, spec?: number, underwater = false): Skill | null {
  const all = profession.slotSkills
    .filter((s) => s.slot === 'Profession_1')
    .map((s) => profession.skills.get(s.id)!)
    .filter((s) => s.weapon_type === weapon && isLandOnly(s) !== underwater)
  const pick = (own?: number) => all
    .filter((s) => s.specialization === own)
    // Staff and spear also list what the burst turns into; the one with a next step is the first.
    .sort((a, b) => Number(!a.flip_skill) - Number(!b.flip_skill) || a.id - b.id)[0]
  return (spec && pick(spec)) || pick() || null
}

const warrior: Rules = (profession, build) => {
  if (hasSpec(build, BLADESWORN)) {
    return {
      keys: keysFrom(profession, [62745, 62803]),
      sets: [openedInWiki(profession, 62745), openedInWiki(profession, 62803)],
    }
  }
  const weapons = mainWeapons(build)
  const bursts: KeySkill[] = weapons.length
    ? weapons.map((w) => ({
      key: 'F1',
      skill: burst(profession, w, hasSpec(build, SPELLBREAKER) ? SPELLBREAKER : undefined, build.underwater),
      from: weaponName(w),
    }))
    : [{ key: 'F1', skill: null, empty: t('Elige un arma principal', 'Choose a main-hand weapon') }]
  const more = hasSpec(build, BERSERKER) ? [30435]
    : hasSpec(build, SPELLBREAKER) ? [44165]
    : hasSpec(build, PARAGON) ? [77342, 76782, 77155] : []
  return {
    keys: [...bursts, ...keysFrom(profession, more, 2)],
    sets: hasSpec(build, BERSERKER) && weapons.length
      ? [{
        ...openedBy(profession, 30435),
        rows: weapons.map((w) => ({ label: weaponName(w), keys: ['F1'], skills: [burst(profession, w, BERSERKER, build.underwater)] })),
      }]
      : [],
  }
}

/** Where the data gives the skill's second step ("Detonar…"), or nothing, as its toolbelt skill. */
const TOOLBELT: Record<number, number> = {
  5834: 6118, 5821: 6092, 5862: 6089, 5861: 6090, 5860: 6077, 5968: 6091, 5832: 29515, 6161: 6164,
}

/** Crash Down, the mech's own key. */
export const CRASH_DOWN = 63050

/** The mech's three commands, one from each tier of the specialization. */
const MECH: Record<number, number>[] = [
  { 2282: 63334, 2296: 63365, 2279: 63188 },
  { 2270: 63367, 2276: 63293, 2294: 63345 },
  { 2292: 63121, 2281: 63141, 2298: 63236 },
]

const MORPHS = [76959, 76798, 77163, 76815, 76806, 77103, 76927]

const engineer: Rules = (profession, build) => {
  const toolbelt = (slot: number, empty: string): KeySkill => {
    const id = build.skills[slot]
    const key = `F${slot + 1}`
    if (id === null) return { key, skill: null, empty }
    const skill = profession.skills.get(TOOLBELT[id] ?? profession.skills.get(id)!.toolbelt_skill ?? 0)
    return skill ? { key, skill } : { key, skill: null, empty: t('Sin habilidad', 'No skill') }
  }
  const heal = toolbelt(0, t('Elige la curación', 'Choose a healing skill'))
  const utilities = [1, 2, 3].map((slot) => toolbelt(slot, t(`Elige la utilidad ${slot}`, `Choose utility skill ${slot}`)))
  const done = (keys: KeySkill[], sets: SkillSet[] = []) => ({ keys, sets })

  if (hasSpec(build, MECHANIST)) {
    const commands = MECH.map((tier, i): KeySkill => {
      const trait = Object.keys(tier).map(Number).find((id) => hasTrait(build, id))
      return trait
        ? { key: `F${i + 1}`, skill: profession.skills.get(tier[trait])! }
        : { key: `F${i + 1}`, skill: null, empty: t(`Elige el ${['primer', 'segundo', 'tercer'][i]} rasgo`, `Choose the ${['first', 'second', 'third'][i]} trait`) }
    })
    return done([...commands, ...keysFrom(profession, [CRASH_DOWN], 4)])
  }
  if (hasSpec(build, AMALGAM)) {
    const morphs = build.morphs.map((id, slot): KeySkill => ({
      key: `F${slot + 2}`,
      skill: id === null ? null : profession.skills.get(id)!,
      empty: t('Elige un protocolo', 'Choose a protocol'),
      choice: { kind: 'morph', slot },
    }))
    return done([heal, ...morphs, ...keysFrom(profession, [hasTrait(build, 2334) ? 76651 : 76642], 5)])
  }
  if (hasSpec(build, SCRAPPER)) {
    return done([heal, ...utilities, ...keysFrom(profession, [hasTrait(build, 1981) ? 72114 : 56920], 5)])
  }
  if (hasSpec(build, HOLOSMITH)) {
    return done([heal, ...utilities, ...keysFrom(profession, [42938], 5)], [
      openedBy(profession, 42938, [hasTrait(build, 2103) ? 44260 : 44588, 42965, 44530, 45783, 42521]),
    ])
  }
  return done([heal, ...utilities, toolbelt(4, t('Elige la élite', 'Choose an elite skill'))])
}

const JADE_SPHERES: Record<string, number> = { Fire: 62813, Water: 62723, Air: 62940, Earth: 62837 }

/** Each familiar's skill, and the one it turns into after three uses. */
const FAMILIARS: Record<string, [basic: number, empowered: number]> = {
  Fire: [76643, 76585], Water: [77225, 76811], Air: [77370, 77089], Earth: [77226, 76707],
}

const elementalist: Rules = (profession, build, attunement) => {
  const keys = keysFrom(profession, [5492, 5493, 5494, 5495])
  const sets: SkillSet[] = []
  if (hasSpec(build, TEMPEST)) {
    sets.push({
      id: 'overloads',
      name: t('Sobrecargas', 'Overloads'),
      rows: [{ keys: ['F1', 'F2', 'F3', 'F4'], skills: byIds(profession, [29706, 29415, 29719, 29618]) }],
    })
  }
  if (hasSpec(build, WEAVER) && hasTrait(build, 2131)) keys.push(...keysFrom(profession, [80231], 5))
  if (hasSpec(build, CATALYST)) {
    keys.push({ key: 'F5', skill: profession.skills.get(JADE_SPHERES[attunement])!, from: elementName(attunement) })
  }
  if (hasSpec(build, EVOKER)) {
    const pair = build.familiar === null ? null : FAMILIARS[build.familiar]
    keys.push({
      key: 'F5',
      skill: pair && profession.skills.get(pair[0])!,
      from: build.familiar === null ? undefined : elementName(build.familiar),
      empty: t('Elige un familiar', 'Choose a familiar'),
      choice: { kind: 'familiar', slot: 0 },
    })
    if (pair) {
      sets.push({
        id: 'familiar',
        name: t('Habilidad potenciada', 'Empowered skill'),
        rows: [{ keys: ['F5'], skills: byIds(profession, [pair[1]]) }],
      })
    }
  }
  return { keys, sets }
}

/** The dagger's and the rifle's, which the API leaves out of the trait. */
const MIRAGE_AMBUSHES = [69389, 71800]

const mesmer: Rules = (profession, build) => {
  const shatters = hasSpec(build, CHRONOMANCER) ? [56930, 56928, 56873, 10192, 29830]
    : hasSpec(build, VIRTUOSO) ? [62617, 62616, 62602, 68273, 62597]
    : hasSpec(build, TROUBADOUR) ? [76552, 76746, 77079, 77077, 76931]
    : [10191, 10190, 10287, 10192]
  return {
    keys: keysFrom(profession, shatters),
    sets: hasSpec(build, MIRAGE) ? stateSet('ambush', perWeapon(profession, build, [...skillsOfTrait(profession, 2150), ...MIRAGE_AMBUSHES])) : [],
  }
}

const necromancer: Rules = (profession, build) => {
  if (hasSpec(build, SCOURGE)) {
    const shades = [44946, 40813, 43448, 44428, withTraits(build, 44663)]
    return { keys: keysFrom(profession, shades), sets: [] }
  }
  const [opener, skills] = hasSpec(build, REAPER) ? [30792, [29442, 30825, 29958, 30504, 30557]] as const
    : hasSpec(build, HARBINGER) ? [62567, [62611, 62621, 62672, 62539, 62563]] as const
    : hasSpec(build, RITUALIST) ? [77238, [77061, 76864, 76961, 76684, 76607]] as const
    : [10574, build.underwater ? [withTraits(build, 10690), 10644, 10645, 10643, 19504] : [withTraits(build, 10554), 10604, 10588, 10594, 19504]] as const
  return {
    keys: keysFrom(profession, hasSpec(build, RITUALIST) ? [opener, 77050, 76758, 76647] : [opener]),
    sets: [openedBy(profession, opener, [...skills])],
  }
}

/** These only fight underwater. */
const AQUATIC_PETS = [21, 40, 41, 42, 43]

/** A soulbeast's first two skills when merged with each pet; the data doesn't link them. */
const MERGED: [skills: [number, number], pets: number[]][] = [
  [[40625, 44514], [1, 3, 9, 11, 47, 54, 55]],
  [[40625, 67382], [63]],
  [[43136, 43060], [5, 20, 23, 24, 25]],
  [[43726, 42894], [4, 8, 22, 28, 29]],
  [[41406, 46432], [2, 37, 38, 39]],
  [[41406, 64882], [64]],
  [[43068, 41461], [6, 26, 27]],
  [[41537, 41575], [7, 12, 18, 19, 45]],
  [[44991, 42042], [10, 30, 31, 32, 44]],
  [[44617, 43548], [13, 14, 15, 16, 17]],
  [[44097, 43671], [33, 34, 35, 36]],
  [[46386, 41908], [48, 51]],
  [[42907, 40255], [46]],
  [[41206, 45479], [52]],
  [[43788, 43701], [57]],
  [[41524, 45743], [59]],
  [[44384, 40111], [61]],
  [[64038, 41908], [65]],
  [[64699, 66258], [66]],
  [[71282, 70889], [67]],
  [[71499, 71546], [68]],
  [[72851, 72636], [69]],
  [[73733, 73938], [70]],
  [[75771, 75814], [71]],
  [[79203, 78091], [72]],
  [[80035, 80031], [73]],
  [[81024, 80985], [74]],
]

/** The third one goes by the pet's archetype: supportive, versatile, deadly, stout and ferocious. */
const ARCHETYPES: [skill: number, pets: number[]][] = [
  [44626, [1, 5, 12, 14, 22, 30, 57, 64, 66, 73]],
  [43375, [2, 4, 10, 11, 15, 16, 24, 26, 32, 34, 36, 45, 48, 54, 67, 72, 74]],
  [40588, [3, 6, 7, 20, 29, 33, 37, 44, 51, 52, 61, 69, 71]],
  [45797, [8, 9, 13, 18, 23, 38, 63]],
  [40729, [17, 19, 25, 27, 28, 31, 35, 39, 46, 47, 55, 59, 65, 68, 70]],
]

export function mergedSkills(profession: Profession, pet: number): Skill[] {
  const beast = MERGED.find(([, pets]) => pets.includes(pet))?.[0] ?? []
  const archetype = ARCHETYPES.find(([, pets]) => pets.includes(pet))?.[0] ?? []
  return [...beast, archetype].flat().map((id) => profession.skills.get(id)!)
}

/** The pet's own skill, in its land or underwater version. */
export function petSkill(profession: Profession, pet: Pet, underwater = false): Skill {
  const skills = pet.skills.map((s) => profession.skills.get(s.id)!)
  return skills.find((s) => isLandOnly(s) !== underwater) ?? skills[0]
}

/** The land spear's skills 2 to 5 in stealth, which Panther's Prowl gives. */
const SPEAR_IN_STEALTH = [73030, 72913, 73150, 72993]

/** A weapon's own first skill with these for the other four. */
const afterFirst = (profession: Profession, main: string, ids: number[]): SetRow =>
  ({ label: weaponName(main), skills: [weaponSkills(profession, { main, off: null })[0], ...byIds(profession, ids)] })

const ranger: Rules = (profession, build) => {
  const pets = build.pets.flatMap((id) => (id === null ? [] : profession.pets.get(id)!))
  const keys: KeySkill[] = pets.length
    ? pets.map((pet) => ({ key: 'F2', skill: petSkill(profession, pet, build.underwater), from: petName(pet.name) }))
    : [{ key: 'F2', skill: null, empty: t('Elige una mascota', 'Choose a pet') }]
  const sets: SkillSet[] = []
  if (hasSpec(build, DRUID)) {
    keys.push(...keysFrom(profession, [31869], 5))
    sets.push(openedBy(profession, 31869, [31796, 31406, 31318, 31894, 31503]))
  }
  if (hasSpec(build, SOULBEAST)) {
    keys.push(...keysFrom(profession, hasTrait(build, 2155) ? [59554, 42944] : [42944], hasTrait(build, 2155) ? 4 : 5))
    if (pets.length) {
      sets.push({
        ...openedBy(profession, 42944),
        rows: pets.map((pet) => ({ label: petName(pet.name), keys: ['F1', 'F2', 'F3'], skills: mergedSkills(profession, pet.id) })),
      })
    }
  }
  if (hasSpec(build, UNTAMED)) {
    // One key: it unleashes the pet, and then the ranger.
    keys.push(...keysFrom(profession, [63344], 5), ...keysFrom(profession, [63147], 5))
    sets.push({
      ...openedBy(profession, 63344),
      rows: [{ keys: ['F1', 'F2', 'F3'], skills: byIds(profession, [63209, 63258, 63094]) }],
    })
    // Being unleashed only changes the hammer, and not its first skill. The ambush, a moment of it, changes that one.
    const usual = weaponSkills(profession, { main: 'Hammer', off: null }).slice(1)
    const hammer = afterFirst(profession, 'Hammer', usual.map((s) => VERSIONS[s!.id]))
    if (mainWeapons(build).includes('Hammer')) sets.push({ ...openedBy(profession, 63147), rows: [hammer] })
    sets.push(...stateSet('ambush', perWeapon(profession, build, skillsOfTrait(profession, 2268)).map((row) => (
      row.skills[0]!.weapon_type === 'Hammer' ? { ...row, skills: [...row.skills, ...hammer.skills.slice(1)] } : row))))
  }
  if (hasSpec(build, GALESHOT)) {
    keys.push(...keysFrom(profession, [76787], 5))
    sets.push(openedBy(profession, 76787, [77183, 77319, 77012, hasTrait(build, 2413) ? 76722 : 76807, 77174], [76664]))
  }
  if (!build.underwater && mainWeapons(build).includes('Spear')) {
    sets.push(...stateSet('stealth', [afterFirst(profession, 'Spear', SPEAR_IN_STEALTH)]))
  }
  return { keys, sets }
}

/** Heralds and conduits have a skill for each legend. */
const TRUE_NATURE: Record<string, number> = {
  Legend1: 51696, Legend2: 51667, Legend3: 51675, Legend4: 51714, Legend6: 51713,
}
const RELEASE: Record<string, number> = {
  Legend2: 78845, Legend3: 78895, Legend4: 78615, Legend6: 78501, Legend8: 78661,
}
const ALLIANCE = 'Legend7'

const revenant: Rules = (profession, build) => {
  const legends = build.legends.flatMap((id) => profession.legends.find((l) => l.id === id) ?? [])
  const nameOf = (id: string) => profession.skills.get(profession.legends.find((l) => l.id === id)!.swap)!.name
  const sets: SkillSet[] = []
  let keys: KeySkill[] = keysFrom(profession, [55029], 2)
  if (hasSpec(build, HERALD)) {
    keys = keysFrom(profession, [29371], 2)
    if (legends.length) {
      sets.push({
        id: 'true-nature',
        name: profession.skills.get(51696)!.name,
        rows: legends.map(({ id }) => ({ label: nameOf(id), keys: ['F2'], skills: byIds(profession, [TRUE_NATURE[id]]) })),
      })
    }
  }
  if (hasSpec(build, RENEGADE)) keys = keysFrom(profession, [44076, 42836, 45537], 2)
  if (hasSpec(build, VINDICATOR)) {
    keys = keysFrom(profession, [62757], 2)
    const alliance = legends.find((l) => l.id === ALLIANCE)
    if (alliance) {
      keys.push(...keysFrom(profession, [81410], 3))
      const fourth = hasTrait(build, 2257) ? [81369] : hasTrait(build, 2238) ? [81450] : []
      keys.push(...keysFrom(profession, fourth, 4))
      const other = [alliance.heal, ...alliance.utilities, alliance.elite].map((id) => profession.skills.get(id)!.flip_skill!)
      sets.push({ ...openedBy(profession, 81410, other), slots: true })
    }
    keys.push(...dodge(profession, build, { 2259: 62693, 2243: 62859, 2255: 62689 }))
  }
  if (hasSpec(build, CONDUIT)) {
    keys = legends.length
      ? legends.map(({ id }) => ({ key: 'F2', skill: profession.skills.get(RELEASE[id])!, from: nameOf(id) }))
      : [{ key: 'F2', skill: null, empty: t('Elige una leyenda', 'Choose a legend') }]
    keys.push(...keysFrom(profession, [77371], 3))
  }
  return { keys, sets }
}

/** What replaces a thief's first skill in stealth: the usual one of each weapon, and the deadeye's, which spends malice. */
const STEALTH_ATTACKS: [usual: number, malicious: number][] = [
  [13005, 50481], // Dagger
  [13114, 50484], // Sword
  [13115, 50466], // Pistol
  [13129, 50451], // Shortbow
  [30210, 69250], // Staff
  [69316, 44087], // Rifle
  [63314, 69173], // Scepter
  [72034, 71835], // Axe
  [73005, 72924], // Spear, on land
  [13125, 50417], // Spear, underwater
  [13126, 50449], // Harpoon gun
]

const thief: Rules = (profession, build) => {
  const { keys, sets } = thiefKeys(profession, build)
  const attacks = STEALTH_ATTACKS.map(([usual, malicious]) => (hasSpec(build, DEADEYE) ? malicious : usual))
  return { keys, sets: [...sets, ...stateSet('stealth', perWeapon(profession, build, attacks))] }
}

const thiefKeys = (profession: Profession, build: Build): Mechanics => {
  if (hasSpec(build, DEADEYE)) {
    // One stolen skill at random, unless a trait makes it always the same.
    const stolen = hasTrait(build, 2146) ? [42863] : [39960, 40133, 40888, 40903, 40904, 42863, 43373, 43768, 44526]
    return {
      keys: keysFrom(profession, [43390]),
      sets: [{ id: 'stolen', name: t('Habilidades robadas', 'Stolen skills'), rows: [{ skills: byIds(profession, stolen) }] }],
    }
  }
  if (hasSpec(build, SPECTER)) {
    return {
      keys: keysFrom(profession, [63067, 63155]),
      sets: [openedBy(profession, 63155, [63362, 63167, 63220, 63160, 63249])],
    }
  }
  if (hasSpec(build, ANTIQUARY)) {
    return {
      keys: [...keysFrom(profession, [77397]), ...(hasTrait(build, 2423) ? keysFrom(profession, [76966], 4) : [])],
      sets: [{
        id: 'artifacts',
        name: t('Artefactos', 'Artifacts'),
        rows: [
          { label: t('Ofensivos', 'Offensive'), skills: byIds(profession, [76582, 76633, 77192, 77277]) },
          { label: t('Defensivos', 'Defensive'), skills: byIds(profession, [76702, 76816, 76674, 76733]) },
        ],
      }],
    }
  }
  return {
    keys: [
      ...keysFrom(profession, [13014]),
      ...(hasSpec(build, DAREDEVIL) ? dodge(profession, build, { 1833: 31267, 1964: 31187, 2047: 31129 }) : []),
    ],
    sets: [],
  }
}

const RULES: Record<string, Rules> = {
  Guardian: guardian, Warrior: warrior, Engineer: engineer, Ranger: ranger, Thief: thief,
  Elementalist: elementalist, Mesmer: mesmer, Necromancer: necromancer, Revenant: revenant,
}

// Kits, conjured weapons and transformations

/** The data still gives these a set: the first no longer transforms, the second transforms the enemy. */
const NO_SET = [10549, 29519]
/** "Volver", left over from an older lich form. */
const NOT_IN_SET = [14350]

/** The sets that the chosen healing, utility and elite skills open. */
function chosenSets(profession: Profession, build: Build): SkillSet[] {
  return build.skills.flatMap((id) => {
    const opener = id === null || NO_SET.includes(id) ? undefined : profession.skills.get(id)
    const ids = [...(opener?.bundle_skills ?? []), ...(opener?.transform_skills ?? [])]
    if (!opener) return []
    if (wikiSkills(opener.id).length) return [openedInWiki(profession, opener.id)]
    if (!ids.length) return []
    const skills = byIds(profession, ids).filter((s): s is Skill => s !== null && !NOT_IN_SET.includes(s.id))
    // Elixir X turns into one of two forms at random; the weapon tells their skills apart.
    const forms = [...new Set(skills.map((s) => s.weapon_type))]
    const rows = forms.map((form) => ({ skills: bar(skills.filter((s) => s.weapon_type === form), build.underwater) }))
    return [{ id: String(opener.id), name: opener.name, rows }]
  })
}

/** One skill per key: the version for land or for water, never the second step of a chain. */
function bar(skills: Skill[], underwater = false): Skill[] {
  const later = new Set(skills.map((s) => s.flip_skill))
  return [1, 2, 3, 4, 5].flatMap((n) => skills
    .filter((s) => String(s.slot).endsWith(`_${n}`) && !s.prev_chain && !later.has(s.id))
    .sort((a, b) => Number(isLandOnly(a) === underwater) - Number(isLandOnly(b) === underwater) || a.id - b.id)
    .slice(0, 1))
}

// Choices

export const petOptions = (profession: Profession, build: Build, slot: number): Pet[] =>
  [...profession.pets.values()]
    .filter((p) => p.id !== build.pets[1 - slot] && (build.underwater
      ? p.skills.some((s) => !isLandOnly(profession.skills.get(s.id)!))
      : !AQUATIC_PETS.includes(p.id)))
    .sort(byName((p) => p.name))

export const setPet = (build: Build, slot: number, id: number | null): Build =>
  ({ ...build, pets: swapIn(build.pets, slot, id) as Build['pets'] })

/** What can go on a key that the player picks, each with the value to pass to `setChoice`. */
export function choiceOptions(profession: Profession, build: Build, { kind, slot }: NonNullable<KeySkill['choice']>) {
  if (kind === 'familiar') {
    return Object.entries(FAMILIARS).map(([element, [basic]]) => ({
      value: element, skill: profession.skills.get(basic)!, from: elementName(element), chosen: build.familiar === element,
    }))
  }
  return MORPHS.filter((id) => !build.morphs.some((m, i) => i !== slot && m === id)).map((id) => ({
    value: id, skill: profession.skills.get(id)!, from: undefined, chosen: build.morphs[slot] === id,
  }))
}

export function setChoice(build: Build, { kind, slot }: NonNullable<KeySkill['choice']>, value: string | number | null): Build {
  return kind === 'familiar'
    ? { ...build, familiar: value as string | null }
    : { ...build, morphs: replace(build.morphs, slot, value) as Build['morphs'] }
}
