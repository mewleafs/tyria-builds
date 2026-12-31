// Which expansions a build needs, and what asks for each one.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { buildNeeds, STATS_PAGE } from '../scripts/data/needs.ts'
import { expansionOf, longNeeds, needsOf, NEW_WEAPONS, saysNeeds, shortNeeds, type NeedsFile } from '../src/expansions.ts'
import { emptyBuild, toProfession, type Build, type Profession } from '../src/game.ts'
import { setLang } from '../src/i18n.ts'
import { withPvp, type AllGear } from '../src/pvp.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/${path}`, import.meta.url), 'utf8'))
const [index, own, pvp, file]: [{ professions: { id: string }[] }, AllGear, never, NeedsFile] =
  await Promise.all(['en/index.json', 'en/gear.json', 'pvp.json', 'needs.json'].map(read)) as never
setLang('en')
const gear: AllGear = withPvp(own, pvp, 'en')
const professions: Profession[] = await Promise.all(index.professions.map(async ({ id }) => toProfession(await read(`en/professions/${id}.json`))))
const get = (id: string) => professions.find((p) => p.id === id)!
const none = { main: null, off: null }
const line = (id: number) => ({ id, traits: [null, null, null] }) as Build['specs'][number]
const elite = (id: number): Build['specs'] => [null, null, line(id)] as Build['specs']
const hold = (main: string | null, off: string | null = null): Build['weapons'] => [{ main, off }, none]
/** ["EoD: Willbender, Relic…"] */
const needs = (p: string, change: Partial<Build>) => needsOf(get(p), { ...emptyBuild(), ...change }, gear, file).needs.map((n) => `${n.any.join('/')}: ${n.by.join(', ')}`)
const relic = (name: string) => ({ ...emptyBuild().gear, relic: gear.relics.find((r) => r.name === name)!.id })

test('every elite specialization is from its own expansion', () => {
  for (const p of professions) {
    const elites = [...p.specializations.values()].filter((s) => s.elite)
    assert.equal(elites.length, 4, p.id)
  }
  const of = (p: string, name: string) => expansionOf(get(p), [...get(p).specializations.values()].find((s) => s.name === name)!.id)
  assert.deepEqual(['Dragonhunter', 'Firebrand', 'Willbender', 'Luminary'].map((n) => of('Guardian', n)), ['HoT', 'PoF', 'EoD', 'VoE'])
  assert.deepEqual(['Tempest', 'Weaver', 'Catalyst', 'Evoker'].map((n) => of('Elementalist', n)), ['HoT', 'PoF', 'EoD', 'VoE'])
  assert.deepEqual(['Herald', 'Renegade', 'Vindicator', 'Conduit'].map((n) => of('Revenant', n)), ['HoT', 'PoF', 'EoD', 'VoE'])
})

test('a weapon of an elite specialization needs Secrets of the Obscure without it', () => {
  assert.deepEqual(needs('Guardian', { weapons: hold('Longbow') }), ['SotO: Longbow without Dragonhunter'])
  assert.deepEqual(needs('Guardian', { weapons: hold('Longbow'), specs: elite(27) }), ['HoT: Dragonhunter'])
  // Only one hand of these is the elite one's.
  assert.deepEqual(needs('Guardian', { weapons: hold('Sword') }), [])
  assert.deepEqual(needs('Guardian', { weapons: hold('Sword', 'Sword') }), ['SotO: Sword without Willbender'])
  assert.deepEqual(needs('Ranger', { weapons: hold('Axe', 'Dagger') }), [])
  assert.deepEqual(needs('Ranger', { weapons: hold('Dagger') }), ['SotO: Dagger without Soulbeast'])
})

test('the weapons added later need their expansion whatever the specialization', () => {
  for (const [id, weapon] of Object.entries(NEW_WEAPONS)) assert.ok(get(id).weapons[weapon], `${id} ${weapon}`)
  assert.deepEqual(needs('Guardian', { weapons: hold('Pistol'), specs: elite(65) }), ['EoD: Willbender', 'SotO: Pistol'])
  assert.deepEqual(needs('Warrior', { weapons: hold('Spear') }), ['JW: Spear on land'])
  assert.deepEqual(needs('Warrior', { water: { ...emptyBuild().water, weapons: hold('Spear') } }), [])
})

