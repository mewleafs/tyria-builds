// What a character wears in PvP: an amulet, a rune and sigils of its own, with their own numbers.
// Pure functions: no network, no disk.

import type { Attribute } from '../../src/gear.ts'
import type { Gives, PvpFile, PvpUpgrade } from '../../src/modes.ts'
import { EFFECTS } from './modes.ts'
import type { ApiItem, Upgrade } from './types.ts'
import { templates, type Page } from './wiki.ts'

export interface ApiAmulet {
  id: number
  name: string
  icon: string
  attributes: Record<string, number>
}

/** Both languages of the same records. */
interface Both<T> { es: T[]; en: T[] }

const ATTRIBUTES: Record<string, Attribute> = {
  power: 'Power', precision: 'Precision', toughness: 'Toughness', vitality: 'Vitality', ferocity: 'CritDamage',
  'condition damage': 'ConditionDamage', healing: 'Healing', 'healing power': 'Healing',
}
const ALL: Attribute[] = [
  'Power', 'Precision', 'Toughness', 'Vitality', 'CritDamage', 'ConditionDamage', 'ConditionDuration', 'BoonDuration', 'Healing',
]
const LASTING: Record<string, string> = { ...EFFECTS, boon: 'Boon', condition: 'Condition', daze: 'Daze', stun: 'Stun' }

/** Relics that PvP doesn't have. The wiki only says it in a sentence of "PvP Build" (read on 2026-12-28). */
export const NO_RELICS = ['Relic of the Cavalier', 'Relic of Mercy']

/** PvE runes and sigils that go by another name, from the wiki's redirects and their bonuses. */
const OTHER_NAMES: Record<string, string> = {
  'Rune of the Soldier': 'Rune of the Trooper', 'Rune of the Fighter': 'Rune of the Brawler', 'Sigil of Intelligence': 'Sigil of Vision',
  'Rune of Adventure': 'Rune of the Adventurer', 'Rune of the Forge': 'Rune of the Forgeman',
}
const plainName = (name: string) => name.replace(' of the ', ' of ')

/** What a line of an upgrade gives at all times. Undefined for effects that only act in combat. */
export function parseGives(line: string): Gives | undefined {
  const text = line.trim().toLowerCase()
  const flat = /^\+(\d+) (?:to )?([a-z ]+)$/.exec(text)
  if (flat?.[2] === 'all stats') return { attributes: Object.fromEntries(ALL.map((a) => [a, Number(flat[1])])) }
  if (flat && ATTRIBUTES[flat[2]]) return { attributes: { [ATTRIBUTES[flat[2]]]: Number(flat[1]) } }
  const crit = /^\+(\d+)% critical chance$/.exec(text)
  if (crit) return { critChance: Number(crit[1]) }
  const longer = /^\+(\d+)% ([a-z]+) duration$/.exec(text) ?? undefined
  const inflicted = /^increased? inflicted ([a-z]+) duration: (\d+)%$/.exec(text)
  const [name, percent] = longer ? [longer[2], longer[1]] : inflicted ? [inflicted[1], inflicted[2]] : []
  return name && LASTING[name] ? { duration: { [LASTING[name]]: Number(percent) } } : undefined
}

function sum(all: (Gives | undefined)[]): Gives | undefined {
  const total: Gives = {}
  for (const gives of all) {
    for (const [a, value] of Object.entries(gives?.attributes ?? {})) {
      (total.attributes ??= {})[a as Attribute] = (total.attributes[a as Attribute] ?? 0) + value
    }
    for (const [name, value] of Object.entries(gives?.duration ?? {})) {
      (total.duration ??= {})[name] = (total.duration[name] ?? 0) + value
    }
    if (gives?.critChance) total.critChance = (total.critChance ?? 0) + gives.critChance
  }
  return Object.keys(total).length ? total : undefined
}

/** Runes and sigils that are only for PvP. The API doesn't give the type of most of them, and keeps the ones that were removed. */
export const isPvpUpgrade = (item: ApiItem) =>
  item.type === 'UpgradeComponent' && item.level === 0 && Boolean(item.game_types?.includes('Pvp') && !item.game_types.includes('Pve'))

const isCurrent = (page: Page) => templates(page.text).flatMap(({ name, params }) =>
  (name === 'upgrade component infobox' && params.status !== 'historical' ? params.id?.match(/\d+/g)?.map(Number) ?? [] : []))

/** `gear` has the PvE upgrades in English, to find the ones with the same name. */
export function buildPvp(
  pages: { runes: Page[]; sigils: Page[] },
  amulets: Both<ApiAmulet>, items: Both<ApiItem>, gear: { runes: Upgrade[]; sigils: Upgrade[]; relics: Upgrade[] },
): PvpFile {
  const spanish = new Map(items.es.map((i) => [i.id, i]))
  const upgrades = (list: Page[], pve: Upgrade[]): PvpUpgrade[] => {
    const current = new Set(list.flatMap(isCurrent))
    return items.en.filter((i) => current.has(i.id)).flatMap((en) => {
      const es = spanish.get(en.id)
      if (!es) return []
      const { bonuses, infix_upgrade: infix } = en.details ?? {}
      const text = infix?.buff?.description
      const gives = sum((bonuses ?? [text ?? '']).map(parseGives))
      return [{
        id: en.id,
        name: { es: es.name, en: en.name },
        icon: en.icon,
        pve: pve.find((u) => plainName(u.name) === plainName(`Superior ${OTHER_NAMES[en.name] ?? en.name}`))?.id ?? null,
        ...(bonuses ? { bonuses: { es: es.details!.bonuses!, en: bonuses } }
          : { description: { es: es.details!.infix_upgrade!.buff!.description!, en: text! } }),
        ...(gives && { gives }),
      }]
    }).sort((a, b) => a.id - b.id)
  }
  return {
    amulets: amulets.en.map(({ id, name, icon, attributes }) =>
      ({ id, name: { es: amulets.es.find((a) => a.id === id)!.name, en: name }, icon, attributes })).sort((a, b) => a.id - b.id),
    runes: upgrades(pages.runes, gear.runes),
    sigils: upgrades(pages.sigils, gear.sigils),
    missingRelics: gear.relics.filter((r) => NO_RELICS.includes(r.name)).map((r) => r.id),
  }
}
