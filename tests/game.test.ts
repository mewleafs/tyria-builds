// The build rules, checked against the real saved data of every profession.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import {
  emptyBuild, isTwoHanded, legendOptions, setSkill, setSpec, setWeapon, skillOptions, specOptions, toProfession,
  setRace, toggleTrait, viewOf, fromView, weaponOptions, weaponSkills,
} from '../src/game.ts'
import { describeFact, hyphenate, parseText, WEAPON_IDS } from '../src/words.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/es/${path}`, import.meta.url), 'utf8'))
const ids: string[] = (await read('index.json')).professions.map((p: { id: string }) => p.id)
const files = await Promise.all(ids.map((id) => read(`professions/${id}.json`)))
const professions = files.map(toProfession)
const get = (id: string) => professions.find((p) => p.id === id)!

test('every land weapon gives its skills, in every profession', () => {
  for (const p of professions) {
    for (const attunement of p.id === 'Elementalist' ? ['Fire', 'Water', 'Air', 'Earth'] : [undefined]) {
      for (const main of weaponOptions(p, 'main')) {
        const skills = weaponSkills(p, { main, off: null }, attunement)
        const expected = isTwoHanded(p, main) ? 5 : 3
        assert.equal(skills.filter(Boolean).length, expected, `${p.id} ${main} ${attunement}`)
        assert.ok(WEAPON_IDS.includes(main), `no name for ${main}`)
      }
      for (const off of weaponOptions(p, 'off')) {
        const [, , , four, five] = weaponSkills(p, { main: null, off }, attunement)
        assert.ok(four && five, `${p.id} ${off} ${attunement}`)
      }
    }
  }
})

test('shows the original skill, not what it turns into or its underwater version', () => {
  assert.equal(weaponSkills(get('Warrior'), { main: 'Spear', off: null })[0]!.name, 'Lanzamiento poderoso')
  assert.equal(weaponSkills(get('Revenant'), { main: null, off: 'Sword' })[3]!.name, 'Preparación de duelista')
  assert.equal(weaponSkills(get('Mesmer'), { main: 'Sword', off: null })[2]!.name, 'Salto ilusorio')
})

test("a thief's third skill depends on both hands", () => {
  const third = (off: string | null) => weaponSkills(get('Thief'), { main: 'Dagger', off })[2]!.name
  assert.deepEqual([third('Dagger'), third('Pistol'), third(null)], ['Brote de muerte', 'Disparo de las sombras', 'Colmillos giratorios'])
})

test('a two-handed weapon empties the other hand', () => {
  const warrior = get('Warrior')
  const both = setWeapon(warrior, setWeapon(warrior, emptyBuild(), 0, 'main', 'Axe'), 0, 'off', 'Shield')
  assert.deepEqual(setWeapon(warrior, both, 0, 'main', 'Greatsword').weapons[0], { main: 'Greatsword', off: null })
})

test('elite specializations only fit in the third line, and none can repeat', () => {
  const guardian = get('Guardian')
  assert.equal(specOptions(guardian, emptyBuild(), 0).length, 5)
  assert.equal(specOptions(guardian, emptyBuild(), 2).length, 9)
  const [first] = specOptions(guardian, emptyBuild(), 0)
  assert.ok(!specOptions(guardian, setSpec(guardian, emptyBuild(), 0, first.id), 1).includes(first))
})

test('a specialization from another line changes places and keeps its traits', () => {
  const guardian = get('Guardian')
  const [a, b] = specOptions(guardian, emptyBuild(), 0).map((s) => s.id)
  const elite = specOptions(guardian, emptyBuild(), 2).find((s) => s.elite)!.id
  let build = setSpec(guardian, setSpec(guardian, emptyBuild(), 0, a), 1, b)
  build = { ...build, specs: [{ id: a, traits: [1, null, 3] }, build.specs[1], null] }
  assert.deepEqual(setSpec(guardian, build, 1, a).specs, [build.specs[1], build.specs[0], null])
  // An elite one can't go to the first two lines.
  assert.deepEqual(setSpec(guardian, setSpec(guardian, build, 2, elite), 2, a).specs, [null, build.specs[1], build.specs[0]])
})

test('removing an elite specialization also removes its skills', () => {
  const warrior = get('Warrior')
  const berserker = setSpec(warrior, emptyBuild(), 2, 18)
  const heal = skillOptions(warrior, berserker, 0).find((s) => s.specialization === 18)!
  assert.ok(!skillOptions(warrior, emptyBuild(), 0).includes(heal))
  const build = setSkill(berserker, 0, heal.id)
  assert.equal(setSpec(warrior, build, 2, null).skills[0], null)
  assert.equal(setSpec(warrior, build, 0, 4).skills[0], heal.id)
})

