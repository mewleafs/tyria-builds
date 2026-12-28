// Turns API records into the files the site loads. Pure functions: no network, no disk.

import type { Lang } from './api.ts'
import type {
  ApiItem, ApiSkill, ApiStat, Fact, GearFile, Output, ProfessionFile, Raw, Slot, Stat, Upgrade,
} from './types.ts'
import { UNLINKED } from './unlinked.ts'

type Labels = Record<string, string>
/**
 * Labels the API leaves in English in Spanish, or as a code in English, with the wording the same API uses
 * in that language on other skills. Never put a translation of our own here: ArenaNet's rules forbid it.
 */
export const OFFICIAL_LABELS: Record<Lang, Labels> = {
  es: {
    Range: 'Alcance',
    Recharge: 'Tiempo de recarga',
    'Combo Finisher': 'Remate de combo',
    'Combo Field': 'Campo de combo',
    Unblockable: 'Imbloqueable',
    StunBreak: 'Rompe el Aturdimiento',
  },
  en: { StunBreak: 'Breaks Stun' },
}
/** Never shown: these facts are labelled with their `status`, such as "Furia". */
const HIDDEN_LABEL = 'Apply Buff/Condition'

const RARITIES = ['Exotic', 'Ascended']
const GEAR_TYPES = ['Armor', 'Weapon', 'Trinket', 'Back']
/** Items and professions name three weapons differently; we use the professions' names. */
const WEAPON_NAMES: Record<string, string> = {
  Harpoon: 'Spear',
  LongBow: 'Longbow',
  ShortBow: 'Shortbow',
}

/** The items worth keeping from the full scan. */
export function isUseful(item: ApiItem): boolean {
  if (item.type === 'Relic') return item.rarity === 'Exotic'
  if (item.type === 'UpgradeComponent') return isSuperior(item, 'Rune') || isSuperior(item, 'Sigil')
  return (
    GEAR_TYPES.includes(item.type) &&
    item.level === 80 &&
    [...RARITIES, 'Legendary'].includes(item.rarity) &&
    item.details?.attribute_adjustment !== undefined
  )
}

/** Superior runes and sigils are exotic and level 60; level 0 ones are for PvP only. */
function isSuperior(item: ApiItem, type: string): boolean {
  return item.details?.type === type && item.rarity === 'Exotic' && item.level === 60
}

export function buildOutput(raw: Raw, lang: Lang): Output {
  const professions = Object.fromEntries(raw.professions.map((p) => [p.id, buildProfession(raw, p.id, OFFICIAL_LABELS[lang])]))
  return { professions, gear: buildGear(raw.items, raw.stats) }
}

function buildProfession(raw: Raw, id: string, labels: Labels): ProfessionFile {
  const { skills_by_palette, specializations: _, ...profession } = raw.professions.find((p) => p.id === id)!
  const specializations = raw.specializations.filter((s) => s.profession === id).sort(byId)
  const traitIds = new Set(specializations.flatMap((s) => [...s.minor_traits, ...s.major_traits]))
  const legends = id === 'Revenant' ? raw.legends : undefined
  const pets = id === 'Ranger' ? raw.pets : undefined

  const races = id === 'Revenant' ? undefined : raw.races
  const traits = raw.traits.filter((t) => traitIds.has(t.id)).sort(byId)
  const cleaned = (skill: ApiSkill) => cleanSkill(skill, labels)

  const roots = [
    ...Object.values(profession.weapons).flatMap((w) => w.skills.map((s) => s.id)),
    ...profession.skills.map((s) => s.id),
    ...skills_by_palette.map(([, skill]) => skill),
    ...(legends ?? []).flatMap((l) => [l.swap, l.heal, l.elite, ...l.utilities]),
    ...(pets ?? []).flatMap((p) => p.skills.map((s) => s.id)),
    ...(races ?? []).flatMap((r) => r.skills),
    ...traits.flatMap((t) => (t.skills ?? []).map((s) => s.id)),
    ...(UNLINKED[id] ?? []),
  ]
  return {
    profession,
    palette: skills_by_palette,
    specializations,
    traits: traits.map((trait) => ({
      ...cleanFacts(trait, labels),
      ...(trait.skills && { skills: trait.skills.map(cleaned) }),
    })),
    skills: reachable(raw.skills, roots).map(cleaned),
    ...(legends && { legends }),
    ...(pets && { pets }),
    ...(races && { races }),
  }
}

/** Skills that `skill` leads to: chains, flips, kits, transformations and toolbelt. */
export function linkedSkills(skill: ApiSkill): number[] {
  return [
    skill.flip_skill, skill.toolbelt_skill, skill.next_chain, skill.prev_chain,
    ...(skill.bundle_skills ?? []),
    ...(skill.transform_skills ?? []),
    ...(skill.subskills ?? []).map((s) => s.id),
  ].filter((id) => id !== undefined)
}

