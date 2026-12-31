// The buttons that lead to what gives a boon and isn't in sight.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import type { Source } from '../src/boons.ts'
import { emptyBuild, legendOptions, setLegend, setWeapon, skillOptions, toProfession, weaponOptions, type Build, type Profession } from '../src/game.ts'
import { setLang } from '../src/i18n.ts'
import { inMode } from '../src/live.ts'
import { petOptions } from '../src/mechanics.ts'
import { barsOf, now } from '../src/now.ts'
import { withPvp, type AllGear } from '../src/pvp.ts'
import { newPlay, type Play } from '../src/state.ts'
import { attuneName, inSight, litBy } from '../src/ways.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/${path}`, import.meta.url), 'utf8'))
const [index, own, pvp, modes] = await Promise.all(['en/index.json', 'en/gear.json', 'pvp.json', 'modes.json'].map(read))
setLang('en')
const gear: AllGear = withPvp(own, pvp, 'en')
const professions: Profession[] = await Promise.all(index.professions.map(async ({ id }: { id: string }) => inMode(toProfession(await read(`en/professions/${id}.json`)), 'pve', modes)))
const get = (id: string) => professions.find((p) => p.id === id)!
const none = { main: null, off: null }
const skill = (p: Profession, name: string) => p.slotSkills.map((s) => p.skills.get(s.id)!).find((s) => s.name === name)!.id

const lit = (p: Profession, build: Build, change: Partial<Play>, find: (s: Source) => boolean, tab = 'traits') => {
  const play = { ...newPlay(), ...change }
  const all = now(p, build, play, gear)
  const found = [...all.gives.values(), ...all.effects.map((e) => e.sources), ...all.conditions.map((c) => c.sources)].flat().filter(find)
  assert.ok(found.length > 0)
  return { place: found[0].place, ways: [...litBy(p, build, play, tab, [found[0]]).ways].sort() }
}

test('a boon of the other weapon set lights that set, and only until it is in use', () => {
  const p = get('Guardian')
  const build: Build = { ...emptyBuild(), weapons: [{ main: 'Greatsword', off: null }, { main: 'Staff', off: null }] }
  const swift = (s: Source) => s.name === 'Symbol of Swiftness'
  assert.deepEqual(lit(p, build, {}, swift), { place: 'Staff, set 2', ways: ['set:1'] })
  assert.deepEqual(lit(p, build, { set: 1 }, swift).ways, [])
  // With the same weapon in both there is nowhere to go, and with only one set it has no number.
  assert.deepEqual(lit(p, { ...build, weapons: [build.weapons[1], build.weapons[1]] }, {}, swift), { place: 'Staff', ways: [] })
  assert.equal(lit(p, { ...build, weapons: [none, build.weapons[1]] }, {}, swift).place, 'Staff')
})

test('an elementalist needs the set and the attunement, and a weaver both hands', () => {
  const p = get('Elementalist')
  const build: Build = { ...emptyBuild(), weapons: [{ main: 'Dagger', off: 'Focus' }, { main: 'Staff', off: null }] }
  const rain = (s: Source) => s.name === 'Healing Rain'
  assert.deepEqual(lit(p, build, {}, rain), { place: 'Staff, Water, set 2', ways: ['attune:Water', 'set:1'] })
  assert.deepEqual(lit(p, build, { set: 1 }, rain).ways, ['attune:Water'])
  assert.deepEqual(lit(p, build, { attunements: ['Water', 'Water'] }, rain).ways, ['set:1'])
  assert.equal(attuneName(p, 'Water'), 'Water Attunement')
})

test('a kit lights the skill that opens it, and the weapons light while it is open', () => {
  const p = get('Engineer')
  const id = skill(p, 'Flamethrower')
  const build: Build = { ...emptyBuild(), weapons: [{ main: 'Rifle', off: null }, none], skills: [null, id, null, null, null] }
  const inKit = (s: Source) => s.place === 'Flamethrower'
  assert.deepEqual(lit(p, build, {}, inKit).ways, [`form:${id}`])
  assert.deepEqual(lit(p, build, { form: String(id) }, inKit).ways, [])
  const bars = barsOf(p, build, { ...newPlay(), form: String(id) })
  const { name } = barsOf(p, build, newPlay()).bar[1].skill!
  assert.ok(!inSight(p, bars).names.has(name))
  assert.deepEqual([...litBy(p, build, { ...newPlay(), form: String(id) }, 'traits', [{ id: 0, name, kind: 'skill', amounts: [] }]).ways], ['set:0'])
})

test('the other legend, and what is in a tab that is closed', () => {
  const p = get('Revenant')
  const build: Build = { ...emptyBuild(), legends: ['Legend2', 'Legend3'] }
  const other = lit(p, build, {}, (s) => s.place === 'Dwarf')
  assert.deepEqual(other.ways, ['legend:1'])
  const sources: Source[] = [{ id: 1, name: 'X', kind: 'relic', amounts: [] }]
  assert.deepEqual([...litBy(p, build, newPlay(), 'traits', sources).ways], ['tab:gear'])
  assert.deepEqual([...litBy(p, build, newPlay(), 'gear', sources).ways], [])
})

/** Varied, but always the same. */
function random(seed: number) {
  return <T,>(list: readonly T[]): T => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return list[Math.floor((seed / 2147483648) * list.length)]
  }
}

test('everything that gives something is in sight or has a way to it, on land and underwater', () => {
  const pick = random(7)
  let ways = 0
  for (const p of [...professions, ...professions, ...professions]) {
    for (const spec of p.specializations.values()) {
      let build: Build = { ...emptyBuild(), specs: [null, null, { id: spec.id, traits: [0, 1, 2].map((tier) => spec.major_traits[tier * 3 + pick([0, 1, 2])]) as [number, number, number] }] }
      for (const set of [0, 1]) {
        build = setWeapon(p, build, set, 'main', pick(weaponOptions(p, 'main')))
        if (pick([true, false]) && weaponOptions(p, 'off').length) build = setWeapon(p, build, set, 'off', pick(weaponOptions(p, 'off')))
        if (p.legends.length) build = setLegend(build, set, pick(legendOptions(p, build, set)).id)
        if (p.pets.size) build = { ...build, pets: [build.pets[0], pick(petOptions(p, build, 1)).id] }
        if (p.pets.size && !set) build = { ...build, pets: [pick(petOptions(p, build, 0)).id, null] }
      }
      if (!p.legends.length) build = { ...build, skills: [0, 1, 2, 3, 4].reduce((all, i) => { const id = pick(skillOptions(p, { ...build, skills: all }, i)).id; return all.map((s, j) => (j === i ? id : s)) }, build.skills) }
      if (spec.id === 80) build = { ...build, familiar: 'Water' }
      for (const underwater of [false, true]) {
        const play = { ...newPlay(), underwater }
        const all = now(p, build, play, gear)
        const here = inSight(p, barsOf(p, build, play)).names
        for (const source of [...all.gives.values(), ...all.effects.map((e) => e.sources), ...all.conditions.map((c) => c.sources)].flat()) {
          if (source.kind !== 'skill' || here.has(source.name) || source.skills?.some((name) => here.has(name))) continue
          const found = litBy(p, build, play, 'traits', [{ ...source, amounts: [] }]).ways
          assert.ok(found.size > 0, `${p.id} ${spec.name}: ${source.name} (${source.place})`)
          ways++
        }
      }
    }
  }
  assert.ok(ways > 900, String(ways))
})
