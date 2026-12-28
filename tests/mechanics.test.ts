// The profession mechanics, checked against the real saved data of every profession.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import {
  emptyBuild, legendOptions, setLegend, setRace, setSkill, setSpec, skillOptions, toggleTrait, toProfession, weaponOptions, weaponSkills,
  type Build, type Profession, type Skill,
} from '../src/game.ts'
import {
  burst, choiceOptions, mechanics, mergedSkills, petOptions, petSkill, setChoice, setPet,
} from '../src/mechanics.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/es/${path}`, import.meta.url), 'utf8'))
const ids: string[] = (await read('index.json')).professions.map((p: { id: string }) => p.id)
const professions = await Promise.all(ids.map(async (id) => toProfession(await read(`professions/${id}.json`))))
const get = (id: string) => professions.find((p) => p.id === id)!
const ELEMENTS = ['Fire', 'Water', 'Air', 'Earth']

const elites = (p: Profession) => [...p.specializations.values()].filter((s) => s.elite)
const withSpec = (p: Profession, spec: number | null, build = emptyBuild()) => setSpec(p, build, 2, spec)
const withTrait = (build: Build, tier: number, trait: number) => toggleTrait(build, 2, tier, trait)
const shown = (p: Profession, build: Build, attunement = 'Fire') => mechanics(p, build, attunement)
const keys = (p: Profession, build: Build, attunement?: string) =>
  shown(p, build, attunement).keys.map(({ key, skill }) => `${key} ${skill?.name ?? '-'}`)
const setNames = (p: Profession, build: Build) => shown(p, build).sets.map((s) => s.name)

/** Every choice made: weapons, skills, pets, legends and protocols. */
function full(p: Profession, spec: number | null): Build {
  let build = withSpec(p, spec)
  const [first, second] = weaponOptions(p, 'main')
  build = { ...build, weapons: [{ main: first, off: null }, { main: second, off: null }] }
  for (const slot of [0, 1]) build = setLegend(build, slot, legendOptions(p, build, slot)[0]?.id ?? null)
  for (let slot = 0; slot < 5; slot++) {
    const [option] = skillOptions(p, build, slot)
    if (option) build = setSkill(build, slot, option.id)
  }
  for (const slot of [0, 1]) if (p.pets.size) build = setPet(build, slot, petOptions(p, build, slot)[0].id)
  for (const { choice } of shown(p, build).keys) {
    if (choice) build = setChoice(build, choice, choiceOptions(p, build, choice)[0].value)
  }
  return build
}

test('each profession has its mechanics alone and with each of its four elite specializations', () => {
  for (const p of professions) {
    assert.equal(elites(p).length, 4, p.id)
    for (const spec of [null, ...elites(p).map((s) => s.id)]) {
      for (const build of [withSpec(p, spec), full(p, spec)]) {
        const { keys, sets } = shown(p, build)
        assert.ok(keys.length > 0, `${p.id} ${spec}`)
        for (const { key, skill, empty } of keys) {
          assert.ok(skill ? skill.name && skill.icon : empty, `${p.id} ${spec} ${key}`)
          assert.ok(!skill?.specialization || skill.specialization === spec, `${p.id} ${spec} ${key} ${skill?.name}`)
        }
        for (const { name, rows } of sets) {
          assert.ok(name && rows.length, `${p.id} ${spec}`)
          for (const row of rows) assert.ok(row.skills.some(Boolean), `${p.id} ${spec} ${name}`)
        }
      }
      // With everything chosen, only a mechanist's commands are left: they come from traits.
      const missing = shown(p, full(p, spec)).keys.filter((k) => !k.skill)
      assert.equal(missing.length, spec === 70 ? 3 : 0, `${p.id} ${spec} ${missing.map((k) => k.key)}`)
    }
  }
})

test('every ID in the rules exists in the data', () => {
  // All the traits that change a mechanic, one at a time.
  for (const p of professions) {
    for (const spec of elites(p)) {
      spec.major_traits.forEach((trait, i) => {
        const { keys, sets } = shown(p, withTrait(full(p, spec.id), Math.floor(i / 3), trait))
        for (const { skill, empty } of keys) assert.ok(skill !== undefined && (skill || empty), `${p.id} ${spec.name} ${trait}`)
        for (const { name, rows } of sets) {
          const gaps = rows.flatMap((r) => r.skills).filter((s) => !s).length
          assert.equal(gaps, name === 'Entrar en Forja radiante' ? 1 : 0, `${p.id} ${spec.name} ${name}`)
        }
      })
    }
  }
})