function reachable(skills: ApiSkill[], roots: number[]): ApiSkill[] {
  const byID = new Map(skills.map((s) => [s.id, s]))
  const found = new Map<number, ApiSkill>()
  const queue = [...roots]
  while (queue.length) {
    const skill = byID.get(queue.pop()!)
    if (!skill || found.has(skill.id)) continue
    found.set(skill.id, skill)
    queue.push(...linkedSkills(skill))
  }
  return [...found.values()].sort(byId)
}

function cleanSkill(skill: ApiSkill, labels: Labels): ApiSkill {
  // Both can be worked out from the rest of the file.
  const { chat_link: _, professions: __, ...rest } = skill
  return cleanFacts(rest as ApiSkill, labels)
}

function cleanFacts<T extends { facts?: Fact[]; traited_facts?: Fact[] }>(record: T, labels: Labels): T {
  const clean = (fact: Fact) => cleanFact(fact, labels)
  return {
    ...record,
    ...(record.facts && { facts: record.facts.map(clean) }),
    ...(record.traited_facts && { traited_facts: record.traited_facts.map(clean) }),
  }
}

function cleanFact(fact: Fact, labels: Labels): Fact {
  const { text, ...rest } = fact
  const prefix = fact.prefix as Fact | undefined
  return {
    ...(text !== undefined && text !== HIDDEN_LABEL && { text: labels[text] ?? text }),
    ...rest,
    ...(prefix && { prefix: cleanFact(prefix, labels) }),
  }
}

export function buildGear(items: ApiItem[], stats: ApiStat[]): GearFile {
  const gear = items.filter((i) => GEAR_TYPES.includes(i.type))
  return {
    stats: buildStats(gear, stats),
    slots: buildSlots(gear),
    runes: buildUpgrades(items.filter((i) => isSuperior(i, 'Rune'))),
    sigils: buildUpgrades(items.filter((i) => isSuperior(i, 'Sigil'))),
    relics: buildUpgrades(items.filter((i) => i.type === 'Relic')),
  }
}

function slotOf(item: ApiItem): string {
  const type = item.details?.type ?? item.type
  return item.type === 'Weapon' ? (WEAPON_NAMES[type] ?? type) : type
}

/**
 * The API repeats a combination under several IDs: one for armour and weapons, one or two for
 * trinkets. They become a single stat, with the kinds of gear that can have it.
 */
function buildStats(gear: ApiItem[], stats: ApiStat[]): Stat[] {
  const kinds = new Map<number, Set<string>>()
  for (const item of gear) {
    if (item.rarity === 'Exotic') continue // Old combinations that current gear can't have.
    const ids = [...(item.details?.stat_choices ?? []), item.details?.infix_upgrade?.id]
    for (const id of ids) {
      if (id !== undefined) kinds.set(id, (kinds.get(id) ?? new Set()).add(item.type))
    }
  }
  const groups = Map.groupBy(
    stats.filter((s) => s.name && s.attributes.length && kinds.has(s.id)),
    (s) => s.attributes.map((a) => `${a.attribute}:${a.multiplier}`).sort().join(),
  )
  return [...groups.values()].map((group) => {
    group.sort(byId)
    const trinket = group.find((s) => s.attributes.some((a) => a.value > 0))
    return {
      id: group[0].id,
      // "Serafín" and "de serafín" are the same one; the lower-case form fits after an item's name.
      name: (group.find((s) => s.name[0] === s.name[0].toLowerCase()) ?? group[0]).name,
      attributes: group[0].attributes.map(({ attribute, multiplier }) => ({
        attribute,
        multiplier,
        trinketValue: trinket?.attributes.find((a) => a.attribute === attribute)?.value ?? 0,
      })),
      slots: GEAR_TYPES.filter((kind) => group.some((s) => kinds.get(s.id)!.has(kind))),
    }
  }).sort(byId)
}

