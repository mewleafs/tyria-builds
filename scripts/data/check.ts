// Decides whether a download is good enough to replace the saved data.

import { linkedSkills } from './build.ts'
import type { Fact, Output, Raw } from './types.ts'
import { UNLINKED } from './unlinked.ts'

const PROFESSIONS = [
  'Elementalist', 'Engineer', 'Guardian', 'Mesmer', 'Necromancer', 'Ranger', 'Revenant', 'Thief', 'Warrior',
]
const ARMOUR = ['Boots', 'Coat', 'Gloves', 'Helm', 'Leggings', 'Shoulders']
const TRINKETS = ['Accessory', 'Amulet', 'Back', 'Ring']
/** How much of a list may vanish in one update before we assume that the download is at fault. */
const MAX_LOSS = 0.05

type Named = { id: number | string; name?: string }
type Lists = Record<string, Named[]>

export function lists({ professions, gear }: Output) {
  const all = Object.values(professions)
  const unique = <T extends { id: number }>(records: T[]) => [...new Map(records.map((r) => [r.id, r])).values()]
  return {
    specializations: all.flatMap((p) => p.specializations),
    traits: all.flatMap((p) => p.traits),
    skills: unique(all.flatMap((p) => p.skills)),
    legends: all.flatMap((p) => p.legends ?? []),
    pets: all.flatMap((p) => p.pets ?? []),
    stats: gear.stats,
    slots: gear.slots,
    runes: gear.runes,
    sigils: gear.sigils,
    relics: gear.relics,
    food: gear.food,
    utility: gear.utility,
    cores: gear.cores,
  }
}

/** Everything wrong with the new data. Empty means that it is safe to save. */
export function findProblems(next: Output, previous?: Output): string[] {
  const problems: string[] = []
  const expect = (ok: unknown, problem: string) => { if (!ok) problems.push(problem) }

  for (const id of PROFESSIONS) expect(next.professions[id], `${id}: profession missing`)
  for (const [id, file] of Object.entries(next.professions)) {
    const skills = new Set(file.skills.map((s) => s.id))
    const traits = new Set(file.traits.map((t) => t.id))
    const needSkill = (skill: number, where: string) =>
      expect(skills.has(skill), `${id}: skill ${skill} missing (${where})`)

    expect(file.specializations.filter((s) => !s.elite).length === 5, `${id}: should have 5 core specializations`)
    expect(file.specializations.some((s) => s.elite), `${id}: no elite specializations`)
    for (const spec of file.specializations) {
      expect(spec.minor_traits.length === 3 && spec.major_traits.length === 9, `${id}: ${spec.name} lacks traits`)
      for (const trait of [...spec.minor_traits, ...spec.major_traits]) {
        expect(traits.has(trait), `${id}: trait ${trait} missing (${spec.name})`)
      }
    }
    expect(Object.keys(file.profession.weapons).length, `${id}: no weapons`)
    for (const [weapon, { skills: own }] of Object.entries(file.profession.weapons)) {
      expect(own.length, `${id}: ${weapon} has no skills`)
      expect(next.gear.slots.some((s) => s.id === weapon), `${id}: ${weapon} has no gear slot`)
      for (const skill of own) needSkill(skill.id, weapon)
    }
    expect(file.palette.length, `${id}: no skill palette`)
    for (const slot of ['Heal', 'Utility', 'Elite']) {
      expect(file.profession.skills.some((s) => s.slot === slot), `${id}: no ${slot} skills`)
    }
    for (const skill of file.profession.skills) needSkill(skill.id, 'profession')
    for (const [, skill] of file.palette) needSkill(skill, 'palette')
    for (const skill of file.skills) {
      for (const linked of linkedSkills(skill)) needSkill(linked, `linked from ${skill.id}`)
    }
    for (const legend of file.legends ?? []) {
      for (const skill of [legend.swap, legend.heal, legend.elite, ...legend.utilities]) needSkill(skill, legend.id)
    }
    for (const pet of file.pets ?? []) for (const skill of pet.skills) needSkill(skill.id, pet.name)
    expect(id === 'Revenant' || file.races?.length === 5, `${id}: should have 5 races`)
    for (const race of file.races ?? []) for (const skill of race.skills) needSkill(skill, race.name)
    for (const trait of file.traits) for (const skill of trait.skills ?? []) needSkill(skill.id, trait.name)
    for (const skill of UNLINKED[id] ?? []) needSkill(skill, 'unlinked')
  }

  for (const id of [...ARMOUR, ...TRINKETS]) {
    expect(next.gear.slots.some((s) => s.id === id), `gear: ${id} slot missing`)
  }
  for (const slot of next.gear.slots) {
    expect(slot.adjustment.Exotic && slot.adjustment.Ascended, `gear: ${slot.id} lacks stat amounts`)
    for (const key of slot.kind === 'Armor' ? ['Heavy', 'Light', 'Medium'] : ['any']) {
      expect(slot.icon[key], `gear: ${slot.id} lacks its ${key} icon`)
    }
  }

  for (const core of next.gear.cores) expect(core.attributes, `gear: ${core.name} gives no vitality`)

  const before: Lists | undefined = previous && lists(previous)
  for (const [name, records] of Object.entries<Named[]>(lists(next))) {
    expect(records.length, `${name}: empty`)
    const lost = before ? before[name].length - records.length : 0
    expect(!before || lost <= before[name].length * MAX_LOSS, `${name}: ${lost} of ${before?.[name].length} disappeared`)
  }
  return problems
}

