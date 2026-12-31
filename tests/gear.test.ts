// The gear rules and the attribute maths, against the real saved data.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import type { Fact, GearFile } from '../scripts/data/types.ts'
import {
  addRune, copyToPart, ARMOUR, boonsThatCount, byWeight, CONDITIONAL, countOf, fitting, infusionLimit,
  infusionRoom, parseNourishment, parseRuneBonus, parseSigil, replaceCount, setAllStats, setCore, setExotic, setInfusions, setNourishment,
  NOT_COUNTED, setRelic, setRuneCount, setSigil, setStat, SIGNETS, statOptions, totals, TRAITS, TRINKETS, weaponPieces,
} from '../src/gear.ts'
import {
  emptyBuild, fromView, setLegend, setSkill, setSpec, setWeapon, toggleTrait, toProfession, viewOf, weaponOptions, type Build,
} from '../src/game.ts'
import { setLang } from '../src/i18n.ts'
import { SITUATIONS, situationsOf, toggleSituation } from '../src/situations.ts'
import { situationText } from '../src/gain-text.ts'
import { upgradeName } from '../src/words.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/es/${path}`, import.meta.url), 'utf8'))
const gear: GearFile = await read('gear.json')
const ids: string[] = (await read('index.json')).professions.map((p: { id: string }) => p.id)
const professions = (await Promise.all(ids.map((id) => read(`professions/${id}.json`)))).map(toProfession)
const get = (id: string) => professions.find((p) => p.id === id)!
const stat = (name: string) => gear.stats.find((s) => s.name === name)!.id
const rune = (name: string) => gear.runes.find((r) => r.name === `Runa superior ${name}`)!.id
const sigil = (name: string) => gear.sigils.find((s) => s.name === `Sello superior ${name}`)!.id
const eat = (build: Build, food: string | null, utility: string | null = null) => {
  const id = (list: 'food' | 'utility', name: string | null) => (name === null ? null : gear[list].find((x) => x.name === name)!.id)
  return setNourishment(setNourishment(build, 'food', id('food', food)), 'utility', id('utility', utility))
}
const round = (n: number) => Math.round(n * 100) / 100

test('professions go by armour, as in the game', () => {
  assert.deepEqual(byWeight(professions).map((p) => p.id), [
    'Guardian', 'Warrior', 'Revenant', 'Engineer', 'Ranger', 'Thief', 'Elementalist', 'Mesmer', 'Necromancer',
  ])
})

/** A profession with one weapon set, the same combination everywhere and some traits. */
function wear(id: string, combination: string, main: string, off: string | null = null, specs: [number, number[]][] = []) {
  const p = get(id)
  let build = setAllStats(emptyBuild(), stat(combination))
  build = setWeapon(p, build, 0, 'main', main)
  if (off) build = setWeapon(p, build, 0, 'off', off)
  specs.forEach(([spec, traits], line) => {
    build = setSpec(p, build, line, spec)
    for (const trait of traits) {
      const tier = Math.floor(p.specializations.get(spec)!.major_traits.indexOf(trait) / 3)
      build = toggleTrait(build, line, tier, trait)
    }
  })
  return build
}
const sum = (id: string, build: Build, set = 0) => totals(get(id), build, gear, set)

test('without gear, only the base values', () => {
  const guardian = sum('Guardian', emptyBuild())
  assert.deepEqual(guardian.attributes, {
    Power: 1000, Precision: 1000, Toughness: 1000, Vitality: 1000,
    CritDamage: 0, ConditionDamage: 0, ConditionDuration: 0, BoonDuration: 0, Healing: 0,
  })
  assert.deepEqual(
    [guardian.health, guardian.armor, guardian.critChance, guardian.critDamage, guardian.conditionDuration],
    [11645, 1000, 5, 150, 0],
  )
  assert.deepEqual(ids.map((id) => sum(id, emptyBuild()).health).sort((a, b) => a - b),
    [11645, 11645, 11645, 15922, 15922, 15922, 15922, 19212, 19212])
})

