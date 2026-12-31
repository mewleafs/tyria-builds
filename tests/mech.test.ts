// The mech's attributes: what it takes from the mechanist, in every mode.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { emptyBuild, fromView, setSpec, setWeapon, toggleTrait, toProfession, viewOf, type Build } from '../src/game.ts'
import { ALL_ATTRIBUTES, addRune, setAllStats, setCore, setNourishment, setRuneCount, type Attribute, type Points } from '../src/gear.ts'
import { inMode } from '../src/live.ts'
import { mechOf, SHARES, type Mech, type MechValue } from '../src/mech.ts'
import { CRASH_DOWN } from '../src/mechanics.ts'
import type { Mode, ModesFile } from '../src/modes.ts'
import { now } from '../src/now.ts'
import { newPlay, type Play } from '../src/state.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/${path}`, import.meta.url), 'utf8'))
const gear = { ...await read('es/gear.json'), pvp: await read('pvp.json') }
const modes: ModesFile = await read('modes.json')
const raw = { es: toProfession(await read('es/professions/Engineer.json')), en: toProfession(await read('en/professions/Engineer.json')) }
const MODES: Mode[] = ['pve', 'pvp', 'wvw']
const engineer = Object.fromEntries(MODES.map((m) => [m, inMode(raw.es, m, modes)])) as Record<Mode, ReturnType<typeof inMode>>

const FIGHTER = 2266, CANNONS = 2279, CONDUCTIVE = 2270, CHANNELING = 2276, DISTRIBUTOR = 2294

/** A mechanist with these traits of the specialization. */
function mechanist(mode: Mode, ...traits: number[]): Build {
  const p = engineer[mode]
  const { major_traits } = p.specializations.get(70)!
  return traits.reduce((build, id) => toggleTrait(build, 2, Math.floor(major_traits.indexOf(id) / 3), id), setSpec(p, { ...emptyBuild(), mode }, 2, 70))
}

const each = (value: number) => Object.fromEntries(ALL_ATTRIBUTES.map((a) => [a, value])) as Record<Attribute, number>
/** The mech of somebody with these attributes. */
const mech = (mode: Mode, attributes: Record<Attribute, number>, traits: number[] = [], might: Points = {}) =>
  mechOf(engineer[mode], mechanist(mode, ...traits), { attributes, might })!
const numbers = (m: Mech) => Object.fromEntries(Object.entries(m.attributes).map(([a, { value }]) => [a, value]))

test('without a "Mech Frame" trait, it takes the general share, and more toughness and vitality', () => {
  const general = (percent: number, tough: number) => ({
    Power: 1000 + percent * 10, Precision: 1, Toughness: 1000 + tough * 10, Vitality: 1000 + tough * 10, CritDamage: percent * 10,
    ConditionDamage: percent * 10, ConditionDuration: percent * 10, BoonDuration: percent * 10, Healing: percent * 10,
  })
  assert.deepEqual(numbers(mech('pve', each(1000))), general(50, 100))
  assert.deepEqual(numbers(mech('pvp', each(1000))), general(30, 50))
  assert.deepEqual(numbers(mech('wvw', each(1000))), general(30, 50))
  const { health, critChance, critDamage, attributes } = mech('pve', each(1000))
  assert.deepEqual([health.value, critChance.value, critDamage.value], [25922, 5, 183.3])
  assert.deepEqual([attributes.Toughness.by, attributes.Vitality.by, health.by, attributes.Power.by, critChance.by], [[FIGHTER], [FIGHTER], [FIGHTER], [], []])
})

test('each trait changes only its attributes, in place of the general share', () => {
  const cases: [trait: number, changes: Partial<Record<Attribute, [pve: number, others: number]>>][] = [
    [CONDUCTIVE, { ConditionDamage: [1000, 800], ConditionDuration: [1000, 800] }],
    [CHANNELING, { BoonDuration: [1500, 800], Healing: [1000, 800] }],
    [DISTRIBUTOR, { Precision: [1000, 800] }],
  ]
  for (const mode of MODES) {
    const plain = mech(mode, each(1000))
    for (const [trait, changes] of cases) {
      const own = Object.fromEntries(Object.entries(changes).map(([a, values]) => [a, values[mode === 'pve' ? 0 : 1]]))
      const m = mech(mode, each(1000), [trait])
      assert.deepEqual(numbers(m), { ...numbers(plain), ...own }, `${trait} ${mode}`)
      for (const a of Object.keys(changes)) assert.deepEqual(m.attributes[a as Attribute].by, [trait], `${trait} ${a}`)
    }
  }
})

