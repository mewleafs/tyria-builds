// Which boons a build gives: a trait only counts with what triggers it.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { boonSources, NEEDS, NOT_GIVEN, type Source } from '../src/boons.ts'
import type { Fact } from '../scripts/data/types.ts'
import { emptyBuild, toProfession, weaponSkills, type Build, type Profession } from '../src/game.ts'
import { mechanics } from '../src/mechanics.ts'
import { boonId, removesConditions } from '../src/words.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/${path}`, import.meta.url), 'utf8'))
const ids: string[] = (await read('en/index.json')).professions.map((p: { id: string }) => p.id)
const load = (lang: string) => Promise.all(ids.map(async (id) => toProfession(await read(`${lang}/professions/${id}.json`))))
const [english, spanish] = await Promise.all([load('en'), load('es')])
const get = (id: string, from = english) => from.find((p) => p.id === id)!

type Specs = Build['specs']
const line = (id: number, ...traits: (number | null)[]) => ({ id, traits: [...traits, null, null, null].slice(0, 3) }) as Specs[number]
const specOf = (p: Profession, trait: number) => p.traits.get(trait)!.specialization as number
/** A build with only this trait's specialization, and the trait chosen. */
const withTrait = (p: Profession, trait: number, more: Partial<Build> = {}): Build => {
  const { tier, slot } = p.traits.get(trait)!
  const traits = [1, 2, 3].map((n) => (slot === 'Major' && n === tier ? trait : null))
  return { ...emptyBuild(), specs: [null, null, line(specOf(p, trait), ...traits)], ...more }
}
const sources = (p: Profession, build: Build) =>
  boonSources(p, build, build.weapons.flatMap((w) => weaponSkills(p, w, p.id === 'Elementalist' ? 'Fire' : undefined)), mechanics(p, build, 'Fire'))
const from = (all: Map<string, Source[]>, boon: string, id: number) => all.get(boon)?.find((s) => s.id === id)
const skill = (p: Profession, name: string) => p.slotSkills.map((s) => p.skills.get(s.id)!).find((s) => s.name === name)!.id

test('a trait gives the boon of a skill only with that skill equipped', () => {
  const p = get('Elementalist')
  const fox = skill(p, "Fox's Fury")
  assert.equal(from(sources(p, withTrait(p, 2415)), 'Might', 2415), undefined)
  const all = sources(p, withTrait(p, 2415, { skills: [null, fox, null, null, null] }))
  assert.deepEqual(from(all, 'Might', 2415)?.skills, ["Fox's Fury"])
  assert.equal(from(all, 'Aegis', 2415), undefined)
})

test('a trait about a kind of skill needs one of that kind', () => {
  const p = get('Engineer')
  assert.equal(from(sources(p, withTrait(p, 473)), 'Might', 473), undefined)
  const all = sources(p, withTrait(p, 473, { skills: [null, skill(p, 'Elixir B'), null, null, null] }))
  assert.ok(from(all, 'Might', 473)?.skills?.includes('Elixir B'))
})

test('a trait about a weapon needs it in one of the sets', () => {
  const p = get('Guardian')
  assert.equal(from(sources(p, withTrait(p, 633)), 'Protection', 633), undefined)
  const all = sources(p, withTrait(p, 633, { weapons: [{ main: null, off: null }, { main: 'Scepter', off: 'Focus' }] }))
  assert.equal(from(all, 'Protection', 633)?.skills?.length, 2)
})

test('an elemental glyph is what triggers Inscription, and attuning to air gives its resistance', () => {
  const p = get('Elementalist')
  const none = sources(p, withTrait(p, 229))
  assert.equal(from(none, 'Might', 229), undefined)
  assert.ok(from(none, 'Resistance', 229))
  const glyph = 'Glyph of Elemental Harmony'
  assert.deepEqual(from(sources(p, withTrait(p, 229, { skills: [skill(p, glyph), null, null, null, null] })), 'Might', 229)?.skills, [glyph])
})

test("a guardian's virtue gives its boon under the name that the elite specialization gives it", () => {
  const p = get('Guardian')
  const build = withTrait(p, 621)
  assert.deepEqual(from(sources(p, build), 'Might', 621)?.skills, [p.skills.get(9115)!.name])
  const hunter: Build = { ...build, specs: [build.specs[2], null, line(27)] }
  assert.deepEqual(from(sources(p, hunter), 'Might', 621)?.skills, [p.skills.get(29887)!.name])
})

