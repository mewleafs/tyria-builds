// Which boons a build gives: a trait only counts with what triggers it.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { boonSources, gainsOf, GEAR_NEEDS, NEEDS, NOT_GIVEN, type Extras, type Source } from '../src/boons.ts'
import { FOOD, gainId, giftFacts, isBetter, LONGER, NAMED_ALIKE, NAMED_APART, NOT_EFFECTS, ownEffects, RELICS, SHARED, SIGILS, STRONGER } from '../src/effects.ts'
import { setLang } from '../src/i18n.ts'
import { WHEN } from '../src/triggers.ts'
import type { Fact } from '../scripts/data/types.ts'
import { emptyBuild, toProfession, weaponSkills, type Build, type Profession } from '../src/game.ts'
import { inMode } from '../src/live.ts'
import { mechanics } from '../src/mechanics.ts'
import { removesConditions, whoGets } from '../src/words.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/${path}`, import.meta.url), 'utf8'))
const [gear, pvp, modes] = await Promise.all(['en/gear.json', 'pvp.json', 'modes.json'].map(read))
const ids: string[] = (await read('en/index.json')).professions.map((p: { id: string }) => p.id)
const load = (lang: string) => Promise.all(ids.map(async (id) => toProfession(await read(`${lang}/professions/${id}.json`))))
/** As in PvE: the API mixes in some numbers of the other modes. */
const inPve = async (lang: 'es' | 'en') => {
  const all = await load(lang)
  setLang(lang)
  return all.map((p) => inMode(p, 'pve', modes))
}
const spanish = await inPve('es')
const english = await inPve('en')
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
  const glyph = 'Glyph of Storms'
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
    .filter((t) => [...(t.facts ?? []), ...(t.traited_facts ?? [])].some((f) => gainId(f)
      || f.type === 'ComboFinisher' || (f.type === 'Number' && removesConditions(f.text)))).map((t) => t.id)))
  assert.deepEqual([...Object.keys(NEEDS), ...Object.keys(WHEN)].map(Number).concat(NOT_GIVEN).filter((id) => !giving.has(id)), [])
})

test('every trait that gives something says what triggers it', () => {
  const silent = english.flatMap((p) => [...p.traits.values()].filter((t) => !NEEDS[t.id] && !WHEN[t.id] && !NOT_GIVEN.includes(t.id)
    && [...(t.facts ?? []), ...(t.traited_facts ?? [])].some((f) => gainId(f) && !f.prefix && !isBetter(f))).map((t) => `${t.id} ${t.name}`))
  assert.deepEqual(silent, [])
})

test('the skills and keys that trigger a trait are its profession\'s', () => {
  for (const [id, when] of Object.entries(WHEN)) {
    const p = english.find((q) => q.traits.has(Number(id)))
    for (const { skills = [], key = [] } of [when, ...Object.values(when.only ?? {})]) {
      for (const s of skills) assert.ok(p?.skills.has(s), `${id}: ${s}`)
      for (const k of key) assert.match(k, /^F[1-5]$/)
    }
  }
})

test('the names, icons and texts written in the code are still those of the data', () => {
  const facts = (list: Profession[]) => list.flatMap((p) => [...p.skills.values(), ...p.traits.values()].flatMap((r) => [...(r.facts ?? []), ...(r.traited_facts ?? [])]))
  for (const [i, all] of [facts(spanish), facts(english)].entries()) {
    const names = new Set(all.map((f) => f.status))
    for (const pair of [...NOT_EFFECTS, ...NAMED_ALIKE, ...NAMED_APART]) assert.ok(names.has(pair[i]), pair[i])
    for (const { name, icon, description } of Object.values(SHARED)) {
      assert.ok(all.some((f) => f.status === name[i] && f.icon === icon && f.description === description[i]), name[i])
    }
  }
  const traits = new Map(english.flatMap((p) => [...p.traits]))
  for (const id of Object.keys(LONGER)) assert.ok(traits.get(Number(id))?.facts?.some((f) => f.type === 'Percent' && f.text === 'Duration Increase'), id)
  for (const { trait, relic, percent } of Object.values(STRONGER).flat()) {
    if (relic) assert.ok(gear.relics.some((r: { id: number }) => r.id === relic), String(relic))
    else assert.ok(percent === undefined ? traits.has(trait!) : traits.get(trait!)?.facts?.some((f) => f.type === 'Percent'), String(trait))
  }
})

test('a source says how much it gives, before and after what the build improves', () => {
  const p = get('Guardian')
  const shout = { skills: [null, skill(p, '"Stand Your Ground!"'), null, null, null] }
  const amounts = (build: Build, extras?: Extras) =>
    gainsOf(p, build, [], mechanics(p, build, 'Fire'), extras).boons.get('Resolution')!.find((s) => s.kind === 'skill')!.amounts
  assert.deepEqual(amounts({ ...emptyBuild(), ...shout }), [{ stacks: 1, seconds: 5 }])
  const longer = amounts(withTrait(p, 604, shout), { longer: () => 25 })
  assert.deepEqual(longer, [{ stacks: 1, seconds: 7.5, was: { stacks: 1, seconds: 5 }, by: [{ name: 'Virtue of Resolution', percent: 25 }], longer: 25 }])
  // Never more than double.
  assert.equal(amounts(withTrait(p, 604, shout), { longer: () => 90 })[0].seconds, 10)
})

