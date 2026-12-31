// What the character has on the bar right now: the build as seen through what is in use. No
// interface code here.

import type { Upgrade } from '../scripts/data/types.ts'
import { chainOf } from './chains.ts'
import {
  hasSpec, legendOptions, skillOptions, versionsOf, viewOf, fromView, weaponSkills, setLegend, setSkill, withTraits, type Build, type Profession, type Skill,
} from './game.ts'
import { changesOf, harmOf, type Harm } from './conditions.ts'
import { activeTraits, boonsThatCount, findSlot, gearInUse, rarityOf, totals, weaponPieces, type Totals } from './gear.ts'
import { gainsOf, type Effect, type Source } from './boons.ts'
import { NO_WEAPON } from './live.ts'
import { mechOf, type Mech } from './mech.ts'
import { ATTUNE_SKILLS, inUse, mechanics, petOptions, setPet, WEAVER, type KeySkill, type SetRow } from './mechanics.ts'
import { DOWNED, downedBars, downedName, isDowned } from './downed.ts'
import type { AllGear } from './pvp.ts'
import type { Play } from './state.ts'
import { t } from './i18n.ts'
import { CONDITION_IDS, conditionId, ELEMENTS, lastingOf } from './words.ts'

/** The steps of a skill that changes each time it is pressed. */
export interface Chain {
  steps: Skill[]
  at: number
}

export interface Cell {
  key: string
  /** The current step, when it has a chain. */
  skill: Skill | null
  chain?: Chain
  empty?: string
  /** The skill set that this skill opens and closes. */
  opens?: string
  /** The two versions of a weapon skill to pick from, the usual one first. */
  versions?: Skill[]
}

export interface KeyCell extends Cell {
  /** Only the place of one that a form of this build adds, so that the rest don't move then. */
  reserved?: boolean
  from?: string
  /** Shown in place of the skill's own name. */
  name?: string
  /** For a picture with a wide empty margin, as the pets have. */
  zoom?: boolean
  choice?: KeySkill['choice']
  attunes?: string
  /** Skills that this key may hold, to read about them. */
  list?: SetRow[]
}

export interface Now {
  view: Build
  attunements: [main: string, off: string]
  bar: Cell[]
  slots: Cell[]
  keys: KeyCell[]
  /** What replaces skills right now. `bars` is how many bars it has, and `bar` which one shows. */
  form: {
    id: string
    name: string
    bar: number
    bars: number
    /** A switch between two halves of the slot skills, which leaves the weapon alone. */
    slots?: true
  } | null
  /** Whether anything in the build, in use or not, can take the place of the weapon skills or the keys. */
  forms: boolean
  /** Whether any of those changes the keys. */
  keysChange: boolean
  /** The boons that the build gives, with what does. */
  gives: Map<string, Source[]>
  /** What else it gives: auras, stealth and the profession's own effects. */
  effects: Effect[]
  /** The conditions that it inflicts, in the order of the words. */
  conditions: Inflicted[]
  /** In the mode's gear, for what it does to the boons. */
  relic?: Upgrade
  /** The boons that change its attributes. */
  counting: string[]
  totals: Totals
  /** The mechanist's mech. */
  mech?: Mech
}

/** A condition that the build inflicts. */
export interface Inflicted {
  id: string
  sources: Source[]
  /** What each stack does with the attributes of now, and what in the build changes it. */
  harm?: Harm
  changes: { id: number; name: string; icon?: string; percent?: number }[]
}

/** Sets that open with a skill whose ID isn't the set's own. */
const OPENERS: Record<string, number> = { 'true-nature': 29371 }
/** Sets that only say what a key may hold. */
const LISTS = ['stolen', 'artifacts']
const OVERLOADS = 'overloads'

const formOf = (play: Play) => {
  const [id, bar] = (play.form ?? '').split('/')
  return { id, bar: Number(bar ?? 0) }
}

/** What every key has, without the numbers. */
export interface Bars extends Pick<Now, 'view' | 'attunements' | 'bar' | 'slots' | 'keys' | 'form'> {
  /** The weapon skills of a set, in the attunement of each hand. */
  skillsOf: (set: number, pair?: [string, string]) => (Skill | null)[]
}