/** The site changes language without losing the build, so both must have the same records in the same order. */
export function findDifferences(one: Output, other: Output): string[] {
  const there: Lists = lists(other)
  const idsOf = (records: Named[]) => JSON.stringify(records.map((r) => r.id))
  return Object.entries<Named[]>(lists(one))
    .filter(([name, records]) => idsOf(records) !== idsOf(there[name]))
    .map(([name]) => `${name}: not the same ones in both languages`)
}

/** What was added, removed or changed, as lines to print. */
export function describeChanges(next: Output, previous: Output): string[] {
  const before: Lists = lists(previous)
  const lines: string[] = []
  for (const [name, records] of Object.entries<Named[]>(lists(next))) {
    const old = new Map(before[name].map((r) => [r.id, r]))
    const now = new Set(records.map((r) => r.id))
    const groups = {
      added: records.filter((r) => !old.has(r.id)),
      removed: before[name].filter((r) => !now.has(r.id)),
      changed: records.filter((r) => old.has(r.id) && JSON.stringify(r) !== JSON.stringify(old.get(r.id))),
    }
    for (const [what, group] of Object.entries(groups)) {
      if (!group.length) continue
      const names = group.slice(0, 8).map((r) => r.name ?? r.id).join(', ')
      lines.push(`${name}: ${group.length} ${what} (${names}${group.length > 8 ? ', …' : ''})`)
    }
  }
  return lines
}

/** Text that is the same in Spanish and English, so probably never translated: [text, times used]. */
export function findEnglish(next: Output, english: Pick<Raw, 'skills' | 'traits' | 'items'>): [string, number][] {
  const facts = (r: { facts?: Fact[]; traited_facts?: Fact[] }) => [...(r.facts ?? []), ...(r.traited_facts ?? [])]
  const texts = (r: { description?: string; bonuses?: string[]; facts?: Fact[]; traited_facts?: Fact[] }) =>
    [r.description, ...(r.bonuses ?? []), ...facts(r).flatMap((f) => [f.text, f.description as string | undefined])]

  const known = new Set<string | undefined>()
  for (const record of [...english.skills, ...english.traits]) for (const text of texts(record)) known.add(text)
  for (const { description, details } of english.items) {
    for (const text of [description, details?.infix_upgrade?.buff?.description, ...(details?.bonuses ?? []), ...(details?.description?.split('\n') ?? [])]) known.add(text)
  }

  const { skills, traits, runes, sigils, relics, food, utility, cores } = lists(next)
  const counts = new Map<string, number>()
  for (const record of [skills, traits, runes, sigils, relics, food, utility, cores].flat()) {
    for (const text of texts(record)) {
      if (text && known.has(text) && /[a-z]{3}/i.test(text)) counts.set(text, (counts.get(text) ?? 0) + 1)
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1])
}