test('a full ascended Berserker set, worked out by hand', () => {
  // Power: armour 63+47+141+47+94+47 = 439, back 63, accessories 2×110, amulet 157, rings 2×126, greatsword 251.
  const power = 439 + 63 + 220 + 157 + 252 + 251
  // Precision and ferocity: armour 45+34+101+34+67+34 = 315, back 40, 2×74, 108, 2×85, greatsword 179.
  const minor = 315 + 40 + 148 + 108 + 170 + 179
  assert.deepEqual([power, minor], [1382, 960])
  const { attributes, critChance, critDamage, armor, health } = sum('Warrior', wear('Warrior', 'de berserker', 'Greatsword'))
  assert.deepEqual([attributes.Power, attributes.Precision, attributes.CritDamage], [2382, 1960, 960])
  assert.equal(round(critChance), 50.71) // 5 + 960 / 21
  assert.equal(critDamage, 214) // 150 + 960 / 15
  assert.equal(armor, 1000 + 127 + 127 + 381 + 191 + 254 + 191)
  assert.equal(health, 19212)
})

test('two one-handed weapons give what each one shows, and a shield also protects', () => {
  const plain = sum('Guardian', wear('Guardian', 'de berserker', 'Sword'))
  const shield = sum('Guardian', wear('Guardian', 'de berserker', 'Sword', 'Shield'))
  assert.equal(shield.attributes.Power - plain.attributes.Power, 125)
  assert.equal(shield.armor - plain.armor, 64)
})

test('only the active weapon set counts', () => {
  const p = get('Warrior')
  let build = setWeapon(p, wear('Warrior', 'de berserker', 'Greatsword'), 1, 'main', 'Axe')
  build = setSigil(build, 1, 0, sigil('de precisión'))
  assert.equal(sum('Warrior', build, 0).attributes.Power - sum('Warrior', build, 1).attributes.Power, 251 - 125)
  assert.equal(round(sum('Warrior', build, 0).critChance), 50.71)
  assert.equal(sum('Warrior', build, 1).critChance, 53.47) // 5 + (960 - 179 + 90) / 21 + 7 = 53.476, cut
})

test('every profession can be fully geared, with each weapon and combination', () => {
  for (const p of professions) {
    for (const main of weaponOptions(p, 'main')) {
      let build = wear(p.id, 'celestial', main)
      for (const off of weaponPieces(p, build, 0)[0].sigils.length === 1 ? weaponOptions(p, 'off') : [null]) {
        build = setWeapon(p, build, 0, 'off', off)
        const pieces = weaponPieces(p, build, 0)
        assert.deepEqual(pieces.flatMap((w) => w.sigils), [0, 1], `${p.id} ${main} ${off}`)
        const { attributes } = sum(p.id, build)
        assert.ok(attributes.Healing > 550 && attributes.Power === attributes.Healing + 1000, `${p.id} ${main} ${off}`)
      }
    }
    for (const { slot } of [...ARMOUR, ...TRINKETS]) assert.ok(statOptions(gear, slot).length >= 39, slot)
  }
})

test('old trinket combinations are not offered for armour or weapons', () => {
  const has = (slot: string) => statOptions(gear, slot).some((s) => s.name === 'de berserker y de valquiria')
  assert.deepEqual([has('Ring'), has('Back'), has('Coat'), has('Axe')], [true, true, false, false])
})

test('one combination everywhere, then a different piece', () => {
  const build = setStat(setAllStats(emptyBuild(), stat('de berserker')), 'Amulet', stat('de víbora'))
  assert.equal(Object.keys(build.gear.stats).length, 19)
  assert.equal(sum('Thief', build).attributes.ConditionDamage, 133)
  assert.equal(setStat(build, 'Amulet', null).gear.stats.Amulet, undefined)
})

test('the first rune fills the six places, and others take what is left', () => {
  const [scholar, eagle] = [rune('del erudito'), rune('del águila')]
  let build = addRune(emptyBuild(), scholar)
  assert.deepEqual(build.gear.runes, [{ id: scholar, count: 6 }])
  assert.equal(addRune(build, eagle), build)
  build = addRune(setRuneCount(build, scholar, 4), eagle)
  assert.deepEqual(build.gear.runes.map((r) => r.count), [4, 2])
  assert.equal(setRuneCount(build, eagle, 6).gear.runes[1].count, 2)
  assert.equal(countOf(build.gear.runes), 6)
  assert.deepEqual(replaceCount(build.gear.runes, eagle, rune('de Lyssa'))[1], { id: rune('de Lyssa'), count: 2 })
})