test('a trait that needs another boon waits for something else to give it', () => {
  const p = get('Engineer')
  assert.equal(from(sources(p, withTrait(p, 1849)), 'Stability', 1849), undefined)
  const all = sources(p, withTrait(p, 1849, { skills: [null, skill(p, 'Elixir B'), null, null, null] }))
  assert.deepEqual(from(all, 'Stability', 1849)?.boons, ['Might'])
})

test('what only the pet, the phantasms or the mech get is left out', () => {
  for (const [id, trait] of [['Mesmer', 701], ['Ranger', 1056], ['Ranger', 2134], ['Engineer', 2267]] as const) {
    for (const list of sources(get(id), withTrait(get(id), trait)).values()) assert.ok(!list.some((s) => s.id === trait), String(trait))
  }
})

test('a trait about combos needs a field and the right finisher, from two skills of the build', () => {
  const p = get('Engineer')
  const bar = (...names: string[]): Partial<Build> => ({ skills: [null, ...names.map((n) => skill(p, n)), null, null, null].slice(0, 5) })
  const has = (trait: number, more: Partial<Build>) => from(sources(p, withTrait(p, trait, more)), 'Might', trait)
  assert.equal(has(1854, {}), undefined)
  assert.equal(has(1854, { weapons: [{ main: 'Rifle', off: null }, { main: null, off: null }] }), undefined)
  const all = has(1854, { ...bar('Flamethrower'), weapons: [{ main: 'Rifle', off: null }, { main: null, off: null }] })
  assert.ok(all?.combo?.fields.includes('Stoke the Flames'))
  assert.ok(all?.combo?.finishers.includes('Jump Shot'))
})

test('a combo gives its boon with its own field and finisher, and nothing with only one of them', () => {
  const p = get('Engineer')
  const build = (...names: string[]): Build => ({ ...emptyBuild(), skills: [null, ...names.map((n) => skill(p, n)), null, null, null].slice(0, 5) })
  const combo = (boon: string, b: Build) => sources(p, b).get(boon)?.find((s) => s.id < 0)?.combo
  const withElite: Build = { ...build(), skills: [null, null, null, null, skill(p, 'Supply Crate')] }
  assert.equal(combo('Might', withElite), undefined)
  // The flamethrower has both: a fire field and a blast.
  assert.deepEqual(combo('Might', build('Flamethrower')), { fields: ['Stoke the Flames'], finishers: ['Flame Blast'] })
  assert.equal(combo('Swiftness', build('Flamethrower')), undefined)
  for (const p of english) {
    for (const weapon of Object.keys(p.weapons)) {
      const every = (p.id === 'Elementalist' ? ['Fire', 'Water', 'Air', 'Earth'] : [undefined]).flatMap((e) => weaponSkills(p, { main: weapon, off: null }, e))
      const b: Build = { ...emptyBuild(), weapons: [{ main: weapon, off: null }, { main: null, off: null }] }
      for (const [boon, list] of boonSources(p, b, every, mechanics(p, b, 'Fire'))) {
        const [field, finishers] = ({ Might: ['Fire', ['Blast']], Swiftness: ['Lightning', ['Blast']], Regeneration: ['Water', ['Projectile', 'Whirl']] } as Record<string, [string, string[]]>)[boon] ?? []
        for (const { id, combo } of list.filter((s) => s.id < 0)) {
          const can = (name: string, test: (f: Fact) => boolean) => [...p.skills.values()].some((s) => s.name === name && s.facts?.some(test))
          assert.ok(combo?.fields.length && combo.finishers.length, `${p.id} ${weapon} ${id}`)
          for (const name of combo!.fields) assert.ok(can(name, (f) => f.field_type === field), `${name}: ${boon}`)
          for (const name of combo!.finishers) assert.ok(can(name, (f) => Boolean(finishers?.includes(String(f.finisher_type)))), `${name}: ${boon}`)
        }
      }
    }
  }
})

