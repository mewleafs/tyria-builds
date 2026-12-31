// The skills of a downed character, which the game gives by profession and nobody picks. No interface code here.

import type { Profession, Skill } from './game.ts'
import { t } from './i18n.ts'

/** Everybody's fourth one. */
const BANDAGE = 1175

/**
 * The first three of each profession, on land and underwater. The API has them, but doesn't link them to the profession, so
 * `npm run data` takes them from here. Checked against the English wiki's "List of downed skills" and "List of drowning
 * skills" on 2026-12-31. What masteries add stays out: Rescue Protocol and Channeled Agony.
 */
const SKILLS: Record<string, { land: number[]; water: number[] }> = {
  Guardian: { land: [9149, 9096, 9095], water: [9212, 9211, 9210] },
  Revenant: { land: [28180, 27063, 27792], water: [31723, 31727, 27792] },
  Warrior: { land: [14390, 14515, 14391], water: [14463, 14464, 14391] },
  Engineer: { land: [5820, 5962, 5963], water: [5916, 5917, 5918] },
  Ranger: { land: [12486, 12485, 12515], water: [12566, 12485, 12515] },
  Thief: { land: [13003, 13140, 13033], water: [13079, 13081, 13080] },
  Elementalist: { land: [5504, 5564, 5505], water: [5608, 5609, 5610] },
  Mesmer: { land: [10196, 10366, 10224], water: [10196, 10366, 10224] },
  Necromancer: { land: [10560, 10660, 10559], water: [10640, 10642, 10641] },
}

/** What the first one is while invisible (English wiki, Trail of Knives, read on 2026-12-31). */
const WHILE_INVISIBLE: Record<number, number> = { 13003: 13138 }

/** As the form of `play`. It isn't one of the profession's, so nothing in the build opens it. */
export const DOWNED = 'downed'
export const downedName = (bar = 0) => (bar ? t('Abatido e invisible', 'Downed and invisible') : t('Abatido', 'Downed'))

/** Every one of a profession, for the download. */
export const downedIds = (profession: string): number[] => {
  const { land, water } = SKILLS[profession]
  return [...new Set([...land, ...water, BANDAGE, ...land.flatMap((id) => WHILE_INVISIBLE[id] ?? [])])]
}

const every = new Set(Object.keys(SKILLS).flatMap(downedIds))
export const isDowned = ({ id }: { id?: unknown }) => every.has(Number(id))

/** The bars of four skills. A thief has another one while invisible. */
export function downedBars(profession: Profession, underwater: boolean): (Skill | null)[][] {
  const ids = [...SKILLS[profession.id][underwater ? 'water' : 'land'], BANDAGE]
  const other = ids.map((id) => WHILE_INVISIBLE[id] ?? id)
  return [ids, ...(other.join() === ids.join() ? [] : [other])].map((bar) => bar.map((id) => profession.skills.get(id) ?? null))
}
