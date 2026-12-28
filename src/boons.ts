// Which boons a build gives, and with what. A trait only counts when the build itself has what triggers it, such as
// a cantrip or both halves of a combo, never what other players could bring. No interface code here.

import type { Fact } from '../scripts/data/types.ts'
import { isUnlocked, type Build, type Profession, type Skill, type Trait } from './game.ts'
import { activeTraits } from './gear.ts'
import { liveFacts } from './live.ts'
import { ATTUNE_SKILLS, type Mechanics } from './mechanics.ts'
import { boonId, comboName, removesConditions } from './words.ts'

export interface Source {
  id: number
  name: string
  icon?: string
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
  superspeed: ['103458'],
  chaosAura: ['2261518'],
  aura: ['2261522', '2261527', '2261524', '2261521', '867451', '2261518', '1012539', '2261519'],
  // Daze, stun, knockdown, launch, knockback, pull, float, sink, fear and taunt.
  disable: ['433474', '522727', '2440716', '2440712', '2440715', '2440717', '2440713', '2440714', '102869', '1228472'],
  immobilize: ['102844'],
  stunBreak: ['156654'],
}

/**
 * What each combo does that matters here, from the English wiki's pages of the nine fields, read on 2026-12-28. The API
 * only gives the kind of field and finisher. What an aura does to whoever is struck isn't a boon that the build gives.
 */
const COMBOS: { field: string; finishers: string[]; boon?: string; marks?: (keyof typeof MARKS)[]; cleanse?: true }[] = [
  { field: 'Fire', finishers: ['Blast'], boon: 'Might' },
  { field: 'Fire', finishers: ['Leap'], marks: ['aura'] },
  { field: 'Lightning', finishers: ['Blast'], boon: 'Swiftness' },
  { field: 'Lightning', finishers: ['Leap'], marks: ['disable'] },
  { field: 'Water', finishers: ['Projectile', 'Whirl'], boon: 'Regeneration' },
  { field: 'Ice', finishers: ['Blast', 'Leap'], marks: ['aura'] },
  { field: 'Ice', finishers: ['Projectile', 'Whirl'], marks: ['chill'] },
  { field: 'Dark', finishers: ['Blast', 'Leap'], marks: ['aura'] },
  { field: 'Ethereal', finishers: ['Blast', 'Leap'], marks: ['aura', 'chaosAura'] },
  { field: 'Light', finishers: ['Leap'], marks: ['aura'] },
  { field: 'Light', finishers: ['Blast', 'Projectile', 'Whirl'], cleanse: true },
  { field: 'Poison', finishers: ['Projectile', 'Whirl'], marks: ['poison'] },
]

/** Any of these is enough. */
interface Need {
  /** The kind of skill, as the API calls it. */
  type?: string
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
  /** It moves the character. */
  move?: true
  /** It removes conditions, or turns them into boons. */
  cleanse?: true
  /** What this boon doesn't need it for. */
  except?: string[]
}

const HEAL: Need = { slot: 'Heal' }
const DISABLE: Need = { marks: ['disable'] }
const AURA: Need = { marks: ['aura'] }
const MOVE: Need = { move: true }
const COMBO: Need = { combo: ['Blast', 'Leap', 'Projectile', 'Whirl'] }
const CLEANSE: Need = { cleanse: true }
const type = (name: string): Need => ({ type: name })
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
 * The traits that need something that not every build of theirs has, from the game's own descriptions. A few give no
 * boons, but auras, combos or cleanses that trigger the others. The rest trigger with what everybody does (critical hits, dodges, swapping weapons) or with the profession's own keys.
 */