test('runes give the bonuses of as many as there are', () => {
  const build = addRune(emptyBuild(), rune('de los afligidos'))
  const all = sum('Necromancer', build)
  assert.equal(all.attributes.ConditionDamage, 175)
  assert.equal(all.conditionDuration, 10)
  assert.deepEqual(all.durations, [{ id: 'Poison', value: 20 }, { id: 'Bleeding', value: 30 }])
  const three = sum('Necromancer', setRuneCount(build, rune('de los afligidos'), 3))
  assert.equal(three.attributes.ConditionDamage, 75)
  assert.deepEqual(three.durations, [{ id: 'Poison', value: 10 }])
  assert.equal(sum('Necromancer', addRune(emptyBuild(), rune('del viajero'))).attributes.BoonDuration, 36)
})

test('understands every rune bonus', () => {
  const unknown = gear.runes.flatMap((r) => (r.bonuses ?? []).filter((b) => !parseRuneBonus(b)).map((b) => `${r.name}: ${b}`))
  assert.deepEqual(unknown, [])
  for (const { name, bonuses } of gear.runes) assert.equal(bonuses?.length, 6, name)
})

test('knows which sigils have a fixed bonus', () => {
  const fixed = gear.sigils.filter((s) => parseSigil(s.description!)).map((s) => s.name.replace('Sello superior de ', ''))
  assert.deepEqual(fixed.sort(), [
    'Sello superior de los demonios'.replace('Sello superior de ', ''), 'agonía', 'ardor', 'cojera', 'concentración',
    'congelación', 'debilidad', 'malicia', 'parálisis', 'peligro', 'precisión', 'veneno',
  ].sort())
  // Any other sigil that speaks of a lasting effect or a critical chance needs a look.
  const missed = gear.sigils.filter((s) => !parseSigil(s.description!) && /^\+.*(duración|probabilidad)|^Aumenta/.test(s.description!))
  assert.deepEqual(missed.map((s) => s.name), [])
})

test('two equal sigils count once', () => {
  let build = wear('Thief', 'de berserker', 'Dagger', 'Dagger')
  build = setSigil(setSigil(build, 0, 0, sigil('de malicia')), 0, 1, sigil('de malicia'))
  assert.equal(sum('Thief', build).conditionDuration, 10)
  build = setSigil(build, 0, 1, sigil('de ardor'))
  assert.deepEqual(sum('Thief', build).durations, [{ id: 'Burning', value: 30 }])
})

test('traits: fixed bonuses, bonuses of the weapon, and conversions that do not chain', () => {
  // Zeal, "Hoja entusiasta": 120 power, and 120 more with a greatsword.
  const zeal = (weapon: string) => sum('Guardian', wear('Guardian', 'de berserker', weapon, null, [[42, [653]]])).attributes.Power
  assert.equal(zeal('Greatsword'), 2382 + 240)
  assert.equal(zeal('Staff'), 2382 + 120)
  // Strength, "Gran fortaleza": 10 % of power goes to vitality and ferocity.
  const great = sum('Warrior', wear('Warrior', 'de berserker', 'Greatsword', null, [[4, [1449]]]))
  assert.deepEqual([great.attributes.Vitality, great.attributes.CritDamage, great.health], [1238, 1198, 21592])
  assert.equal(round(great.critChance), 55.71) // The line's fixed trait adds 5 %.
  // Harbinger: vitality to ferocity doesn't count the vitality that comes from power.
  const p = get('Necromancer')
  const spite = [...p.specializations.values()].find((s) => s.major_traits.includes(829))!.id
  const harbinger = [...p.specializations.values()].find((s) => s.major_traits.includes(2192))!.id
  const chain = sum('Necromancer', wear('Necromancer', 'de berserker', 'Staff', null, [[spite, [829]], [spite, []], [harbinger, [2192]]]))
  assert.equal(chain.attributes.Vitality, 1240 + 238)
  assert.equal(chain.attributes.CritDamage, 960 + Math.round(1240 * 0.13))
})

test('health percentage and the legends of a conduit', () => {
  const p = get('Revenant')
  const herald = [...p.specializations.values()].find((s) => s.minor_traits.includes(1737))!.id
  assert.equal(sum('Revenant', setSpec(p, emptyBuild(), 2, herald)).health, Math.round(15922 * 1.1))
  const conduit = [...p.specializations.values()].find((s) => s.minor_traits.includes(2331))!.id
  const build = setLegend(setLegend(setSpec(p, emptyBuild(), 2, conduit), 0, 'Legend2'), 1, 'Legend3')
  const { attributes } = sum('Revenant', build)
  assert.deepEqual([attributes.Power, attributes.CritDamage, attributes.Toughness, attributes.Vitality], [1075, 75, 1150, 1150])
})