test('a trait that makes a skill better shows in the numbers of that skill, not as one more source', () => {
  const p = get('Revenant')
  const build = withTrait(p, 2100)
  const { boons, effects } = gainsOf(p, build, [], mechanics(p, build, 'Fire'))
  const [command, ...rest] = boons.get('Might')!
  assert.deepEqual([command.name, command.place, rest.length], ['Heroic Command', 'F2', 0])
  assert.deepEqual(command.amounts[0].by, [{ name: 'Lasting Legacy' }])
  const fervor = effects.find((e) => e.id === "Kalla's Fervor")!
  assert.ok(fervor.sources.length > 0 && fervor.sources.every((s) => s.id !== 2100))
  assert.deepEqual(fervor.sources.find((s) => s.name === 'Heroic Command')!.amounts, [{ stacks: 1, seconds: 12, was: { stacks: 1, seconds: 8 }, by: [{ name: 'Lasting Legacy' }] }])
})

test('what only one skill or trait does, under its own name, is not a special effect of the build', () => {
  const p = get('Elementalist')
  // Weaver, with a hammer: Elements of Rage and Flame Wheel have their own names, and Superspeed is for everybody.
  const own = ownEffects([...p.skills.values(), ...p.traits.values()])
  for (const name of ['Flame Wheel', 'Elements of Rage']) assert.ok(own.has(name), name)
  for (const name of ['Superspeed', 'Fire Aura', 'Electric Enchantment', 'Elemental Empowerment']) assert.ok(!own.has(name), name)
  const flames = [...p.skills.values()].filter((s) => s.name === 'Flame Wheel')
  assert.deepEqual(gainsOf(p, emptyBuild(), flames, mechanics(p, emptyBuild(), 'Fire')).effects.map((e) => e.id), [])
  // The same ones in both languages.
  for (const [i, en] of english.entries()) {
    const facts = (q: Profession) => {
      const list = ownEffects([...q.skills.values(), ...q.traits.values()])
      return [...q.skills.values(), ...q.traits.values()].flatMap((r) => [...(r.facts ?? []), ...(r.traited_facts ?? [])].map((f) => list.has(String(f.status))))
    }
    assert.deepEqual(facts(spanish[i]), facts(en), en.name)
  }
})

test('a skill says where it is, and a trait what triggers it', () => {
  const p = get('Engineer')
  const kit = sources(p, { ...emptyBuild(), skills: [null, skill(p, 'Flamethrower'), null, null, null] })
  assert.ok([...kit.values()].flat().some((s) => s.place === 'Flamethrower'))
  const guardian = get('Guardian')
  const courage = from(sources(guardian, withTrait(guardian, 612)), 'Stability', 612)!
  assert.deepEqual([courage.skills, courage.places], [['Virtue of Courage'], { 'Virtue of Courage': 'F3' }])
  assert.deepEqual(from(sources(guardian, withTrait(guardian, 562)), 'Might', 562)?.on, ['crit'])
})

test('relics and sigils give boons and effects when the build triggers them', () => {
  const p = get('Guardian')
  const item = (list: 'relics' | 'sigils', id: number) => gear[list].find((r: { id: number }) => r.id === id)
  const gains = (build: Build, extras: Extras) => gainsOf(p, build, [], mechanics(p, build, 'Fire'), extras)
  const relic = item('relics', 104256) // Altruism, which needs a healing skill
  assert.equal(gains(emptyBuild(), { relic }).boons.get('Might'), undefined)
  const heal: Build = { ...emptyBuild(), skills: [skill(p, 'Shelter'), null, null, null, null] }
  const might = gains(heal, { relic }).boons.get('Might')![0]
  assert.deepEqual([might.kind, might.who, might.cooldown, might.skills, might.amounts], ['relic', 'group', 20, ['Shelter'], [{ stacks: 8, seconds: 10 }]])
  assert.deepEqual(gains({ ...heal, mode: 'wvw' }, { relic }).boons.get('Might')![0].amounts, [{ stacks: 6, seconds: 8 }])
  assert.ok(gains(heal, { relic: item('relics', 103984) }).effects.some((e) => e.id === 'Frost Aura'))
  assert.deepEqual(gains(emptyBuild(), { sigils: [item('sigils', 24601)] }).boons.get('Might')![0].on, ['swapTo'])
})

