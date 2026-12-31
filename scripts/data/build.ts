// Turns API records into the files the site loads. Pure functions: no network, no disk.

import type { Lang } from './api.ts'
import { buildNourishment, isNourishment, type Dishes } from './nourishment.ts'
import type {
  ApiItem, ApiSkill, ApiStat, Fact, GearFile, Output, ProfessionFile, Raw, Slot, Stat, Upgrade,
} from './types.ts'
import { downedIds } from '../../src/downed.ts'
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
/**
 * What the API gives as a number with no label: what the skill takes from a defiance bar, by the wikis. The Spanish name is
 * also in the API, inside "Eliminación de desafío de bonificación".
 */
const DEFIANCE: Record<Lang, string> = { es: 'Eliminación de desafío', en: 'Defiance Break' }
/** A description that starts with a word in English, unlike the rest of its kind. */
const WELL = /^Well\. /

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
  if (isNourishment(item)) return true
  if (item.type === 'Relic') return item.rarity === 'Exotic'
  if (item.type === 'PowerCore') return true
  if (item.type === 'UpgradeComponent') return isSuperior(item, 'Rune') || isSuperior(item, 'Sigil') || isJewel(item)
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

/** What an exotic trinket holds, such as the Exquisite Ruby Jewel. */
const isJewel = (item: ApiItem): boolean =>
  item.type === 'UpgradeComponent' && item.rarity === 'Exotic' && item.level === 80 && Boolean(item.details?.infix_upgrade?.attributes.length)

export function buildOutput(raw: Raw, lang: Lang): Output {
  const professions = Object.fromEntries(raw.professions.map((p) => [p.id, buildProfession(raw, p.id, { ...OFFICIAL_LABELS[lang], '': DEFIANCE[lang] }, lang)]))
  return { professions, gear: buildGear(raw.items, raw.stats, raw.dishes) }
}