test('what depends on the situation counts only while it is on', () => {
  const build = wear('Guardian', 'de berserker', 'Sword', null, [[16, [1683]]])
  const during = (situations: string[]) => totals(get('Guardian'), build, gear, 0, { situations })
  const [off, on] = [during([]), during(['568'])]
  assert.deepEqual(off.situations.map((s) => [s.key, s.on]), [['568', false]])
  assert.equal(round(on.critChance - off.critChance), 10)
  assert.deepEqual(on.effects.filter((e) => e.kind === 'situation').map((e) => e.id), [568])
  assert.deepEqual(during(['1215']).attributes, off.attributes)
})

test('traits that share a situation go on together, and percentages read the total', () => {
  const p = get('Warrior')
  const berserker = [...p.specializations.values()].find((s) => s.minor_traits.includes(2046))!.id
  let build = setSpec(p, emptyBuild(), 2, berserker)
  build = toggleTrait(toggleTrait(build, 2, 0, 2049), 2, 1, 2011)
  const [off, on] = [[], ['berserk']].map((situations) => totals(p, build, gear, 0, { situations }))
  assert.deepEqual(on.situations.map((s) => [s.key, s.traits.length]), [['berserk', 3]])
  // 12 % of 1000 precision, twice; and of the 300 more power too.
  assert.deepEqual([off.attributes.CritDamage, on.attributes.CritDamage, on.attributes.Power], [120, 240, 1300])
  assert.equal(on.attributes.ConditionDamage, 150 + 2 * 0.12 * 1300)
  assert.equal(round(on.critChance - off.critChance), 15)
  const e = get('Elementalist')
  const catalyst = [...e.specializations.values()].find((s) => s.minor_traits.includes(2250))!.id
  const strong = toggleTrait(setSpec(e, emptyBuild(), 2, catalyst), 2, 2, 2241)
  assert.equal(totals(e, strong, gear, 0, { situations: ['empowered'] }).attributes.Power, 1200)
  setLang('es')
  assert.equal(situationText(sum('Elementalist', strong).situations[0]).replace(/\u00a0/g, ' '), '+20 % a todos los atributos')
})

test('blight takes health, and only one part of the health can be on', () => {
  const p = get('Necromancer')
  const harbinger = [...p.specializations.values()].find((s) => s.minor_traits.includes(2183))!.id
  const build = setSpec(p, emptyBuild(), 2, harbinger)
  const health = (mode: Build['mode'], situations: string[]) => totals(p, { ...build, mode }, gear, 0, { situations }).health
  assert.deepEqual([health('pve', []), health('pve', ['2183']), health('wvw', ['2183'])], [21612, 16209, 13508])
  assert.deepEqual(toggleSituation(['1931.0', 'carapace'], '1931.2'), ['carapace', '1931.2'])
  assert.deepEqual(toggleSituation(['1931.2'], '1931.2'), [])
})

test("the situations' numbers are in the game's data", () => {
  const traits = new Map(professions.flatMap((p) => [...p.traits]))
  // Counted with all their stacks, or only in the text of an effect: those are the English wiki's.
  const wiki = new Set([263, 1503, 1541, 1892, 708, 856, 855, 2183, 2056, 2353, 2250, 2241, 2377, 2334, 2331, 1336, 1344, 1346, 2236, 2031])
  for (const id of Object.keys(SITUATIONS).map(Number)) {
    assert.ok(traits.has(id), `${id}`)
    if (wiki.has(id)) continue
    const values = traits.get(id)!.facts!.map((f) => Number(f.value ?? f.percent))
    for (const mode of ['pve', 'pvp', 'wvw'] as const) {
      for (const { add, critChance } of situationsOf([id], mode)) {
        for (const value of [...Object.values(add), critChance].filter(Boolean)) assert.ok(values.includes(value), `${id} ${mode}: ${value}`)
      }
    }
  }
})

test('names the trait whose number is not sure', () => {
  const p = get('Elementalist')
  const evoker = [...p.specializations.values()].find((s) => s.minor_traits.includes(2382))!.id
  const build = setSpec(p, emptyBuild(), 2, evoker)
  assert.deepEqual([sum('Elementalist', { ...build, familiar: 'Fire' }).uncounted, sum('Elementalist', { ...build, familiar: 'Air' }).uncounted], [[2382], []])
})