test('the critical chance comes from the cannons and from what the precision has over 1000', () => {
  const chance = (mode: Mode, precision: number, ...traits: number[]): MechValue => mech(mode, { ...each(0), Precision: precision }, traits).critChance
  assert.deepEqual(MODES.map((m) => chance(m, 2000, CANNONS).value), [25, 10, 10])
  assert.deepEqual(chance('pve', 2000, CANNONS).by, [CANNONS])
  assert.deepEqual(chance('pve', 2050, DISTRIBUTOR), { value: 55, by: [DISTRIBUTOR] })
  assert.deepEqual(chance('pve', 2050, CANNONS, DISTRIBUTOR), { value: 75, by: [DISTRIBUTOR, CANNONS] })
  // 80 % of 2050 is 1640, and 80 % of 1200 doesn't get to 1000.
  assert.equal(chance('wvw', 2050, DISTRIBUTOR).value, 35.47)
  assert.deepEqual(chance('pvp', 1200, DISTRIBUTOR), { value: 5, by: [] })
})

test('it never takes more than its limits', () => {
  const most = numbers(mech('pve', each(9000)))
  // The numbers of the English wiki.
  assert.deepEqual(most, {
    Power: 2250, Precision: 1, Toughness: 10000, Vitality: 10000, CritDamage: 750, ConditionDamage: 750, ConditionDuration: 750, BoonDuration: 750, Healing: 750,
  })
  assert.equal(mech('pve', each(9000), [DISTRIBUTOR]).attributes.Precision.value, 2500)
  const conductive = mech('pve', each(9000), [CONDUCTIVE]).attributes
  assert.deepEqual([conductive.ConditionDamage.value, conductive.ConditionDuration.value], [1500, 1500])
  assert.equal(mech('pve', each(9000), [CHANNELING]).attributes.Healing.value, 1500)
  // The same limits on what it reads, with the shares that came after the wiki measured them.
  assert.equal(mech('pve', each(9000), [CHANNELING]).attributes.BoonDuration.value, 2250)
  assert.deepEqual([mech('wvw', each(9000)).attributes.Power.value, mech('wvw', each(9000)).attributes.CritDamage.value], [1750, 450])
})

test('might on you is left out, and decimals are cut', () => {
  const mine = { ...each(0), Power: 2557 + 750, ConditionDamage: 121 + 750, CritDamage: 1185 }
  const { Power, ConditionDamage, CritDamage } = numbers(mech('wvw', mine, [], { Power: 750, ConditionDamage: 750 }))
  assert.deepEqual([Power, ConditionDamage, CritDamage], [1750, 36, 355])
})

test('the percentages of the data are in the order that the code reads them, in every mode', () => {
  const words: [RegExp, Attribute][] = [
    [/Precision/, 'Precision'], [/Toughness/, 'Toughness'], [/Vitality/, 'Vitality'], [/Condition Damage/, 'ConditionDamage'],
    [/Expertise/, 'ConditionDuration'], [/Concentration/, 'BoonDuration'], [/Healing Power/, 'Healing'],
  ]
  const facts = (lang: 'es' | 'en', mode: Mode, id: number) => inMode(raw[lang], mode, modes).traits.get(id)!.facts!.filter((f) => f.type === 'Percent')
  for (const mode of MODES) {
    for (const [id, groups] of Object.entries(SHARES)) {
      const found = facts('en', mode, Number(id)).filter((f) => /Inherited by Mech/.test(f.text!))
      assert.equal(found.length, groups.length, `${id} ${mode}`)
      groups.forEach((group, i) => {
        assert.equal(facts('en', mode, Number(id))[i], found[i])
        if (/All Stats/.test(found[i].text!)) assert.equal(group.length, 8)
        else assert.deepEqual(words.filter(([word]) => word.test(found[i].text!)).map(([, a]) => a), group, `${id} ${mode}`)
      })
      assert.deepEqual(facts('es', mode, Number(id)).map((f) => f.percent), facts('en', mode, Number(id)).map((f) => f.percent))
    }
    assert.deepEqual(facts('en', mode, CANNONS).map((f) => f.text), ['Critical Chance Increase'])
  }
  // No other trait of the engineer changes what the mech takes.
  const others = [...raw.en.traits.values()].filter((t) => t.facts?.some((f) => /Inherited by Mech/.test(f.text ?? ''))).map((t) => t.id)
  assert.deepEqual(others.sort(), Object.keys(SHARES).map(Number).sort())
})

// Whole builds

interface Worn {
  specs: [id: number, traits: number[]][]
  weapons: [main: string, off?: string]
  stat: number
  rune: number
  food: number
  utility?: number | null
}

function look({ specs, weapons: [main, off], stat, rune, food, utility = null }: Worn, mode: Mode, play: Partial<Play> = {}) {
  const p = engineer[mode]
  let build = setAllStats({ ...emptyBuild(), mode }, stat)
  specs.forEach(([id, traits], line) => {
    build = setSpec(p, build, line, id)
    const { major_traits } = p.specializations.get(id)!
    for (const t of traits) build = toggleTrait(build, line, Math.floor(major_traits.indexOf(t) / 3), t)
  })
  let view = setWeapon(p, viewOf(build, false), 0, 'main', main)
  if (off) view = setWeapon(p, view, 0, 'off', off)
  build = setCore(setRuneCount(addRune(fromView(build, view), rune), rune, 6), 96613)
  build = setNourishment(setNourishment(build, 'food', food), 'utility', utility)
  return now(p, build, { ...newPlay(), ...play }, gear)
}