export function barsOf(profession: Profession, build: Build, play: Play): Bars {
  const view = viewOf(build, play.underwater)
  const elementalist = profession.id === 'Elementalist'
  const attunements: Now['attunements'] = [play.attunements[0], play.attunements[hasSpec(build, WEAVER) ? 1 : 0]]
  const usualSkills = (set: number, [main, off] = attunements) => (elementalist
    ? weaponSkills(profession, view.weapons[set], main, off, play.underwater)
    : weaponSkills(profession, view.weapons[set], undefined, undefined, play.underwater))
    .map((skill) => skill && profession.skills.get(withTraits(build, skill.id))!)
  const picked = (versions?: Skill[]) => versions?.find((s) => view.versions.includes(s.id))
  const skillsOf = (set: number, pair?: [string, string]) =>
    usualSkills(set, pair).map((skill) => picked(versionsOf(profession, view, skill)) ?? skill)

  const active = mechanics(profession, inUse(view, play), attunements[0])
  const openers = new Map(active.sets.map(({ id }) => [OPENERS[id] ?? Number(id), id]))
  const opens = (skill: Skill | null) => (skill ? openers.get(skill.id) : undefined)
  const wanted = formOf(play)
  const set = active.sets.find((s) => s.id === wanted.id && s.id !== OVERLOADS && !LISTS.includes(s.id))
  const row = set && (set.rows[wanted.bar] ?? set.rows[0])

  const legend = profession.legends.find((l) => l.id === view.legends[play.legend])
  const slotSkills = profession.legends.length
    ? legend ? [legend.heal, ...legend.utilities, legend.elite] : [null, null, null, null, null]
    : view.skills
  let slots: Cell[] = slotSkills.map((id, i) => {
    const skill = id === null ? null : profession.skills.get(id)!
    return { key: String((i + 6) % 10), skill, empty: emptySlot(i), opens: opens(skill) }
  })
  let bar: Cell[] = usualSkills(play.set).map((skill, i) => {
    const versions = versionsOf(profession, view, skill)
    return { key: String(i + 1), skill: picked(versions) ?? skill, versions }
  })
  let keys: KeyCell[] = active.keys.map((k) => ({
    ...k, opens: opens(k.skill), attunes: k.skill ? ATTUNE_SKILLS[k.skill.id] : undefined,
  }))

  // Once attuned, a tempest's key overloads.
  const overloads = active.sets.find((s) => s.id === OVERLOADS)
  if (overloads) {
    keys = keys.map((k) => (k.attunes === attunements[0] ? { ...k, skill: overloads.rows[0].skills[ELEMENTS.indexOf(k.attunes)] } : k))
  }
  for (const list of active.sets.filter((s) => LISTS.includes(s.id))) {
    // Underwater, the ones that don't work there are gone.
    const rows = list.rows.map((r) => ({ ...r, skills: r.skills.filter(Boolean) })).filter((r) => r.skills.length)
    const skills = rows.flatMap((r) => r.skills)
    if (!skills.length) continue
    keys.splice(1, 0, skills.length === 1
      ? { key: 'F2', skill: skills[0] }
      : { key: 'F2', skill: skills[0], name: list.name, list: rows })
  }
  const shown = new Set([...keys, ...slots].map((c) => c.opens))
  for (const other of active.sets) {
    if (shown.has(other.id) || other.id === OVERLOADS || LISTS.includes(other.id)) continue
    keys.push({ key: '', skill: other.rows.flatMap((r) => r.skills).find(Boolean) ?? null, name: other.name, opens: other.id })
  }

  if (set && row) {
    if (row.keys) {
      keys = keys.map((k) => {
        const i = row.keys!.indexOf(k.key)
        return i < 0 || !row.skills[i] ? k : { ...k, skill: row.skills[i], from: undefined }
      })
      const missing = row.keys.flatMap((key, i) => (keys.some((k) => k.key === key) ? [] : [{ key, skill: row.skills[i] }]))
      keys = [...missing, ...keys].sort((a, b) => rank(a.key) - rank(b.key))
    } else if (set.slots) {
      slots = slots.map((cell, i) => ({ ...cell, skill: row.skills[i] ?? null }))
    } else if (row.skills.length === 1) {
      bar = bar.map((cell, i) => (i ? cell : { ...cell, skill: row.skills[0] })) // An ambush replaces the first skill.
    } else {
      bar = bar.map(({ key }, i) => ({ key, skill: row.skills[i] ?? null }))
    }
  }

  const step = <C extends KeyCell>(cell: C): C => {
    const { skill, opens, attunes, choice, list } = cell
    // These already do something else when pressed.
    if (!skill || opens || attunes || choice || list) return cell
    const steps = chainOf(profession, view, skill)
    if (steps.length === 1) return cell
    const at = steps[play.steps[skill.id]] ? play.steps[skill.id] : 0
    return { ...cell, skill: steps[at], chain: { steps, at } }
  }
  bar = bar.map(step)
  // The keys and the rest of the skills stay in sight, though they can't be used then.
  const downed = wanted.id === DOWNED ? downedBars(profession, play.underwater) : []
  const lying = downed[wanted.bar] ?? downed[0]
  if (lying) bar = bar.map(({ key }, i) => ({ key, skill: lying[i] ?? null }))
  keys = keys.map(step)
  slots = slots.map(step)
  return {
    view, attunements, bar, slots, keys, skillsOf,
    form: lying ? { id: DOWNED, name: downedName(downed.indexOf(lying)), bar: downed.indexOf(lying), bars: downed.length } : set ? { id: set.id, name: set.name, bar: set.rows.indexOf(row!), bars: set.rows.length, slots: set.slots } : null,
  }
}

