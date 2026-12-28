import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import type { GearFile } from '../scripts/data/types.ts'
import { emptyBuild, setRace, setSkill, skillOptions, toProfession, type Build } from '../src/game.ts'
import { parseRuneBonus, parseSigil, totals } from '../src/gear.ts'
import { fromLink, toLink } from '../src/link.ts'
import type { PvpFile } from '../src/modes.ts'
import { setMode, setPvp, setPvpSigil, withPvp } from '../src/pvp.ts'
import { restore } from '../src/state.ts'

const read = async (name: string) => JSON.parse(await readFile(new URL(`../public/data/${name}.json`, import.meta.url), 'utf8'))
const guardian = toProfession(await read('es/professions/Guardian'))
const own: GearFile = await read('es/gear')
const file: PvpFile = await read('pvp')
const gear = withPvp(own, file, 'es')
const { amulets, runes, sigils, relics } = gear.pvp!

const berserker = file.amulets.find((a) => a.name.en === 'Berserker Amulet')!.id
const scholar = file.runes.find((r) => r.name.en === 'Rune of the Scholar')!.id
const pvp = (): Build => setPvp(setMode(guardian, emptyBuild(), 'pvp'), { amulet: berserker, rune: scholar })

test('the PvP gear reads in both languages', () => {
  for (const lang of ['es', 'en'] as const) {
    const lists = withPvp(own, file, lang).pvp!
    for (const { name, bonuses } of lists.runes) {
      assert.equal(bonuses?.length, 6, name)
      for (const text of bonuses!) if (/^[+-]\d+\s?%? /.test(text)) assert.ok(parseRuneBonus(text), `${name}: ${text}`)
    }
    for (const { name, description } of lists.sigils) assert.ok(name && description, name)
  }
})

test('in PvP attributes come from the amulet and the rune, not from the gear', () => {
  const build = { ...pvp(), gear: { ...emptyBuild().gear, stats: { Helm: own.stats[0].id }, runes: [{ id: own.runes[0].id, count: 6 }] } }
  const { attributes } = totals(guardian, build, gear, 0)
  assert.equal(attributes.Power, 1000 + 1200 + 175)
  assert.equal(attributes.Precision, 1900)
  assert.equal(attributes.Vitality, 1000)
  // Guardians have 11 645 health with 1000 vitality; exotic heavy armour gives 1211 defence.
  assert.equal(totals(guardian, build, gear, 0).health, 11645)
  assert.equal(totals(guardian, build, gear, 0).armor, 1000 + 1211)
})

test('fury gives less outside PvE, and might the same', () => {
  const chance = (mode: Build['mode'], boons: Record<string, number>) => totals(guardian, { ...emptyBuild(), mode }, gear, 0, { boons })
  assert.equal(chance('pve', { Fury: 1 }).critChance, 30)
  assert.equal(chance('wvw', { Fury: 1 }).critChance, 25)
  assert.equal(chance('pvp', { Fury: 1 }).critChance, 25)
  assert.equal(chance('pvp', { Might: 25 }).attributes.Power, 1750)
})

test('celestial gives no expertise or concentration in WvW', () => {
  const all = own.stats.find((s) => s.attributes.length === 9 && s.slots.length === 4)!
  const of = (mode: Build['mode']) => totals(guardian, { ...emptyBuild(), mode, gear: { ...emptyBuild().gear, stats: { Coat: all.id } } }, gear, 0).attributes
  assert.ok(of('pve').BoonDuration > 0 && of('pve').ConditionDuration > 0)
  assert.deepEqual([of('wvw').BoonDuration, of('wvw').ConditionDuration], [0, 0])
  assert.equal(of('wvw').Power, of('pve').Power)
})

test('PvP takes the race skills away, and nothing else', () => {
  const human = setRace(guardian, emptyBuild(), 'Human')
  const racial = skillOptions(guardian, human, 0).find((s) => !skillOptions(guardian, emptyBuild(), 0).includes(s))!
  const own = skillOptions(guardian, emptyBuild(), 1)[0]
  const build = setMode(guardian, setSkill(setSkill(human, 0, racial.id), 1, own.id), 'pvp')
  assert.deepEqual([build.skills[0], build.skills[1], build.race], [null, own.id, 'Human'])
  assert.ok(!skillOptions(guardian, build, 0).some((s) => s.id === racial.id))
})

test('a link keeps the mode and the PvP gear, and drops what does not exist', () => {
  const build = setPvpSigil(setPvp(pvp(), { relic: relics[3].id }), 1, 0, sigils[2].id)
  const back = (link: string) => restore(guardian, gear, fromLink(link)!.stored)
  assert.deepEqual(back(toLink('Guardian', build)), build)
  assert.equal(back(toLink('Guardian', { ...build, mode: 'wvw' })).mode, 'wvw')
  const wrong = { ...build, pvp: { amulet: 99999, rune: own.runes[0].id, relic: file.missingRelics[0], sigils: build.pvp.sigils } }
  assert.deepEqual({ ...back(toLink('Guardian', wrong)).pvp, sigils: null }, { amulet: null, rune: null, relic: null, sigils: null })
  assert.ok(amulets.length && runes.length)
})

test('every PvP sigil with a fixed bonus counts in both languages', () => {
  for (const { name, description, gives } of file.sigils) {
    for (const lang of ['es', 'en'] as const) assert.deepEqual(parseSigil(description![lang]), gives, `${name[lang]}: ${description![lang]}`)
  }
})