test('a trait can be picked, swapped and cleared', () => {
  const warrior = get('Warrior')
  const [a, b] = warrior.specializations.get(4)!.major_traits
  let build = toggleTrait(setSpec(warrior, emptyBuild(), 0, 4), 0, 0, a)
  assert.equal(build.specs[0]!.traits[0], a)
  build = toggleTrait(build, 0, 0, b)
  assert.equal(build.specs[0]!.traits[0], b)
  assert.equal(toggleTrait(build, 0, 0, b).specs[0]!.traits[0], null)
})

test('elite legends need their specialization', () => {
  const revenant = get('Revenant')
  assert.equal(legendOptions(revenant, emptyBuild(), 0).length, 4)
  assert.equal(legendOptions(revenant, setSpec(revenant, emptyBuild(), 2, 63), 0).length, 5)
})

test('every fact of every skill and trait reads as finished text', () => {
  for (const file of files) {
    for (const record of [...file.skills, ...file.traits]) {
      for (const fact of record.facts ?? []) {
        const text = describeFact(fact)
        assert.ok(text === null || !/undefined|NaN|null|: $/.test(text), `${record.name}: ${text} ${JSON.stringify(fact)}`)
      }
      for (const { text } of parseText(record.description ?? '')) assert.ok(!/[<>]/.test(text), record.name)
    }
  }
  assert.deepEqual(parseText('<c=@abilitytype>Grito.</c>Te cura').map((p) => p.text), ['Grito.', ' Te cura'])
  assert.equal(describeFact({ type: 'Buff', status: 'Vulnerabilidad', duration: 8, apply_count: 5 }), 'Vulnerabilidad ×5 (8\u00A0s)')
})

test('only long words can break, and only at a syllable', () => {
  assert.equal(hyphenate('Sello de furia'), 'Sello de furia')
  assert.equal(hyphenate('Desencantador fantasmal').replaceAll('\u00AD', '-'), 'Desen-can-ta-dor fantasmal')
  assert.equal(hyphenate('Infiltrado').replaceAll('\u00AD', '-'), 'Infil-trado')
  assert.deepEqual(['reconstrucción', 'repugnante', 'explicación', 'sacrificio', 'quemarropa', 'martillazo'].map((w) => hyphenate(w).replaceAll('\u00AD', '-')), [
    'recons-truc-ción', 'repug-nante', 'expli-ca-ción', 'sacri-fi-cio', 'que-ma-rropa', 'mar-ti-llazo',
  ])
})

test('every underwater weapon gives its skills', () => {
  for (const p of professions) {
    const weapons = weaponOptions(p, 'main', true)
    assert.ok(weapons.length, p.id)
    assert.deepEqual(weaponOptions(p, 'off', true), [])
    for (const attunement of p.id === 'Elementalist' ? ['Fire', 'Water', 'Air', 'Earth'] : [undefined]) {
      for (const main of weapons) {
        const skills = weaponSkills(p, { main, off: null }, attunement, attunement, true)
        assert.equal(skills.filter(Boolean).length, 5, `${p.id} ${main} ${attunement}`)
        assert.ok(WEAPON_IDS.includes(main), `no name for ${main}`)
      }
    }
  }
  assert.equal(weaponSkills(get('Warrior'), { main: 'Spear', off: null }, undefined, undefined, true)[0]!.name, 'Apuñalar')
})

test('land and water keep their own skills, and share traits and race', () => {
  const p = get('Guardian')
  const start = setRace(p, setSkill(emptyBuild(), 1, 9093), 'Human')
  const view = viewOf(start, true)
  assert.deepEqual(view.skills, [null, null, null, null, null])
  const options = skillOptions(p, view, 1)
  assert.ok(options.length > 3 && options.every((s) => !(s.flags as string[]).includes('NoUnderwater')))
  const build = fromView(start, setSkill(view, 1, options[0].id))
  assert.deepEqual([build.skills[1], build.water.skills[1], build.underwater], [9093, options[0].id, undefined])
  const elite = setSpec(p, emptyBuild(), 2, 27)
  const trap = skillOptions(p, viewOf(elite, true), 1).find((s) => s.specialization === 27)
  if (trap) assert.equal(setSpec(p, fromView(elite, setSkill(viewOf(elite, true), 1, trap.id)), 2, null).water.skills[1], null)
})

test('an off-hand weapon takes the place of a two-handed one', () => {
  const p = get('Warrior')
  const build = setWeapon(p, setWeapon(p, emptyBuild(), 0, 'main', 'Greatsword'), 0, 'off', 'Shield')
  assert.deepEqual(build.weapons[0], { main: null, off: 'Shield' })
})