test('revenants need any of three, and one that is needed anyway is enough', () => {
  assert.deepEqual(needs('Revenant', {}), ['HoT/PoF/EoD: Revenant'])
  assert.deepEqual(needs('Revenant', { specs: elite(63) }), ['PoF: Renegade, Revenant'])
  assert.deepEqual(needs('Revenant', { weapons: hold('Spear') }), ['JW: Spear on land', 'HoT/PoF/EoD: Revenant'])
})

test('relics and pets', () => {
  assert.deepEqual(needs('Guardian', { gear: relic('Relic of the Claw') }), ['JW: Relic of the Claw'])
  assert.deepEqual(needs('Guardian', { gear: relic('Relic of the Thief') }), [])
  assert.deepEqual(needs('Guardian', { gear: relic('Relic of the Fractal') }), ['SotO/JW: Relic of the Fractal'])
  assert.deepEqual(needs('Guardian', { gear: relic('Relic of the Fractal'), weapons: hold('Spear') }), ['JW: Spear on land, Relic of the Fractal'])
  assert.deepEqual(needs('Guardian', { gear: relic('Relic of the Claw'), mode: 'pvp' }), [])
  assert.deepEqual(needs('Ranger', { pets: [1, 66] }), ['EoD: Siege Turtle'])
})

test('attributes are a note apart, unless the build needs their expansion anyway', () => {
  const viper = { ...emptyBuild().gear, stats: { Coat: 1130, Helm: 161 } }
  const of = (change: Partial<Build>) => needsOf(get('Guardian'), { ...emptyBuild(), gear: viper, ...change }, gear, file)
  assert.deepEqual(of({}), { needs: [], stats: [{ any: ['HoT'], by: ["Viper's"] }] })
  assert.deepEqual(of({ specs: elite(27) }).stats, [])
  assert.deepEqual(of({ mode: 'pvp' }).stats, [])
})

test('it says them in few words, and nothing for an empty build', () => {
  const of = (change: Partial<Build>) => needsOf(get('Guardian'), { ...emptyBuild(), ...change }, gear, file)
  assert.equal(shortNeeds(of({ specs: elite(65) })), 'Needs End of Dragons')
  assert.equal(shortNeeds(of({ specs: elite(65), weapons: hold('Spear') })), 'Needs 2 expansions')
  assert.equal(longNeeds(of({ specs: elite(65), weapons: hold('Spear') })), 'Needs End of Dragons and Janthir Wilds')
  assert.equal(shortNeeds(of({ weapons: hold('Staff') })), 'No expansions')
  assert.equal(saysNeeds(emptyBuild(), of({})), false)
  assert.equal(saysNeeds({ ...emptyBuild(), weapons: hold('Staff') }, of({ weapons: hold('Staff') })), true)
})

test('what the wiki says is read for every relic and pet', () => {
  const page = (title: string, text: string) => ({ title, text })
  const pages = [
    page('Relic of A', '{{Relic infobox\n| id = 1\n| requires = SotO, jw\n}}'), page('Relic of B', '{{Relic infobox\n| id = 2\n}}'),
    page('Tiger', '{{Pet infobox\n| requires = hot, lws3\n}}'), page(STATS_PAGE, "{{Attribute combinations table row|prefix=Viper's|release=HoT}}"),
  ]
  const named = (...names: string[]) => names.map((name, i) => ({ id: i + 1, name })) as never
  assert.deepEqual(buildNeeds(pages as never, { relics: named('Relic of A', 'Relic of B', 'Relic of C'), stats: named("Viper's", 'Rabid') }, named('Tiger')), {
    file: { relics: { 1: ['SotO', 'JW'] }, pets: { 1: ['HoT'] }, stats: { 1: ['HoT'] } }, missing: ['Relic of C'],
  })
})