test('an aura from a combo triggers the traits about auras', () => {
  const p = get('Elementalist')
  const of = (main: string | null) => {
    const build = withTrait(p, 289, { weapons: [{ main, off: null }, { main: null, off: null }] })
    const every = ['Fire', 'Water', 'Air', 'Earth'].flatMap((e) => weaponSkills(p, build.weapons[0], e))
    return from(boonSources(p, build, every, mechanics(p, build, 'Fire')), 'Protection', 289)
  }
  assert.equal(of(null), undefined)
  assert.equal(of('Scepter'), undefined)
  const combo = of('Pistol')?.combo
  assert.ok(combo?.fields.length && combo.finishers.length)
})

test("what a combo gives in an attunement needs a finisher that works in it", () => {
  const p = get('Elementalist')
  const none = sources(p, withTrait(p, 2233, { weapons: [{ main: null, off: null }, { main: null, off: null }] }))
  assert.equal(from(none, 'Stability', 2233), undefined)
  for (const weapon of ['Staff', 'Hammer']) {
    const build = withTrait(p, 2233, { weapons: [{ main: weapon, off: null }, { main: null, off: null }] })
    const every = ['Fire', 'Water', 'Air', 'Earth'].flatMap((e) => weaponSkills(p, build.weapons[0], e))
    const gives = boonSources(p, build, every, mechanics(p, build, 'Fire'))
    for (const [boon, element] of [['Might', 'Fire'], ['Stability', 'Earth']] as const) {
      const ends = from(gives, boon, 2233)?.combo?.finishers ?? []
      for (const name of ends) {
        assert.ok([...p.skills.values()].some((s) => s.name === name && (!s.attunement || s.attunement === element)), `${name} in ${element}`)
      }
    }
  }
})

test('traits about movement and about removing conditions need a skill that does it', () => {
  const warrior = get('Warrior')
  assert.equal(from(sources(warrior, withTrait(warrior, 1447)), 'Stability', 1447), undefined)
  const charge = sources(warrior, withTrait(warrior, 1447, { skills: [null, skill(warrior, "Bull's Charge"), null, null, null] }))
  assert.deepEqual(from(charge, 'Stability', 1447)?.skills, ["Bull's Charge"])
  const engineer = get('Engineer')
  assert.equal(from(sources(engineer, withTrait(engineer, 520)), 'Regeneration', 520), undefined)
  const elixir = sources(engineer, withTrait(engineer, 520, { skills: [null, skill(engineer, 'Elixir C'), null, null, null] }))
  assert.ok(from(elixir, 'Regeneration', 520)?.skills?.includes('Elixir C'))
})

test('every rule is for a trait that the data still says gives boons, or triggers the ones that do', () => {
  const giving = new Set(english.flatMap((p) => [...p.traits.values()]
    .filter((t) => [...(t.facts ?? []), ...(t.traited_facts ?? [])].some((f) => (boonId(f.status) && Number(f.duration) > 0)
      || f.type === 'ComboFinisher' || (f.type === 'Number' && removesConditions(f.text)) || (f.type === 'PrefixedBuff' && / Aura$/.test(String(f.status))))).map((t) => t.id)))
  assert.deepEqual([...Object.keys(NEEDS).map(Number), ...NOT_GIVEN].filter((id) => !giving.has(id)), [])
})

test('both languages find the same sources', () => {
  const plain = (all: Map<string, Source[]>) => [...all].map(([boon, list]) => [boon, list.map((s) => [s.id, s.skills?.length, s.boons, s.combo?.fields.length, s.combo?.finishers.length])])
  for (const p of english) {
    const slots = (kind: string) => p.slotSkills.filter((s) => s.slot === kind && !p.skills.get(s.id)!.specialization).map((s) => s.id)
    for (const spec of p.specializations.values()) {
      for (const choice of [0, 1, 2]) {
        const build: Build = {
          ...emptyBuild(),
          specs: [null, null, line(spec.id, ...[0, 1, 2].map((tier) => spec.major_traits[tier * 3 + choice]))],
          skills: p.legends.length ? emptyBuild().skills : [slots('Heal')[choice], ...slots('Utility').slice(choice * 3, choice * 3 + 3), slots('Elite')[choice]],
          legends: p.legends.length ? ['Legend2', 'Legend3'] : [null, null],
        }
        assert.deepEqual(plain(sources(get(p.id, spanish), build)), plain(sources(p, build)), `${p.id} ${spec.name} ${choice}`)
      }
    }
  }
})