test('long durations stop at 100 %', () => {
  const p = get('Necromancer')
  let build = setAllStats(emptyBuild(), stat('de repartidor'))
  build = setSigil(setWeapon(p, build, 0, 'main', 'Staff'), 0, 0, sigil('de malicia'))
  build = addRune(build, rune('del liche'))
  const { conditionDuration, attributes } = sum('Necromancer', build)
  assert.equal(attributes.ConditionDuration, 1382)
  assert.equal(conditionDuration, 100)
  assert.equal(setRelic(build, 1).gear.relic, 1)
})

test("each trait's numbers are still in the saved data", () => {
  const facts = new Map(professions.flatMap((p) => [...p.traits.values()].map((t) => [t.id, { p, facts: (t.facts ?? []) as Fact[] }])))
  for (const [id, trait] of Object.entries(TRAITS)) {
    const found = facts.get(Number(id))
    assert.ok(found, `trait ${id} is gone`)
    if (trait.unlisted) continue
    const has = (what: string, test: (f: Fact) => boolean) =>
      assert.ok(found.facts.some(test), `${found.p.id} ${id}: no fact for ${what}`)
    for (const points of [trait.add, trait.wielding?.add]) {
      for (const [attribute, value] of Object.entries(points ?? {})) {
        has(`${attribute} ${value}`, (f) => f.type === 'AttributeAdjust' && f.value === value && [attribute, 'None'].includes(f.target as string))
      }
    }
    for (const [from, to, percent] of trait.convert ?? []) {
      has(`${from} > ${to} ${percent}`, (f) => f.type === 'BuffConversion' && f.source === from && f.target === to && f.percent === percent)
    }
    for (const percent of [trait.critChance, trait.health]) {
      if (percent) has(`${percent} %`, (f) => f.type === 'Percent' && f.percent === percent)
    }
    for (const weapon of trait.wielding?.weapons ?? []) assert.ok(gear.slots.some((s) => s.id === weapon), weapon)
  }
})

test('every trait that touches an attribute was looked at', () => {
  // Bonuses for pets, mechs and life siphoning, which use the same kind of fact.
  const notYours = new Set([783, 788, 909, 1016, 1065, 1130, 1300, 1696, 1705, 1755, 1844, 1900, 1974, 2161, 2279, 2290])
  const missed: string[] = []
  for (const p of professions) {
    for (const { id, name, facts } of p.traits.values()) {
      if (TRAITS[id] || CONDITIONAL[id] || SITUATIONS[id] || NOT_COUNTED[id] || notYours.has(id)) continue
      const touches = (facts ?? []).some((f) =>
        f.type === 'BuffConversion' ||
        (f.type === 'AttributeAdjust' && !(f.target === 'Healing' && !/^Poder/.test(f.text ?? '')) ) ||
        (f.type === 'Percent' && /probabilidad de daño crítico/i.test(f.text ?? '')))
      if (touches) missed.push(`${p.id} ${id} ${name}`)
    }
  }
  assert.deepEqual(missed, [])
})

test("each conditional trait's numbers are still in the saved data", () => {
  const traits = new Map(professions.flatMap((p) => [...p.traits]))
  // The API names Weaver's four attunement bonuses, the evoker's better boons and "Notoriedad", but gives no numbers.
  for (const [id, conditions] of Object.entries(CONDITIONAL).filter(([id]) => !['2081', '2382', '1765'].includes(id))) {
    const facts = (traits.get(Number(id))?.facts ?? []) as Fact[]
    for (const { add = {}, critChance } of conditions) {
      for (const [attribute, value] of Object.entries(add)) {
        assert.ok(facts.some((f) => f.type === 'AttributeAdjust' && f.target === attribute && f.value === value), `${id}: ${attribute} ${value}`)
      }
      if (critChance) assert.ok(facts.some((f) => f.type === 'Percent' && f.percent === critChance), `${id}: ${critChance} %`)
    }
  }
})

test('every signet with a number exists, and its text speaks of that attribute', () => {
  const WORDS: Record<string, RegExp> = {
    Power: /potencia/i, Precision: /precisión|crítico/i, Toughness: /dureza/i, CritDamage: /ferocidad/i,
    ConditionDamage: /daño de condición/i, ConditionDuration: /pericia/i, BoonDuration: /concentración/i,
  }
  const skills = new Map(professions.flatMap((p) => [...p.skills]))
  for (const [id, points] of Object.entries(SIGNETS)) {
    const passive = skills.get(Number(id))!.description!.split(/Sello activo/)[0]
    for (const attribute of Object.keys(points)) assert.match(passive, WORDS[attribute], `${id} ${passive}`)
  }
})

