import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import type { GearFile } from '../scripts/data/types.ts'
import { addRune, setAllStats, setRuneCount, setSigil, setStat, totals, type Active } from '../src/gear.ts'
import { emptyBuild, setLegend, setSkill, setSpec, setWeapon, toggleTrait, toProfession, viewOf, fromView, type Build } from '../src/game.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/${path}`, import.meta.url), 'utf8'))
const gear: GearFile = await read('gear.json')

interface Worn {
  profession: string
  /** Each specialization's ID with the place, 1 to 3, of the chosen trait in each tier. */
  specs: [id: number, picks: [number, number, number]][]
  weapons: [main: string, off?: string]
  stat: number
  pieces?: Record<string, number>
  runes?: [id: number, count: number][]
  sigils?: number[]
  /** In the utility slots. */
  skills?: number[]
  legends?: [string, string]
  underwater?: true
  active?: Active
}

async function wear({ profession, specs, weapons: [main, off], stat, pieces = {}, runes = [], sigils = [], skills = [], legends, underwater, active }: Worn) {
  const p = toProfession(await read(`professions/${profession}.json`))
  let land: Build = setAllStats(emptyBuild(), stat)
  for (const [place, id] of Object.entries(pieces)) land = setStat(land, place, id)
  specs.forEach(([id, picks], line) => {
    land = setSpec(p, land, line, id)
    picks.forEach((pick, tier) => { land = toggleTrait(land, line, tier, p.specializations.get(id)!.major_traits[tier * 3 + pick - 1]) })
  })
  for (const [id, count] of runes) land = setRuneCount(addRune(land, id), id, count)
  let build = viewOf(land, Boolean(underwater))
  build = setWeapon(p, build, 0, 'main', main)
  if (off) build = setWeapon(p, build, 0, 'off', off)
  sigils.forEach((id, i) => { build = setSigil(build, 0, i, id) })
  skills.forEach((id, i) => { build = setSkill(build, i + 1, id) })
  legends?.forEach((id, i) => { build = setLegend(build, i, id) })
  return totals(p, viewOf(fromView(land, build), Boolean(underwater)), gear, 0, active)
}

/**
 * What each build must show. Every number was read from gw2skills.net's editor (version 9.1.7, game
 * data of 2026-11-10) on 2026-12-28, unless its test says otherwise. Percentages have their decimals
 * cut, as in the game's Hero panel, and the armour adds toughness, which that site shows apart.
 */
type Expected = [
  power: number, precision: number, toughness: number, vitality: number, ferocity: number, conditionDamage: number,
  expertise: number, concentration: number, healing: number, health: number, armor: number,
  critChance: number, critDamage: number, conditionDuration: number, boonDuration: number,
]

async function check(worn: Worn, expected: Expected) {
  const { attributes: a, ...t } = await wear(worn)
  assert.deepEqual([
    a.Power, a.Precision, a.Toughness, a.Vitality, a.CritDamage, a.ConditionDamage, a.ConditionDuration, a.BoonDuration, a.Healing,
    t.health, t.armor, t.critChance, t.critDamage, t.conditionDuration, t.boonDuration,
  ], expected)
}

const warrior: Worn = {
  profession: 'Warrior', specs: [[4, [1, 3, 1]], [36, [1, 1, 1]], [18, [1, 1, 1]]], weapons: ['Greatsword'],
  stat: 161, pieces: { Amulet: 753, Ring1: 753 }, runes: [[24836, 6]], sigils: [24615, 24618],
}

test('Warrior: Berserker and Assassin, with conversions', () =>
  check(warrior, [2467, 2050, 1000, 1247, 1678, 296, 144, 0, 0, 21682, 2271, 67, 261.8, 9.6, 0]))

test('Warrior: signets, might and fury feed no conversion', () =>
  check({ ...warrior, skills: [14404, 14410], active: { boons: { Poder: 25, Furia: 1 } } },
    [3647, 2230, 1000, 1247, 1678, 1226, 144, 0, 0, 21682, 2271, 100, 261.8, 9.6, 0]))

test('Guardian: Marauder, sword and shield, two kinds of rune', () => check({
  profession: 'Guardian', specs: [[16, [1, 1, 3]], [13, [1, 2, 1]], [27, [1, 1, 1]]], weapons: ['Sword', 'Shield'],
  stat: 1111, runes: [[24836, 4], [24723, 2]], sigils: [24615, 24618], skills: [9093], active: { boons: { Resolución: 1 } },
}, [2428, 2198, 1000, 1813, 918, 0, 0, 0, 0, 19775, 2335, 94.04, 211.2, 0, 0]))