function buildProfession(raw: Raw, id: string, labels: Labels, lang: Lang): ProfessionFile {
  const { skills_by_palette, specializations: order, ...profession } = raw.professions.find((p) => p.id === id)!
  // In the game's own order, which only the profession's list has. One missing from it goes last.
  const place = (s: { id: number }) => (order.includes(s.id) ? order.indexOf(s.id) : Infinity)
  const specializations = raw.specializations.filter((s) => s.profession === id).sort((a, b) => place(a) - place(b) || a.id - b.id)
  const traitIds = new Set(specializations.flatMap((s) => [...s.minor_traits, ...s.major_traits]))
  const legends = id === 'Revenant' ? raw.legends : undefined
  const pets = id === 'Ranger' ? raw.pets : undefined

  const races = id === 'Revenant' ? undefined : raw.races
  const traits = raw.traits.filter((t) => traitIds.has(t.id)).sort(byId)
  const cleaned = (skill: ApiSkill) => {
    const clean = cleanSkill(skill, labels)
    return lang === 'es' && clean.description ? { ...clean, description: clean.description.replace(WELL, 'Pozo. ') } : clean
  }

  const roots = [
    ...Object.values(profession.weapons).flatMap((w) => w.skills.map((s) => s.id)),
    ...profession.skills.map((s) => s.id),
    ...skills_by_palette.map(([, skill]) => skill),
    ...(legends ?? []).flatMap((l) => [l.swap, l.heal, l.elite, ...l.utilities]),
    ...(pets ?? []).flatMap((p) => p.skills.map((s) => s.id)),
    ...(races ?? []).flatMap((r) => r.skills),
    ...traits.flatMap((t) => (t.skills ?? []).map((s) => s.id)),
    ...(UNLINKED[id] ?? []),
    ...downedIds(id),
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
  if (fact.type === 'Number' && text === undefined) return { text: labels[''], ...rest }
  return {
    ...(text !== undefined && text !== HIDDEN_LABEL && { text: labels[text] ?? text }),
    ...rest,
    ...(prefix && { prefix: cleanFact(prefix, labels) }),
  }
}

export function buildGear(items: ApiItem[], stats: ApiStat[], dishes: Dishes = {}): GearFile {
  const gear = items.filter((i) => GEAR_TYPES.includes(i.type))
  return {
    stats: buildStats(gear, stats, items.filter(isJewel)),
    slots: buildSlots(gear),
    runes: buildUpgrades(items.filter((i) => isSuperior(i, 'Rune'))),
    sigils: buildUpgrades(items.filter((i) => isSuperior(i, 'Sigil'))),
    relics: buildUpgrades(items.filter((i) => i.type === 'Relic')),
    food: buildNourishment(items, 'Food', dishes),
    utility: buildNourishment(items, 'Utility', dishes),
    cores: buildCores(items.filter((i) => i.type === 'PowerCore')),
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
function buildStats(gear: ApiItem[], stats: ApiStat[], jewels: ApiItem[]): Stat[] {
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
    const jewel = jewelFor(group[0], jewels)
    return {
      id: group[0].id,
      // "Serafín" and "de serafín" are the same one; the lower-case form fits after an item's name.
      name: (group.find((s) => s.name[0] === s.name[0].toLowerCase()) ?? group[0]).name,
      attributes: group[0].attributes.map(({ attribute, multiplier }) => ({
        attribute,
        multiplier,
        trinketValue: trinket?.attributes.find((a) => a.attribute === attribute)?.value ?? 0,
        ...(jewel[attribute] && { jewel: jewel[attribute] }),
      })),
      slots: GEAR_TYPES.filter((kind) => group.some((s) => kinds.get(s.id)!.has(kind))),
    }
  }).sort(byId)
}

/** The points of the best jewel with these attributes and the same main ones. The celestial one lacks two of the nine. */
function jewelFor(stat: ApiStat, jewels: ApiItem[]): Record<string, number> {
  const mains = (list: [string, number][]) => list.filter(([, n]) => n === Math.max(...list.map(([, m]) => m))).map(([a]) => a)
  const own = stat.attributes.map((a): [string, number] => [a.attribute, a.multiplier])
  const fits = jewels.map((j) => j.details!.infix_upgrade!.attributes.map((a): [string, number] => [a.attribute, a.modifier])).filter((points) => {
    const even = mains(points).length === points.length && mains(own).length === own.length
    return (even || points.length === own.length) && points.every(([a]) => own.some(([b]) => b === a))
      && (even || mains(points).sort().join() === mains(own).sort().join())
  })
  const total = (points: [string, number][]) => points.reduce((sum, [, n]) => sum + n, 0)
  return Object.fromEntries(fits.sort((a, b) => total(b) - total(a))[0] ?? [])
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
      icon: slotIcons(id),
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
 * Plain looks of the game, so no slot seems to ask for a particular skin. An icon never changes, so they aren't
 * asked for every time.
 * - Weapons: skins 3854 to 3873, named just "Axe" or "Dagger". The spear is the one for land, "Polearm" (3870).
 * - Armour: the Chainmail (heavy), Rawhide (medium) and Country (light) skins.
 * - The rest: Turquoise Copper Amulet, Bandit Ring, Garnet Copper Stud and Universal Multitool Pack.
 */
const PLAIN_ICONS: Record<string, string | Record<'Heavy' | 'Light' | 'Medium', string>> = {
  Helm: {
    Heavy: '5F7BD5804C9794B507341AC94A5DA59711A4E174/61102',
    Light: 'F1FF6F22DEF0E6121D00ECD42976FB4664E2100E/61084',
    Medium: 'F804E912B12B14C11309C7B6CB7F0113C4D4270E/218899',
  },
  Shoulders: {
    Heavy: 'D575D5E048D86C1F1D4C049768E699692DD20DB0/61106',
    Light: '5DA8BA0F9E99A554FB74017361F60DB2053695A6/61093',
    Medium: '0D5426EE18FB02513846120FF9F25B4874F74616/218900',
  },
  Coat: {
    Heavy: 'A2D0D6DA90056E76F1BE244F0C9EF333F95D9746/61098',
    Light: 'F03808FFE89B40044671EED2E427053B389BE0A1/61007',
    Medium: 'D39FF60AFE11FF260A3F0B24484CA8BCB909E0B0/61015',
  },
  Gloves: {
    Heavy: '1E1768B71B5422D87870D76A3BBA185A41AFEF4C/61100',
    Light: 'C5E6FBE6C802BC12035D38FE0D3216EA2917D930/61072',
    Medium: 'A4FDB6CC2F56DC489CB01753B3216294D3D00626/61034',
  },
  Leggings: {
    Heavy: '9321FD09DF90E8D10D80B5C41D722F357FE5970A/61104',
    Light: '1CE056916131A73FCE22D7BC24090AC577CA6773/61087',
    Medium: '5AEBD46A0ACC3C3CE1EBB60F0445322D14049171/61348',
  },
  Boots: {
    Heavy: '061CAE3A9244396F68B543089E43A11EC5E933C3/61096',
    Light: '0CC3CC0819042C9692916BE0132CDB0E2E0325AA/61026',
    Medium: 'E6255C53689406A5E525394273ED04BEB3A0625E/61017',
  },
  HelmAquatic: {
    Heavy: 'FA1D042B0845BED8DA3CFA0FAA0837D5EB0207A6/61297',
    Light: 'FA1D042B0845BED8DA3CFA0FAA0837D5EB0207A6/61297',
    Medium: 'FA1D042B0845BED8DA3CFA0FAA0837D5EB0207A6/61297',
  },
  Amulet: 'BA77541A56E7F639CCC5A379F4662EA2C55420BE/340120',
  Ring: '0A402568104F5BE5BC644665653302005F6266CF/66800',
  Accessory: '2C934ED19C1834224C460DC62CB17992D6130205/340128',
  Back: '80E36806385691D4C0910817EF2A6C2006AEE353/61755',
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

/** By armour weight, or `any` when it makes no difference. */
function slotIcons(id: string): Record<string, string> {
  const plain = PLAIN_ICONS[id]
  if (!plain) throw new Error(`No icon for the slot ${id}`)
  return Object.fromEntries(Object.entries(typeof plain === 'string' ? { any: plain } : plain)
    .map(([weight, path]) => [weight, `https://render.guildwars2.com/file/${path}.png`]))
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

/** The API only gives what they add as text: "Increases vitality by 235. Required to equip…". */
function buildCores(items: ApiItem[]): Upgrade[] {
  return buildUpgrades(items).map(({ description = '', ...core }) => {
    const [text, points] = /^[^.]*vital[^.]*?(\d+)\./i.exec(description) ?? []
    return { ...core, ...(text && { description: text, attributes: [{ attribute: 'Vitality', modifier: Number(points) }] }) }
  }).sort((a, b) => (b.attributes?.[0].modifier ?? 0) - (a.attributes?.[0].modifier ?? 0))
}

function byId(a: { id: number }, b: { id: number }): number {
  return a.id - b.id
}