test('signets count while equipped, and a trait makes them better', () => {
  const p = get('Guardian')
  const plain = wear('Guardian', 'de berserker', 'Greatsword')
  const signet = setSkill(plain, 1, 9093)
  assert.equal(sum('Guardian', signet).attributes.Power - sum('Guardian', plain).attributes.Power, 180)
  const better = toggleTrait(setSpec(p, signet, 0, 16), 0, 2, 579)
  assert.equal(totals(p, better, gear, 0).effects[0].points.Power, 216)
})

test('boons raise attributes, and so do the traits that wait for them', () => {
  const p = get('Warrior')
  const plain = wear('Warrior', 'de berserker', 'Greatsword')
  const now = (build: Build, boons: Record<string, number>) => totals(p, build, gear, 0, { boons })
  assert.equal(now(plain, { Might: 25 }).attributes.Power, 2382 + 750)
  assert.equal(now(plain, { Might: 25 }).attributes.ConditionDamage, 750)
  assert.equal(round(now(plain, { Fury: 1 }).critChance), 75.71)
  // "Fuerza titánica": 10 more power with each stack of might.
  const pinnacle = wear('Warrior', 'de berserker', 'Greatsword', null, [[4, []]])
  assert.equal(now(pinnacle, { Might: 10 }).attributes.Power, 2382 + 400)
  assert.deepEqual([...boonsThatCount(p, plain)], ['Might', 'Fury'])
  assert.ok(boonsThatCount(get('Guardian'), wear('Guardian', 'de berserker', 'Sword', null, [[16, [1683]]])).has('Resolution'))
})

test('the attunement and the shroud count only while they last', () => {
  const p = get('Elementalist')
  const line = [...p.specializations.values()].find((s) => [...s.minor_traits, ...s.major_traits].includes(320))!.id
  const build = setSpec(p, emptyBuild(), 0, line)
  const power = (attunements: string[]) => totals(p, build, gear, 0, { attunements }).attributes.Power
  assert.deepEqual([power(['Fire']), power(['Water'])], [1150, 1000])
})

test('underwater, the breather and the underwater weapon take the place of the others', () => {
  const p = get('Guardian')
  const land = setSigil(wear('Guardian', 'de berserker', 'Greatsword'), 0, 0, sigil('de malicia'))
  let view = viewOf(land, true)
  assert.deepEqual(weaponPieces(p, view, 0), [])
  view = setWeapon(p, view, 0, 'main', 'Trident')
  assert.deepEqual(weaponPieces(p, view, 0), [{ place: 'water1', slot: 'Trident', sigils: [0, 1] }])
  const build = fromView(land, view)
  assert.equal(build.weapons[0].main, 'Greatsword')
  assert.equal(build.water.weapons[0].main, 'Trident')
  assert.deepEqual([sum('Guardian', build).conditionDuration, sum('Guardian', viewOf(build, true)).conditionDuration], [10, 0])
  const bare = viewOf(setStat(build, 'HelmAquatic', null), true)
  assert.equal(sum('Guardian', viewOf(build, true)).attributes.Power - sum('Guardian', bare).attributes.Power, 63)
})

test('traits that change what a boon gives', () => {
  const now = (id: string, build: Build) => totals(get(id), build, gear, 0, { boons: { Might: 25, Fury: 1 } })
  // "Notoriedad": 40 power and 20 condition damage a stack, instead of 30 and 30.
  const rev = toggleTrait(setSpec(get('Revenant'), emptyBuild(), 0, 15), 0, 1, 1765)
  assert.equal(now('Revenant', rev).attributes.Power, 2000)
  assert.equal(now('Revenant', rev).attributes.ConditionDamage, 500)
  // An evoker's hare makes fury better; the other familiars don't.
  const evoker = setSpec(get('Elementalist'), emptyBuild(), 2, 80)
  assert.equal(now('Elementalist', { ...evoker, familiar: 'Air' }).critChance, 45)
  assert.equal(now('Elementalist', { ...evoker, familiar: 'Air' }).attributes.CritDamage, 75)
  assert.equal(now('Elementalist', { ...evoker, familiar: 'Water' }).critChance, 30)
})