test('Revenant: Diviner, with more boon duration than the limit', () => check({
  profession: 'Revenant', specs: [[12, [1, 1, 1]], [9, [1, 1, 2]], [52, [1, 1, 1]]], weapons: ['Staff'],
  stat: 1538, runes: [[24842, 6]], sigils: [72339],
}, [2302, 1633, 1000, 1000, 633, 0, 0, 1724, 420, 17514, 2271, 35.14, 192.2, 0, 100]))

test('Engineer: Celestial with a shield and might', () => check({
  profession: 'Engineer', specs: [[6, [1, 3, 1]], [38, [1, 1, 1]], [43, [1, 1, 2]]], weapons: ['Mace', 'Shield'],
  stat: 559, runes: [[24732, 6]], active: { boons: { Poder: 25 } },
}, [2467, 1717, 1717, 1889, 717, 1587, 717, 940, 717, 24812, 2899, 39.14, 197.8, 47.8, 62.66]))

test('Ranger: Viper, two kinds of rune, a signet and fury', () => check({
  profession: 'Ranger', specs: [[30, [1, 2, 3]], [33, [3, 1, 1]], [72, [1, 1, 1]]], weapons: ['Dagger', 'Torch'],
  stat: 1130, runes: [[24687, 2], [24691, 4]], sigils: [44950], skills: [12491], active: { boons: { Furia: 1 } },
}, [2313, 1653, 1020, 1260, 450, 1458, 803, 20, 20, 18522, 2138, 76.09, 180, 63.53, 16.33]))

// gw2skills.net adds 5 % more, which only counts above half health and which the game's panel leaves
// out (English wiki, Keen Observer).
test('Thief: Valkyrie and Assassin, with a signet', () => check({
  profession: 'Thief', specs: [[28, [1, 1, 1]], [35, [1, 2, 1]], [7, [1, 1, 1]]], weapons: ['Staff'],
  stat: 157, pieces: { Coat: 753, Leggings: 753, Back: 753 }, runes: [[24723, 6]], skills: [13046],
}, [2792, 1473, 1000, 1935, 1332, 0, 0, 0, 0, 20995, 2118, 37.52, 238.8, 0, 0]))

test('Elementalist: Grieving, underwater', () => check({
  profession: 'Elementalist', specs: [[17, [1, 1, 1]], [41, [1, 1, 2]], [48, [1, 1, 1]]], weapons: ['Trident'],
  stat: 1329, runes: [[24691, 6]], underwater: true, active: { boons: { Furia: 1 } },
}, [2208, 1669, 1036, 1036, 819, 1208, 36, 276, 36, 12005, 2003, 66.85, 204.6, 2.4, 33.4]))

// gw2skills.net adds 15 % of critical damage for Superiority Complex, but it multiplies the damage of the
// hit instead of raising the attribute (English wiki).
test('Mesmer: Ritualist, two signets, fury and regeneration', () => check({
  profession: 'Mesmer', specs: [[1, [1, 1, 1]], [45, [1, 1, 1]], [66, [1, 2, 1]]], weapons: ['Dagger', 'Sword'],
  stat: 1686, runes: [[24687, 6]], sigils: [44950, 24624], skills: [10232, 10234], active: { boons: { Furia: 1, Regeneración: 1 } },
}, [1000, 1000, 1000, 2173, 217, 1528, 913, 883, 0, 27652, 1967, 45, 164.4, 80.86, 58.86]))

const necromancer: Worn = {
  profession: 'Necromancer', specs: [[53, [1, 2, 1]], [39, [1, 1, 3]], [34, [1, 1, 3]]], weapons: ['Greatsword'],
  stat: 1681, runes: [[24836, 6]], sigils: [24615], skills: [10622],
}

test('Necromancer: Dragon, with a signet and might', () =>
  check({ ...necromancer, active: { boons: { Poder: 25 } } },
    [3527, 1813, 1000, 1868, 1397, 1186, 0, 0, 0, 27892, 1967, 43.71, 243.1, 0, 0]))

// By hand: the same, plus the 300 ferocity that the English wiki gives for Reaper's Onslaught.
test("Necromancer: in the reaper's shroud", () =>
  check({ ...necromancer, active: { boons: { Poder: 25 }, form: '30792' } },
    [3527, 1813, 1000, 1868, 1697, 1186, 0, 0, 0, 27892, 1967, 43.71, 263.1, 0, 0]))