function buildSlots(gear: ApiItem[]): Slot[] {
  const groups = Map.groupBy(gear.filter((i) => RARITIES.includes(i.rarity)), slotOf)
  return [...groups].map(([id, items]) => {
    const kind = items[0].type as Slot['kind']
    const per = <T>(value: (item: ApiItem) => T | undefined, key = (item: ApiItem) => item.rarity) =>
      Object.fromEntries(
        [...Map.groupBy(items.filter((i) => value(i)), key)]
          .map(([group, members]) => [group, mostCommon(members.map((i) => value(i)!))] as const)
          .sort(([a], [b]) => (a < b ? -1 : 1)),
      )
    const armour = kind === 'Armor'
    return {
      id,
      kind,
      icon: WEAPON_ICONS[id] ? { any: `https://render.guildwars2.com/file/${WEAPON_ICONS[id]}.png` } : slotIcons(items),
      adjustment: per((i) => i.details!.attribute_adjustment),
      ...((armour || id === 'Shield') && {
        defense: per(
          (i) => i.details!.defense,
          (i) => (armour ? `${i.rarity}/${i.details!.weight_class}` : i.rarity),
        ),
      }),
      ...(kind === 'Weapon' && {
        strength: per((i): [number, number] | undefined =>
          i.details!.max_power ? [i.details!.min_power!, i.details!.max_power] : undefined),
      }),
    }
  }).sort((a, b) => GEAR_TYPES.indexOf(a.kind) - GEAR_TYPES.indexOf(b.kind) || (a.id < b.id ? -1 : 1))
}

/**
 * The game's plain look of each weapon: skins 3854 to 3873, named just "Axe" or "Dagger". The spear is the one
 * for land, "Polearm" (3870). A skin's icon never changes, so they aren't asked for every time.
 */
const WEAPON_ICONS: Record<string, string> = {
  Axe: 'F0386CA4B7B424B01B54D7724D12A3DF09203E6D/66151',
  Dagger: 'BDAAF7437FD44F2AA7592F0A1EC5F9EEC690F635/66164',
  Focus: '0F3FED6ECD0A990BBC5B29501F590FC7052776CF/66170',
  Greatsword: '67B2C9A40C0E963567B7B42359A327B19F56195D/66176',
  Hammer: '993ED9650B92F3589ED0D350F8370170F329F450/66178',
  Longbow: '4FA22FDDFD0A2BE9654504E608FB6D5D0295CE0C/66157',
  Mace: '6E350F079207B60BFBD5A54A9F14E667677E0016/66184',
  Pistol: 'B4BA303072A62C0AB73A0CBAF0632A38D8B4794A/66190',
  Rifle: '05909FE40ACD31F0201E02DD7E03C41ABD9CC401/66196',
  Scepter: '40539A620E4FF85EEE0D104BBE234E185142A2CC/66202',
  Shield: '7DB35F1B7E15540C901650FE08B635FC7F01C852/66208',
  Shortbow: '32AE4DE8B03E026B54E1726C6EFBD5FAF4C09DD9/67395',
  Spear: 'E39FA50EE0C4E8F3371B42E824E602DE06B4A842/780623',
  Speargun: '491298E66504934335705E5091CCCF29C2925B47/66246',
  Staff: 'FA1C40555C74D2BAAED3729F7B2560F517E2171A/66214',
  Sword: '4208D4020193450C234C0DC55F7EFCFAB236007B/66216',
  Torch: '5B92FF4408386F02FB75F2034F2DCDBF53DDA206/66218',
  Trident: '0C1D90976492C401B61EF1A5272F2B3D593C6592/66274',
  Warhorn: 'F464B3A80B0EFF2105630C0E48BBC6C5CA1CB651/66224',
}

/** The first ascended piece of each weight stands for its slot. */
function slotIcons(items: ApiItem[]): Record<string, string> {
  const icons: Record<string, string> = {}
  for (const { rarity, icon, details } of [...items].sort(byId)) {
    if (rarity === 'Ascended' && icon) icons[details!.weight_class ?? 'any'] ??= icon
  }
  return Object.fromEntries(Object.entries(icons).sort(([a], [b]) => (a < b ? -1 : 1)))
}

/** A few old or event items have odd numbers, so the usual one wins. */
function mostCommon<T>(values: T[]): T {
  const groups = [...Map.groupBy(values, (v) => JSON.stringify(v)).values()]
  return groups.reduce((best, group) => (group.length > best.length ? group : best))[0]
}

function buildUpgrades(items: ApiItem[]): Upgrade[] {
  const seen = new Set<string>()
  const upgrades: Upgrade[] = []
  for (const item of [...items].sort(byId)) {
    const { infix_upgrade: infix, bonuses, type } = item.details ?? {}
    // On runes and sigils the item text is only "double-click to apply".
    const description = type === 'Sigil' ? infix?.buff?.description : type === 'Rune' ? undefined : item.description
    if (!item.name) continue // An unfinished rune, without a name or bonuses.
    const key = `${item.name}|${description}`
    if (seen.has(key)) continue // Some relics exist twice, with the same effect.
    seen.add(key)
    upgrades.push({
      id: item.id,
      name: item.name,
      icon: item.icon,
      ...(description && { description }),
      ...(bonuses && { bonuses }),
      ...(infix?.attributes.length && { attributes: infix.attributes }),
    })
  }
  return upgrades
}

function byId(a: { id: number }, b: { id: number }): number {
  return a.id - b.id
}