const POWER: Worn = {
  specs: [[6, [514, 1944, 1541]], [38, [1878, 2006, 510]], [70, [CANNONS, DISTRIBUTOR, 2292]]],
  weapons: ['Rifle'], stat: 161, rune: 24836, food: 41569, utility: 9443,
}
const SUPPORT: Worn = {
  specs: [[47, [394, 1678, 1680]], [29, [396, 521, 473]], [70, [2296, CHANNELING, 2281]]],
  weapons: ['Mace', 'Shield'], stat: 1345, rune: 24842, food: 68634,
}

/**
 * What gw2skills.net's editor shows (version 9.1.7, game data of 2026-11-10, read on 2026-12-31): the nine attributes in the
 * order of `ALL_ATTRIBUTES` and the health, yours and the mech's. It has no limits, so power, where these builds reach one,
 * is apart.
 */
const REFERENCE: [name: string, worn: Worn, mode: Mode, you: number[], mech: number[], power?: [theirs: number, ours: number]][] = [
  ['power', POWER, 'pve', [2791, 1960, 1000, 1501, 1255, 120, 150, 0, 0, 20932], [2395, 1960, 2000, 2501, 627, 60, 75, 0, 0, 30932], [2395, 2250]],
  ['power', POWER, 'wvw', [2791, 1960, 1000, 1266, 1255, 120, 60, 0, 0, 18582], [1837, 1568, 1500, 1633, 376, 36, 18, 0, 0, 22252], [1837, 1750]],
  ['support', SUPPORT, 'pve', [2381, 1000, 1000, 1235, 0, 0, 0, 1201, 1361, 18272], [2190, 1, 2000, 2235, 0, 0, 0, 1801, 1361, 28272]],
  ['support', SUPPORT, 'wvw', [2381, 1000, 1000, 1000, 0, 0, 0, 1036, 1361, 15922], [1714, 1, 1500, 1500, 0, 0, 0, 828, 1088, 20922]],
]

for (const [name, worn, mode, you, theirs, power] of REFERENCE) {
  test(`a ${name} build has the mech of gw2skills.net in ${mode}${power ? ', but for the limit of its power' : ''}`, () => {
    const { totals, mech: m } = look(worn, mode)
    assert.deepEqual([...ALL_ATTRIBUTES.map((a) => totals.attributes[a]), totals.health], you)
    const [first, ...rest] = [...ALL_ATTRIBUTES.map((a) => m!.attributes[a].value), m!.health.value]
    assert.deepEqual([first, ...rest], [power ? power[1] : theirs[0], ...theirs.slice(1)])
  })
}

// gw2skills.net adds 20 % in PvE and 25 % in WvW that no trait explains, to every mech: 90.70, 62.03, 25 and 30 in these
// builds. ArenaNet's notes of 2022-06-28 and the English wiki say 5 %, and 25 % or 10 % with Jade Cannons.
test("the mech's critical chance follows ArenaNet's notes, and not gw2skills.net", () => {
  assert.deepEqual(REFERENCE.map(([, worn, mode]) => look(worn, mode).mech!.critChance.value), [70.71, 37.04, 5, 5])
})

// gw2skills.net gives it half of your might: 2470 with 5 stacks. ArenaNet's notes of 2021-11-30 say that it takes none.
test('might changes you and not the mech; what else is active does', () => {
  const plain = look(SUPPORT, 'pve')
  const mighty = look(SUPPORT, 'pve', { boons: { Might: 25 } })
  assert.equal(mighty.totals.attributes.Power, plain.totals.attributes.Power + 750)
  assert.deepEqual(mighty.mech, plain.mech)
  // No Scope: 150 of ferocity with fury.
  const scoped = { ...POWER, specs: POWER.specs.map(([id, traits]): Worn['specs'][number] => [id, traits.map((t) => (t === 2006 ? 1923 : t))]) }
  const ferocity = (boons: Record<string, number>) => look(scoped, 'pve', { boons }).mech!.attributes.CritDamage.value
  assert.equal(ferocity({ Fury: 1 }), ferocity({}) + 75)
})

test('there is no mech underwater, nor without the mechanist', () => {
  assert.ok(look(POWER, 'pve').keys.some((k) => k.skill?.id === CRASH_DOWN))
  const water = look(POWER, 'pve', { underwater: true })
  assert.equal(water.mech, undefined)
  assert.ok(water.keys.every((k) => k.skill?.id !== CRASH_DOWN))
  assert.equal(look({ ...POWER, specs: POWER.specs.slice(0, 2) }, 'pve').mech, undefined)
})