export function now(profession: Profession, build: Build, play: Play, gear: AllGear): Now {
  const { skillsOf, ...bars } = barsOf(profession, build, play)
  const { view, attunements, form } = bars
  let { keys } = bars
  const elementalist = profession.id === 'Elementalist'

  // The boons count every attunement. A weaver also has the skills of each two elements.
  const pairs = ELEMENTS.flatMap((e) => (hasSpec(build, WEAVER) ? ELEMENTS : [e]).map((other): [string, string] => [e, other]))
  const everyWeaponSkill = [0, 1].flatMap((i) => (elementalist ? pairs.flatMap((pair) => skillsOf(i, pair)) : skillsOf(i)))
  // So does what a key does in each attunement, such as the jade sphere.
  const own = mechanics(profession, view, attunements[0])
  const added = [...new Set(own.sets.flatMap((s) => s.rows.flatMap((r) => r.keys ?? [])))].filter((key) => keys.every((k) => k.key !== key))
  if (added.length) keys = [...added.map((key) => ({ key, skill: null, reserved: true })), ...keys].sort((a, b) => rank(a.key) - rank(b.key))
  const every = elementalist ? { ...own, keys: ELEMENTS.flatMap((e) => mechanics(profession, view, e).keys) } : own
  const forms = own.sets.filter((s) => !s.slots && s.id !== OVERLOADS && !LISTS.includes(s.id))
  const counting = [...boonsThatCount(profession, view)]
  const sum = totals(profession, view, gear, play.set, {
    boons: Object.fromEntries(Object.entries(play.boons).filter(([id]) => counting.includes(id))),
    attunements: elementalist ? [...new Set(attunements)] : [],
    form: form?.id,
    situations: play.situations,
  })
  const worn = gearInUse(profession, view, gear)
  const { boons: gives, effects, conditions } = gainsOf(profession, view, everyWeaponSkill, every, {
    ...worn,
    longer: (id) => sum.durations.find((d) => d.id === lastingOf(id))?.value ?? (conditionId(id) ? sum.conditionDuration : sum.boonDuration),
    on: Object.keys(play.boons).filter((id) => play.boons[id]),
  })
  // Only the sigils of the set in use make them hurt more.
  const on = [...activeTraits(profession, view), ...worn.sigils.map((s) => s.id).filter((id) => view.gear.sigils[play.set].includes(id))]
  const inflicted = CONDITION_IDS.filter((id) => conditions.has(id)).map((id): Inflicted => {
    const harm = harmOf(id, view.mode, sum.attributes, on)
    const changes = harm ? changesOf(id, view.mode, on) : []
    return {
      id, harm, sources: conditions.get(id)!,
      changes: changes.map(({ id, percent }) => {
        const { name, icon } = (profession.traits.get(id) ?? worn.sigils.find((s) => s.id === id))!
        return { id, name, icon: icon as string, percent }
      }),
    }
  })
  return {
    ...bars, keys, counting,
    forms: forms.length > 0,
    keysChange: forms.some((s) => s.rows.some((r) => r.keys)),
    gives,
    effects,
    conditions: inflicted,
    relic: worn.relic,
    totals: sum,
    mech: mechOf(profession, view, sum),
  }
}