test('a piece goes on the rest of its part, with its rune or sigils, and on nothing else', () => {
  const [viper, zerk] = [stat('de víbora'), stat('de berserker')]
  const [rune, other] = gear.runes.map((r) => r.id)
  let build = setStat(setAllStats(emptyBuild(), zerk), 'Coat', viper)
  build = setRuneCount(addRune(build, other), other, 2)
  build = addRune(build, rune) // On the third piece, the coat, and the rest.
  const armour = copyToPart(build, 'Coat')
  assert.deepEqual(armour.gear.runes, [{ id: rune, count: 6 }])
  assert.deepEqual([armour.gear.stats.Helm, armour.gear.stats.HelmAquatic, armour.gear.stats.Ring1, armour.gear.stats.main1], [viper, viper, zerk, zerk])

  const trinkets = copyToPart(setStat(build, 'Back', viper), 'Back')
  assert.deepEqual([trinkets.gear.stats.Amulet, trinkets.gear.stats.Helm, trinkets.gear.stats.main1], [viper, zerk, zerk])

  const [first, second] = gear.sigils.map((s) => s.id)
  const armed = setSigil(setSigil(setStat(build, 'main2', viper), 1, 0, first), 0, 1, second)
  const weapons = copyToPart(armed, 'main2', { set: 1 })
  assert.deepEqual([weapons.gear.stats.off1, weapons.gear.stats.water1, weapons.gear.stats.Helm], [viper, viper, zerk])
  assert.deepEqual(weapons.gear.sigils, [[first, second], [first, null]], 'an empty place does not empty the others')
  assert.deepEqual(weapons.water.sigils, [[first, null], [first, null]])
})

test('exotic pieces give their own points, armour and jewels', () => {
  const p = get('Warrior')
  const zerk = stat('de berserker')
  const none = { ...emptyBuild(), weapons: [{ main: 'Greatsword', off: null }, { main: null, off: null }] } as Build
  /** What one exotic piece gives, by the numbers of the English wiki's "Attribute combinations" and jewels. */
  const of = (place: string) => totals(p, setExotic(setStat(none, place, zerk), [place], true), gear, 0).attributes
  const cases: [string, number, number][] = [
    ['Coat', 134, 96], ['Helm', 60, 43], ['main1', 239, 171], ['Amulet', 120 + 25, 85 + 15], ['Ring1', 90 + 25, 64 + 15], ['Accessory2', 75 + 25, 53 + 15],
  ]
  for (const [place, power, precision] of cases) assert.deepEqual([of(place).Power - 1000, of(place).Precision - 1000], [power, precision], place)
  const armor = (exotic: boolean) => totals(p, setExotic(setAllStats(none, zerk), ['Coat'], exotic), gear, 0).armor
  assert.ok(armor(true) < armor(false))
})

test('a combination without a jewel of its own gives none', () => {
  const soldier = gear.stats.find((s) => s.name === 'de soldado')!
  assert.ok(soldier.attributes.every((a) => !a.jewel))
  const four = gear.stats.find((s) => s.id === 1130)!
  assert.deepEqual(four.attributes.map((a) => a.jewel), [20, 10, 20, 10])
  const all = gear.stats.find((s) => s.attributes.length === 9)!
  assert.deepEqual(all.attributes.filter((a) => !a.jewel).map((a) => a.attribute).sort(), ['BoonDuration', 'ConditionDuration'])
})

test('infusions have room on ascended pieces only', () => {
  const p = get('Warrior')
  const build = { ...emptyBuild(), weapons: [{ main: 'Greatsword', off: null }, { main: 'Axe', off: 'Mace' }] } as Build
  assert.equal(infusionRoom(p, build, 0), 18)
  assert.equal(infusionRoom(p, build, 1), 18)
  assert.equal(infusionRoom(p, viewOf(build, true), 0), 18)
  const less = (...places: string[]) => infusionRoom(p, setExotic(build, places, true), 0)
  assert.deepEqual([less('Helm'), less('Back'), less('Accessory1'), less('Ring2'), less('Amulet'), less('main1'), less('off1')], [17, 16, 17, 15, 18, 16, 18])
  assert.equal(infusionRoom(p, setExotic(build, ['main2'], true), 1), 17)
  // The other set still takes them all.
  assert.equal(infusionLimit(p, setExotic(build, ['main1'], true)), 18)
  assert.deepEqual(fitting([{ id: 'Power', count: 10 }, { id: 'Healing', count: 8 }], 12), [{ id: 'Power', count: 10 }, { id: 'Healing', count: 2 }])

  const full = setInfusions(build, [{ id: 'Power', count: 18 }])
  const power = (b: Build, set = 0) => totals(p, b, gear, set).attributes.Power
  assert.equal(power(full), 1090)
  assert.equal(power(setExotic(full, ['main1'], true)), 1080)
  assert.equal(power(setExotic(full, ['main1'], true), 1), 1090)
  assert.equal(power({ ...full, mode: 'wvw' }), 1090)
  assert.equal(power({ ...full, mode: 'pvp' }), 1000)
})

