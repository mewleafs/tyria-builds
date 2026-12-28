// The game's build codes, against real ones and the real saved data.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import type { GearFile } from '../scripts/data/types.ts'
import { fromCode, readCode, toCode } from '../src/build-code.ts'
import {
  emptyBuild, VERSIONS, legendOptions, setLegend, setRace, setSkill, setSpec, setWeapon, skillOptions, specOptions, toggleTrait, toProfession, viewOf, fromView,
  type Build, type Profession,
} from '../src/game.ts'
import { setAllStats } from '../src/gear.ts'
import { fromLink, toLink } from '../src/link.ts'
import { petOptions, setPet } from '../src/mechanics.ts'
import { restore } from '../src/state.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/es/${path}`, import.meta.url), 'utf8'))
const gear: GearFile = await read('gear.json')
const ids: string[] = (await read('index.json')).professions.map((p: { id: string }) => p.id)
const professions: Profession[] = (await Promise.all(ids.map((id) => read(`professions/${id}.json`)))).map(toProfession)
const get = (id: string) => professions.find((p) => p.id === id)!
const load = (p: Profession, text: string, current: Build = emptyBuild()) => restore(p, gear, fromCode(p, readCode(text)!, current))

// Published on MetaBattle, read on 2026-10-25.
const REVENANT = '[&DQkOFgMbTyvcEdwRBhIGEisSKxLUEdQRyhHKEQQCAwQGEisS1BEGEisS1BEDCQE1AFcAAA==]'
const RANGER = '[&DQQhNx49BT95AHkAvwC/AL0AvQC6ABsAwADtADkGBhUAAAAAAAAAAAAAAAADBQAvAGYAAA==]'

test('reads a real revenant', () => {
  const p = get('Revenant')
  const build = load(p, REVENANT)
  assert.deepEqual(build.specs, [
    { id: 14, traits: [1789, 1727, 1795] }, { id: 3, traits: [1784, 1760, 1749] }, { id: 79, traits: [2407, 2358, 2379] },
  ])
  assert.deepEqual(build.legends, ['Legend4', 'Legend2'])
  assert.deepEqual(build.water.legends, ['Legend3', 'Legend4'])
  assert.deepEqual(build.weapons, [{ main: 'Spear', off: null }, { main: 'Mace', off: 'Shield' }])
  assert.equal(toCode(p, build), REVENANT)
})

test('reads a real ranger', () => {
  const p = get('Ranger')
  const build = load(p, RANGER)
  assert.deepEqual(build.skills, [31914, 12537, 12498, 12496, 12580])
  assert.deepEqual(build.water.skills, [31914, 12537, 12498, 12476, 12516])
  assert.deepEqual(build.weapons, [{ main: 'Axe', off: 'Dagger' }, { main: null, off: 'Torch' }])
  assert.deepEqual(build.pets, [57, 6])
  // Pet 21 only fights underwater.
  assert.deepEqual(build.water.pets, [6, 21])
  assert.equal(toCode(p, build), RANGER)
})

/** Something in every place that a code holds. */
function full(p: Profession, elite: boolean): Build {
  let build = emptyBuild()
  for (const line of [0, 1, 2]) {
    const options = specOptions(p, build, line).filter((s) => s.elite === (elite && line === 2))
    build = setSpec(p, build, line, options[0].id)
    options[0].major_traits.forEach((t, i) => { if (i % 4 === 0) build = toggleTrait(build, line, Math.floor(i / 3), t) })
  }
  for (const underwater of [false, true]) {
    let view = viewOf(build, underwater)
    for (const slot of [0, 1, 2, 3, 4]) {
      const [skill] = p.legends.length ? [] : skillOptions(p, view, slot)
      if (skill) view = setSkill(view, slot, skill.id)
    }
    for (const slot of [0, 1]) {
      const [legend] = legendOptions(p, view, slot)
      if (legend) view = setLegend(view, slot, legend.id)
      const [pet] = petOptions(p, view, slot)
      if (pet) view = setPet(view, slot, pet.id)
    }
    build = fromView(build, view)
  }
  return build
}

test('every profession survives the trip to a code and back', () => {
  for (const p of professions) {
    for (const elite of [false, true]) {
      const build = full(p, elite)
      assert.deepEqual(load(p, toCode(p, build)), build, `${p.id} ${elite}`)
    }
  }
})

test('every skill that can be chosen has a place in the codes', () => {
  // A revenant's come from the legend, so the code only names the legend.
  for (const p of professions.filter((x) => !x.legends.length)) {
    const places = new Set(p.palette.map(([, skill]) => skill))
    const skills = [...p.slotSkills.filter((s) => ['Heal', 'Utility', 'Elite'].includes(s.slot)).map((s) => s.id), ...p.races.flatMap((r) => r.skills)]
    assert.deepEqual(skills.filter((id) => !places.has(id)), [], p.id)
  }
})

test('what a code does not say stays', () => {
  const p = get('Guardian')
  let build = setAllStats(setRace(p, emptyBuild(), 'Norn'), gear.stats[0].id)
  build = setWeapon(p, build, 0, 'main', 'Greatsword')
  const next = load(p, toCode(p, full(p, true)), build)
  assert.deepEqual([next.gear, next.race, next.weapons], [build.gear, 'Norn', build.weapons])
})

test('anything else is not a build code', () => {
  for (const text of ['', 'hola', '[&AgEAWgAA]', '[&DQk=]', 'https://tyriabuilds.com/#Mesmer.1', '[&DQkO']) assert.equal(readCode(text), undefined, text)
  assert.ok(readCode(`  ${REVENANT.slice(2, -1)} `))
  assert.deepEqual(readCode(`Mi build: ${REVENANT} (raids)`), readCode(REVENANT), 'with text around, as in the description of a video')
})

test("the picked versions of the hammer's skills go in the code and in the link", () => {
  const p = get('Ranger')
  const hammer = setWeapon(p, emptyBuild(), 0, 'main', 'Hammer')
  const build = { ...hammer, versions: [63131, 63335] }
  const code = toCode(p, build)
  assert.deepEqual(readCode(code)!.versions, [63131, 63335])
  assert.deepEqual(load(p, code).versions, [63131, 63335])
  assert.deepEqual(load(p, toCode(p, hammer), build).versions, [])
  // An untamed doesn't pick, and a code without a hammer says nothing about it.
  assert.deepEqual(readCode(toCode(p, setSpec(p, build, 2, 72)))!.versions, [])
  assert.deepEqual(load(p, RANGER, build).versions, [63131, 63335])

  assert.deepEqual(restore(p, gear, fromLink(toLink(p, build))!.stored), build)
  assert.deepEqual(restore(p, gear, { versions: [1, ...Object.values(VERSIONS)] }).versions, [63131, 63197, 63208, 63335])
  assert.deepEqual(restore(get('Warrior'), gear, { versions: Object.values(VERSIONS) }).versions, [])
})