test("a warrior's burst goes with the weapon", () => {
  const warrior = get('Warrior')
  for (const weapon of weaponOptions(warrior, 'main')) {
    for (const spec of [undefined, 18, 61]) assert.ok(burst(warrior, weapon, spec), `${weapon} ${spec}`)
    assert.equal(burst(warrior, weapon, 18)!.specialization, 18)
    assert.equal(burst(warrior, weapon, 61)!.specialization, 61)
  }
  const build = { ...emptyBuild(), weapons: [{ main: 'Axe', off: null }, { main: 'Axe', off: null }] as Build['weapons'] }
  assert.deepEqual(keys(warrior, build), ['F1 Eviscerar'])
  assert.deepEqual(keys(warrior, emptyBuild()), ['F1 -'])
})

test("an engineer's toolbelt goes with the chosen skills", () => {
  const engineer = get('Engineer')
  const build = { ...emptyBuild(), skills: [5802, 5805, null, 5861, 5832] }
  assert.deepEqual(keys(engineer, build), ['F1 Vendarse', 'F2 Salva de granadas', 'F3 -', 'F4 Lanzar Elixir S', 'F5 Lanzar Elixir X'])
  assert.deepEqual(keys(engineer, withSpec(engineer, 43, build))[4], 'F5 Giroscopio funcional')
  // Every skill has one, except the races' elite skills.
  for (let slot = 0; slot < 5; slot++) {
    for (const spec of [null, 43, 57]) {
      for (const skill of skillOptions(engineer, withSpec(engineer, spec), slot)) {
        const key = shown(engineer, setSkill(withSpec(engineer, spec), slot, skill.id)).keys[slot]
        assert.ok(key.skill, `${skill.name} ${skill.id}`)
      }
    }
  }
})

test("a mech's commands come from the traits", () => {
  const engineer = get('Engineer')
  let build = withSpec(engineer, 70)
  assert.equal(shown(engineer, build).keys.filter((k) => k.skill).length, 1)
  engineer.specializations.get(70)!.major_traits.forEach((trait, i) => { if (i % 3 === 0) build = withTrait(build, i / 3, trait) })
  assert.equal(shown(engineer, build).keys.filter((k) => k.skill).length, 4)
})

test('protocols and familiars can be picked, and go away with their specialization', () => {
  const engineer = get('Engineer')
  const choice = { kind: 'morph', slot: 0 } as const
  const amalgam = setChoice(withSpec(engineer, 75), choice, 76959)
  assert.equal(choiceOptions(engineer, amalgam, choice).length, 7)
  assert.equal(choiceOptions(engineer, amalgam, { kind: 'morph', slot: 1 }).length, 6)
  assert.deepEqual(setSpec(engineer, amalgam, 2, 43).morphs, [null, null, null])

  const elementalist = get('Elementalist')
  const evoker = setChoice(withSpec(elementalist, 80), { kind: 'familiar', slot: 0 }, 'Air')
  assert.equal(keys(elementalist, evoker)[4], 'F5 Liquidar')
  assert.equal(setSpec(elementalist, evoker, 2, null).familiar, null)
})

test("a weaver's third skill belongs to the pair of attunements, in either order", () => {
  const elementalist = get('Elementalist')
  for (const main of weaponOptions(elementalist, 'main')) {
    for (const a of ELEMENTS) {
      for (const b of ELEMENTS) {
        const skills = weaponSkills(elementalist, { main, off: 'Dagger' }, a, b)
        assert.ok(skills.every(Boolean), `${main} ${a} ${b}`)
        const single = (element: string) => weaponSkills(elementalist, { main, off: 'Dagger' }, element)
        assert.deepEqual(skills.slice(0, 2), single(a).slice(0, 2))
        assert.deepEqual(skills.slice(3), single(b).slice(3))
        assert.equal(Boolean(skills[2]!.dual_attunement), a !== b)
        assert.equal(skills[2], weaponSkills(elementalist, { main, off: 'Dagger' }, b, a)[2])
      }
    }
  }
  assert.equal(weaponSkills(elementalist, { main: 'Staff', off: null }, 'Fire', 'Earth')[2]!.name, 'Descarga piroclástica')
})