test('food gives boons too, and says how often', () => {
  const p = get('Guardian')
  const eat = (id: number, build = emptyBuild()) =>
    gainsOf(p, build, [], mechanics(p, build, 'Fire'), { food: gear.food.find((f: { id: number }) => f.id === id), longer: () => 20 }).boons.get('Might')?.[0]
  const cactus = eat(66536)!
  assert.deepEqual([cactus.kind, cactus.chance, cactus.on, cactus.cooldown, cactus.amounts[0].seconds], ['food', 33, ['crit'], 1, 6])
  assert.deepEqual(eat(48921), undefined)
  assert.deepEqual(eat(48921, { ...emptyBuild(), skills: [skill(p, 'Shelter'), null, null, null, null] })?.skills, ['Shelter'])
})

test('every dish whose text names a boon is in the table, with its boon and its chance', () => {
  const boons = ['Might', 'Fury', 'Swiftness', 'Quickness', 'Protection', 'Regeneration', 'Vigor', 'Aegis', 'Stability', 'Resistance', 'Resolution', 'Alacrity']
  for (const { id, name, bonuses = [] } of gear.food as { id: number; name: string; bonuses?: string[] }[]) {
    const lines = bonuses.filter((line) => !line.includes('Endurance') && boons.some((b) => new RegExp(`\\b${b}\\b`).test(line)))
    assert.deepEqual(Object.keys(FOOD[id]?.gives ?? {}), boons.filter((b) => lines.some((line) => line.includes(b))), name)
    if (!lines.length) continue
    const chance = Number(/(\d+)%/.exec(lines[0])?.[1] ?? 100)
    assert.equal(FOOD[id].chance ?? 100, chance, name)
    assert.ok(Boolean(FOOD[id].on) !== Boolean(GEAR_NEEDS[id]), name)
  }
})

test("the gear's numbers agree with the game's texts", () => {
  for (const [id, gift] of Object.entries(RELICS)) {
    const relic = gear.relics.find((r: { id: number }) => r.id === Number(id))
    assert.ok(relic && Boolean(gift.on) !== Boolean(GEAR_NEEDS[Number(id)]), id)
    for (const gain of Object.keys(gift.gives)) assert.ok(relic.description.toLowerCase().includes(gain.toLowerCase()), `${relic.name}: ${gain}`)
    // What the wiki's copy in modes.json has by mode.
    for (const { label, modes: where, value } of modes.relics[id] ?? []) {
      const gain = Object.keys(gift.gives).find((g) => g.toLowerCase() === label)
      if (!gain) continue
      for (const mode of where) assert.ok(giftFacts(gift, mode).some((f) => f.duration === value), `${relic.name}: ${label} in ${mode}`)
    }
  }
  for (const [id, gift] of Object.entries(SIGILS)) {
    const own = gear.sigils.find((s: { id: number }) => s.id === Number(id))?.description
    const text: string = own ?? pvp.sigils.find((s: { id: number }) => s.id === Number(id))?.description.en
    assert.ok(text && Boolean(gift.on) !== Boolean(GEAR_NEEDS[Number(id)]), id)
    for (const [gain, [stacks, seconds]] of Object.entries(gift.gives) as [string, [number, number]][]) {
      assert.ok(text.toLowerCase().includes(gain.toLowerCase()), text)
      if (id !== '81221') assert.ok(text.includes(String(seconds)) && (stacks === 1 || text.includes(String(stacks))), text)
    }
  }
})

test('both languages agree on who gets each boon', () => {
  let known = 0
  english.forEach((p, i) => {
    for (const kind of ['skills', 'traits'] as const) {
      for (const [id, record] of p[kind]) {
        const other = spanish[i][kind].get(id)!
        record.facts?.forEach((fact, n) => {
          if (!gainId(fact)) return
          const [en, es] = [whoGets(record.description, String(fact.status)), whoGets(other.description, String(other.facts![n].status))]
          assert.ok(!en || !es || en === es, `${record.name}: ${fact.status}`)
          if (en && es) known++
        })
      }
    }
  })
  assert.ok(known > 900, String(known))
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

test('the boons that the API leaves out are there, by mode', async () => {
  const [necromancer] = (await load('en')).filter((p) => p.id === 'Necromancer')
  const boons = (mode: 'pve' | 'pvp' | 'wvw') => inMode(necromancer, mode, modes).traits.get(2194)!.facts!
    .filter((f) => gainId(f)).map((f) => `${f.status} ${f.apply_count} ${f.duration}`).sort()
  assert.deepEqual(boons('pve'), ['Fury 1 4', 'Quickness 1 4'])
  assert.deepEqual(boons('pvp'), ['Fury 1 4', 'Quickness 1 4'])
  assert.deepEqual(boons('wvw'), ['Fury 1 4', 'Might 3 8', 'Swiftness 1 4'])
  // None left without its boons, besides one that only inflicts conditions.
  const left = english.flatMap((p) => [...p.skills.values(), ...p.traits.values()].filter((r) => r.facts?.some((f) => f.type === 'BuffArray')).map((r) => r.id))
  assert.deepEqual(left, [80210, 76503])
})