const emptySlot = (slot: number) => (slot === 0 ? t('Curación', 'Healing') : slot === 4 ? t('Élite', 'Elite') : t('Utilidad', 'Utility'))
const rank = (key: string) => (key.startsWith('F') ? Number(key.slice(1)) : 99)

/** Takes a skill to one of its steps; without saying which, to the next one, and from the last to the first. */
export const stepTo = (play: Play, { steps, at }: Chain, to = (at + 1) % steps.length): Play =>
  ({ ...play, steps: { ...play.steps, [steps[0].id]: to } })

/** Whatever changes the skills at hand also takes them back to their first step. */
export const inForm = (play: Play, form: string | null): Play => ({ ...play, form, steps: {} })

/** Opens a set of skills, or closes it when it was open. */
export const toggleForm = (play: Play, id: string): Play => inForm(play, formOf(play).id === id ? null : id)

/** Attuning moves a weaver's main attunement to the off hand, as in the game. */
export const attune = (play: Play, element: string): Play =>
  ({ ...inForm(play, null), attunements: [element, play.attunements[0]] })

/** What takes the place of the weapon skills goes away with them. */
export const swapTo = (play: Play, set: number, form: Now['form'] = null): Play =>
  ({ ...inForm(play, form?.slots ? play.form : null), set })

/** Of kits, conjured weapons and other bundles, by the rarity of the main hand's weapon (English wiki, Weapon Strength, read on 2026-12-28). */
const BUNDLE: Record<string, number> = { Exotic: 922.5, Ascended: 968.5 }
/** Their keys can be skills that somebody else deals: the pet, or the mech. */
const NOT_THEIRS = ['Ranger', 'Engineer']

/**
 * Average weapon strength for a skill, when it's known. `set` is the one in use. A profession's own keys hit as a hammer as
 * good as the main hand's weapon, or as bare hands without one (from the same page). Shrouds and other forms have their own.
 */
export function strengthOf(
  profession: Profession, view: Build, gear: AllGear, set: number, skill: { id?: unknown; slot?: unknown; type?: unknown; weapon_type?: unknown },
): number | undefined {
  if (['Heal', 'Utility', 'Elite'].includes(skill.slot as string) || isDowned(skill)) return NO_WEAPON
  const main = view.weapons[set].main && rarityOf(view, weaponPieces(profession, view, set)[0].place)
  if (skill.type === 'Bundle' && profession.id !== 'Ranger') return main ? BUNDLE[main] : undefined
  const isKey = skill.type === 'Toolbelt' || (skill.type === 'Profession' && !NOT_THEIRS.includes(profession.id) && /^Profession/.test(String(skill.slot)))
  const isBurst = gear.slots.some((s) => s.id === skill.weapon_type && s.kind === 'Weapon')
  if (isKey && !isBurst) {
    const strength = main && findSlot(gear, 'Hammer').strength![main]
    return strength ? (strength[0] + strength[1]) / 2 : NO_WEAPON
  }
  const weapon = gear.slots.find((s) => s.id === skill.weapon_type)
  if (weapon?.kind !== 'Weapon') return undefined
  const own = [set, 1 - set].flatMap((s) => weaponPieces(profession, view, s)).find((w) => w.slot === weapon.id)
  const [low, high] = findSlot(gear, weapon.id).strength![rarityOf(view, own?.place ?? '')]
  return (low + high) / 2
}

export const isDry = (build: Build) => {
  const { skills, legends, pets } = build.water
  return [...skills, ...legends, ...pets].every((x) => x === null)
}

/** Takes underwater the skills, legends and pets from land that also work there. */
export function takeUnderwater(profession: Profession, build: Build): Build {
  let view = viewOf(build, true)
  build.skills.forEach((id, i) => { if (skillOptions(profession, view, i).some((s) => s.id === id)) view = setSkill(view, i, id) })
  build.legends.forEach((id, i) => { if (legendOptions(profession, view, i).some((l) => l.id === id)) view = setLegend(view, i, id) })
  build.pets.forEach((id, i) => { if (petOptions(profession, view, i).some((p) => p.id === id)) view = setPet(view, i, id) })
  return fromView(build, view)
}