export const NEEDS: Record<number, Need> = {
  // Elementalist
  227: AURA, 229: { type: 'Glyph', except: ['Resistance'] }, 282: HEAL, 289: AURA, 348: HEAL, 364: type('Cantrip'), 1673: DISABLE, 1891: type('Shout'),
  1952: HEAL, 2015: AURA, 2090: { boons: ['Swiftness'], marks: ['superspeed'] }, 2165: DISABLE, 2170: type('Stance'),
  2231: COMBO, 2233: COMBO, 2252: { marks: ['disable', 'immobilize'] },
  // Engineer
  396: { boons: ['Swiftness'], marks: ['superspeed'] }, 413: type('Elixir'), 469: boons('Might'), 470: HEAL, 472: boons('Protection'), 473: type('Elixir'), 508: HEAL, 512: { kit: true },
  520: CLEANSE, 536: { marks: ['bleeding'] }, 1849: boons('Might'), 1854: { combo: ['Blast', 'Leap'] }, 1871: DISABLE, 1901: HEAL,
  1930: { marks: ['bleeding'] }, 1984: { skills: [5927] }, 2052: { combo: ['Blast', 'Leap', 'Whirl'] }, 2387: { skills: [76959, 76798, 77163, 76815, 76806, 77103, 76927] },
  // Guardian
  574: HEAL, 586: type('Meditation'), 633: { weapon: ['Focus'] }, 1683: boons('Resolution'), 1898: type('Trap'), 1963: DISABLE,
  2410: type('Stance'),
  // Mesmer
  666: HEAL, 668: { marks: ['chaosAura'] }, 677: type('Manipulation'), 729: type('Phantasm'), 733: type('Phantasm'),
  1980: type('Glamour'), 2205: type('Phantasm'), 2326: { skills: [76611, 76695, 76850, 76971, 77066, 77178] },
  // Necromancer
  860: HEAL, 2008: { marks: ['chill'] }, 2219: type('Elixir'),
  // Ranger
  964: { weapon: ['Warhorn'] }, 978: HEAL, 1021: type('Signet'), 1047: DISABLE, 1698: { skills: [12511] }, 1699: type('Survival'),
  2016: type('Glyph'), 2263: DISABLE, 2370: MOVE,
  // Revenant
  1730: { weapon: ['Shield'] }, 1779: boons('Resolution'), 1781: boons('Fury'), 1784: { marks: ['stunBreak'] }, 1789: type('LegendaryDemon'), 1818: CLEANSE,
  2142: boons('Fury'), 2166: HEAL,
  // Thief
  1209: boons('Fury'), 1280: { marks: ['poison'] }, 1904: boons('Fury'), 2285: type('Well'),
  // Warrior
  1334: { marks: ['disable', 'immobilize'] }, 1350: HEAL, 1375: type('Stance'), 1440: DISABLE, 1447: MOVE, 1451: HEAL,
  1484: type('Banner'), 1708: DISABLE, 1711: boons('Might'),
}

/** Their boons go only to the ranger's pet, the phantasms or the mech, or are ones that you or the pet already had. */
export const NOT_GIVEN = [701, 1056, 2134, 2267]

/** What these traits say of a basic virtue or shatter also counts for the one that an elite specialization has on its key. */
const BY_KEY = [621, 1925, 1687]

const boonsIn = (facts: Fact[]) => facts.flatMap((fact) => {
  const boon = ['Buff', 'PrefixedBuff'].includes(fact.type!) && Number(fact.duration) > 0 ? boonId(fact.status) : undefined
  return boon ? [{ boon, prefix: fact.prefix as { status?: string; icon?: string } | undefined }] : []
})

/** The game's icon for combo finishers. */
const COMBO_ICON = 'https://render.guildwars2.com/file/A513F3653D33FBA4220D2D307799F8A327A36A3B/156656.png'

const iconNumber = (icon: unknown) => String(icon).split('/').pop()!.replace('.png', '')
const add = <T,>(list: T[], more: T[]) => [...new Set([...list, ...more])]

/** Every skill that the build has at hand, with the next steps of its chains. */
function skillsOf(profession: Profession, build: Build, weaponSkills: (Skill | null)[], { keys, sets }: Mechanics): Skill[] {
  const all = new Map<number, Skill>()
  const take = (skill?: Skill | null) => {
    for (let s = skill; s && !all.has(s.id) && isUnlocked(s, build); s = profession.skills.get(s.flip_skill ?? 0)) all.set(s.id, s)
  }
  weaponSkills.forEach(take)
  build.skills.forEach((id) => take(profession.skills.get(id ?? 0)))
  for (const id of build.legends) {
    const legend = profession.legends.find((l) => l.id === id)
    if (legend) [legend.heal, ...legend.utilities, legend.elite].forEach((s) => take(profession.skills.get(s)))
  }
  // What these turn into can need a trait, and `mechanics` already has it.
  for (const { skill } of keys) if (skill) all.set(skill.id, skill)
  sets.forEach((s) => s.rows.forEach((r) => r.skills.forEach(take)))
  return [...all.values()]
}