test('copying a piece to its part takes the rarity too', () => {
  const build = setExotic(emptyBuild(), ['Ring1', 'Helm'], true)
  const copied = copyToPart(build, 'Ring1')
  assert.deepEqual(copied.gear.exotic, ['Helm', ...TRINKETS.map((x) => x.place)])
  assert.deepEqual(copyToPart(copied, 'Coat').gear.exotic, TRINKETS.map((x) => x.place))
})

test('food adds its points, and an enhancement converts them too', () => {
  const plain = wear('Warrior', 'de berserker', 'Greatsword')
  const before = sum('Warrior', plain).attributes
  const steak = sum('Warrior', eat(plain, 'Filete sous vide con lima y cilantro')).attributes
  assert.deepEqual([steak.Power - before.Power, steak.CritDamage - before.CritDamage, steak.Precision - before.Precision], [100, 70, 0])
  // 3 % of 1960 precision and 6 % of 960 ferocity, or of 1030 with the food.
  assert.equal(sum('Warrior', eat(plain, null, 'Piedra de afilar superior')).attributes.Power - before.Power, 116)
  assert.equal(sum('Warrior', eat(plain, 'Filete sous vide con lima y cilantro', 'Piedra de afilar superior')).attributes.Power - before.Power, 221)
})

test('a jade bot core adds its vitality, only in PvE', () => {
  const plain = wear('Guardian', 'de berserker', 'Greatsword')
  const [best] = gear.cores
  const gain = (mode: Build['mode'], id = best.id) => {
    const file = { ...gear, pvp: { amulets: [], runes: [], sigils: [], relics: [] } }
    const [now, before] = [setCore(plain, id), plain].map((b) => totals(get('Guardian'), { ...b, mode }, file, 0))
    return [now.attributes.Vitality - before.attributes.Vitality, now.health - before.health]
  }
  assert.equal(upgradeName(best.name).replace(/\s/, ' '), 'Rango 10') // Theirs has a space that doesn't break.
  assert.deepEqual(gain('pve'), [235, 2350])
  assert.deepEqual(gain('pve', gear.cores.at(-1)!.id), [100, 1000])
  assert.deepEqual([gain('wvw'), gain('pvp')], [[0, 0], [0, 0]])
})

test('PvP has no food, and the dishes of the Mists only work in WvW', () => {
  const build = eat(wear('Warrior', 'de berserker', 'Greatsword'), 'Filete sous vide infundido de nieblas con costra de pimienta negra')
  const power = (mode: Build['mode'], b = build) => sum('Warrior', { ...b, mode }).attributes.Power
  const none = eat(build, null)
  assert.deepEqual([power('pve') - power('pve', none), power('wvw') - power('wvw', none)], [0, 100])
  const usual = eat(build, 'Filete sous vide con lima y cilantro')
  const file = { ...gear, pvp: { amulets: [], runes: [], sigils: [], relics: [] } }
  const inPvp = (b: Build) => totals(get('Warrior'), { ...b, mode: 'pvp' }, file, 0).attributes
  assert.deepEqual(inPvp(usual), inPvp(none))
})

test('reads the points of every food and enhancement, the same ones in both languages', async () => {
  const english: GearFile = JSON.parse(await readFile(new URL('../public/data/en/gear.json', import.meta.url), 'utf8'))
  for (const kind of ['food', 'utility'] as const) {
    gear[kind].forEach((x, i) => {
      const read = (lines: string[]) => lines.map((line) => JSON.stringify(parseNourishment(line))).filter(Boolean).sort()
      assert.deepEqual(read(x.bonuses!), read(english[kind][i].bonuses!), x.name)
    })
  }
  // A line that looks like points at all times and isn't read would be missing from the totals.
  const missed = [...english.food, ...english.utility].flatMap((x) => x.bonuses!)
    .filter((line) => /^\+\d+ [a-z ]+$/i.test(line) || /Equal to/.test(line)).filter((line) => !parseNourishment(line))
  assert.deepEqual([...new Set(missed)], ['+150 Fishing Power'])
})