test('kits, conjured weapons and transformations open a full set', () => {
  for (const p of professions) {
    for (let slot = 0; slot < 5; slot++) {
      for (const race of [null, ...p.races.map((r) => r.id)]) {
        for (const skill of skillOptions(p, { ...emptyBuild(), race }, slot)) {
          const set = shown(p, { ...setSkill(emptyBuild(), slot, skill.id), race }).sets.find((s) => s.id === String(skill.id))
          const lengths = set?.rows.map((r) => r.skills.length)
          if (set) assert.deepEqual(lengths, skill.id === 5832 ? [3, 5] : [5], `${p.id} ${skill.name}`)
        }
      }
    }
  }
  const engineer = get('Engineer')
  assert.deepEqual(setNames(engineer, { ...emptyBuild(), skills: [5802, 5805, null, null, null] }), ['Botiquín', 'Kit de granadas'])
  // The signet transforms the enemy, not the mesmer.
  assert.deepEqual(setNames(get('Mesmer'), { ...emptyBuild(), skills: [null, null, null, null, 29519] }), [])
})

test('a ranger takes two different land pets, each with its skill', () => {
  const ranger = get('Ranger')
  assert.equal(petOptions(ranger, emptyBuild(), 0).length, 62)
  for (const pet of petOptions(ranger, emptyBuild(), 0)) {
    assert.ok(pet.name && pet.icon && petSkill(ranger, pet)?.name, pet.name)
    const merged = mergedSkills(ranger, pet.id)
    assert.ok(merged.length === 3 && merged.every(Boolean), `${pet.id} ${pet.name}`)
  }
  const [first] = petOptions(ranger, emptyBuild(), 0)
  const build = setPet(emptyBuild(), 0, first.id)
  assert.ok(!petOptions(ranger, build, 1).includes(first))
  assert.ok(petOptions(ranger, build, 0).includes(first))
})

test("a race only unlocks its own skills, and takes them away when it changes", () => {
  for (const p of professions) {
    const count = (race: string | null) => [0, 1, 4].map((slot) => skillOptions(p, { ...emptyBuild(), race }, slot).length)
    if (p.id === 'Revenant') {
      assert.deepEqual(p.races, [])
      continue
    }
    assert.equal(p.races.length, 5, p.id)
    for (const { id } of p.races) {
      const added = count(id).map((n, i) => n - count(null)[i])
      assert.ok(added.reduce((a, b) => a + b) >= 6, `${p.id} ${id} ${added}`)
    }
  }
  const guardian = get('Guardian')
  const own = (race: string) => (s: Skill) => guardian.races.find((r) => r.id === race)!.skills.includes(s.id)
  const norn = { ...emptyBuild(), race: 'Norn' }
  const elite = skillOptions(guardian, norn, 4).find(own('Norn'))!
  assert.equal(setRace(guardian, setSkill(norn, 4, elite.id), 'Human').skills[4], null)
  assert.equal(setSkill(norn, 4, elite.id).skills[4], elite.id)
})

test("a revenant's skills go with the chosen legends", () => {
  const revenant = get('Revenant')
  for (const spec of elites(revenant)) {
    for (const { id } of revenant.legends) {
      const build = { ...withSpec(revenant, spec.id), legends: [id, null] as Build['legends'] }
      const swap = revenant.skills.get(revenant.legends.find((l) => l.id === id)!.swap)!
      if (swap.specialization && swap.specialization !== spec.id) continue
      const { keys, sets } = shown(revenant, build)
      assert.ok(keys.every((k) => k.skill), `${spec.name} ${id}`)
      assert.ok(sets.every((s) => s.rows.every((r) => r.skills.every(Boolean))), `${spec.name} ${id}`)
    }
  }
})

test('the skills that only the Spanish wiki has make full sets', () => {
  const guardian = get('Guardian')
  const warrior = get('Warrior')
  const suit = { ...emptyBuild(), race: 'Asura', skills: [null, null, null, null, 12325] }
  const sets = [
    ...shown(guardian, withSpec(guardian, 62)).sets, ...shown(warrior, withSpec(warrior, 68)).sets, ...shown(guardian, suit).sets,
  ]
  assert.deepEqual(sets.map((s) => s.name), [
    'Tomo de la justicia', 'Tomo de determinación', 'Tomo de valor',
    'Desenvainar pistosable', 'Activación dracónica', 'Invocar exoesqueleto',
  ])
  const skills = sets.flatMap((s) => s.rows[0].skills)
  assert.equal(skills.length, 30)
  assert.equal(new Set(skills.map((s) => s!.id)).size, 30)
  assert.ok(skills.every((s) => s!.name && s!.description))
  assert.equal(skills[0]!.icon, 'https://wiki-es.guildwars2.com/images/d/dc/Cap%C3%ADtulo_1-_Hechizo_abrasador.png')
})