/** Each boon that the build can give, with the skills and traits that do. */
export function boonSources(profession: Profession, build: Build, weaponSkills: (Skill | null)[], mechanics: Mechanics): Map<string, Source[]> {
  const active = activeTraits(profession, build)
  const chosen = new Set(active)
  const traits = active.flatMap((id) => profession.traits.get(id) ?? [])
  const skills = skillsOf(profession, build, weaponSkills, mechanics)
  const legends = build.legends.flatMap((id) => profession.skills.get(profession.legends.find((l) => l.id === id)?.swap ?? 0) ?? [])
  const atHand = [...skills, ...legends]
  const sources = new Map<string, Source[]>()

  const give = (boon: string, record: Skill | Trait, more: Pick<Source, 'skills' | 'boons' | 'combo'> = {}) => {
    const list = sources.get(boon) ?? []
    // Two versions of a skill share their name.
    const old = list.find((s) => s.name === record.name)
    if (!old) return sources.set(boon, [...list, { id: record.id, name: record.name, icon: record.icon as string, ...more }])
    if (old.skills && more.skills) old.skills = add(old.skills, more.skills)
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
  const marked = (record: Skill | Trait, marks: Need['marks'] = []) => {
    const icons = marks.flatMap((m) => MARKS[m])
    return facts(record).some((f) => icons.includes(iconNumber(f.icon)))
  }
  const isKind = (need: Need, s: Skill) => Boolean(need.type && (s.categories as string[] | undefined)?.includes(need.type))
  const has = (record: Skill | Trait, type: string, kinds?: string[]) =>
    facts(record).some((f) => f.type === type && (!kinds || kinds.includes(String(f.field_type ?? f.finisher_type))))
  const cleanses = (record: Skill | Trait) => facts(record).some((f) => f.type === 'Number' && removesConditions(f.text))
  const moves = (s: Skill) => MOVEMENT.includes(s.id) || has(s, 'ComboFinisher', ['Leap'])
  const skillsFor = (need: Need) => skills.filter((s) => isKind(need, s)
    || need.skills?.includes(s.id)
    || (need.slot && s.slot === need.slot)
    || (need.weapon?.includes(String(s.weapon_type)))
    || (need.kit && s.bundle_skills && build.skills.includes(s.id))
    || (need.move && moves(s))
    || (need.cleanse && cleanses(s))
    || marked(s, need.marks))
  const givers = (needs: string[], trait: Trait) => needs.filter((n) => sources.get(n)?.some((s) => s.id !== trait.id))
  /** Whether a trait does something, to count what it does as the trigger of another. */
  const works = (trait: Trait): boolean => {
    const need = NEEDS[trait.id]
    return !need || skillsFor(need).length > 0 || givers(need.boons ?? [], trait).length > 0 || Boolean(comboFor(need))
  }
  const triggers = (need: Need, trait: Trait) => [
    ...skillsFor(need),
    ...traits.filter((other) => other !== trait && (marked(other, need.marks) || (need.cleanse && cleanses(other))) && works(other)),
  ].map((r) => r.name)

  /** Never one that waits for a combo itself: it can't be half of what it needs. */
  const makesCombos = (trait: Trait) => {
    const need = NEEDS[trait.id]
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

  for (const skill of skills) {
    for (const { boon, prefix } of boonsIn(facts(skill))) if (named(prefix, false)?.length !== 0) give(boon, skill)
  }

  const waiting: { trait: Trait; need: Need; boon: string; about?: Skill[] }[] = []
  for (const trait of traits) {
    if (NOT_GIVEN.includes(trait.id)) continue
    const need = NEEDS[trait.id]
    for (const { boon, prefix } of boonsIn(facts(trait))) {
      const about = named(prefix, BY_KEY.includes(trait.id))
      if (about?.length === 0) continue
      if (need && !need.except?.includes(boon)) waiting.push({ trait, need, boon, about })
      else give(boon, trait, { skills: about && add([], about.map((s) => s.name)) })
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
    for (const [i, { field, finishers, boon }] of COMBOS.entries()) {
      const id = -1 - i // Combos have no number in the game.
      const combo = boon && !sources.get(boon)?.some((s) => s.id === id) ? comboOf(finishers, undefined, field) : undefined
      if (!combo) continue
      sources.set(boon!, [...sources.get(boon!) ?? [], { id, name: comboName(field), icon: COMBO_ICON, combo }])
      found = true
    }
    for (const wait of waiting) {
      if (sources.get(wait.boon)?.some((s) => s.id === wait.trait.id)) continue
      const why = reason(wait)
      if (!why) continue
      give(wait.boon, wait.trait, why)
      found = true
    }
  }
  // A skill that only gives a boon because of a trait already shows with that trait.
  const own = new Set(skills.flatMap((s) => boonsIn(s.facts ?? []).map(({ boon }) => `${s.name} ${boon}`)))
  const ids = new Set(skills.map((s) => s.id))
  for (const [boon, list] of sources) {
    const told = new Set(list.flatMap((s) => (chosen.has(s.id) ? s.skills ?? [] : [])))
    sources.set(boon, list.filter((s) => !ids.has(s.id) || !told.has(s.name) || own.has(`${s.name} ${boon}`)))
  }
  return sources
}
