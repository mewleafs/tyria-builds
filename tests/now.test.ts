// The bar as the character plays: attunements, forms, weapon sets and water.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { chainOf } from '../src/chains.ts'
import { DOWNED } from '../src/downed.ts'
import { emptyBuild, fromView, isLandOnly, setLegend, setRace, setSkill, setSpec, setVersion, setWeapon, skillOptions, toProfession, viewOf, weaponOptions, type Build } from '../src/game.ts'
import { setExotic, WEIGHTS } from '../src/gear.ts'
import { ATTRIBUTE_ICONS, BOON_ICONS } from '../src/icons.ts'
import { attune, isDry, now, stepTo, strengthOf, swapTo, takeUnderwater, toggleForm } from '../src/now.ts'
import { newPlay, type Play } from '../src/state.ts'
import { ATTRIBUTE_IDS, BOON_IDS, race } from '../src/words.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/es/${path}`, import.meta.url), 'utf8'))
const gear = await read('gear.json')
const ids: string[] = (await read('index.json')).professions.map((p: { id: string }) => p.id)
const professions = await Promise.all(ids.map(async (id) => toProfession(await read(`professions/${id}.json`))))
const get = (id: string) => professions.find((p) => p.id === id)!
const names = (cells: { skill: { name: string } | null }[]) => cells.map((c) => c.skill?.name)
const look = (id: string, build: Build, play: Partial<Play> = {}) => now(get(id), build, { ...newPlay(), ...play }, gear)

test('the set in use gives the bar, and swapping leaves a kit', () => {
  const p = get('Engineer')
  const kit = skillOptions(p, emptyBuild(), 1).find((s) => s.name === 'Kit de granadas')!
  const build = setSkill(setWeapon(p, emptyBuild(), 0, 'main', 'Rifle'), 1, kit.id)
  const land = look('Engineer', build)
  assert.equal(land.slots[1].opens, String(kit.id))
  const play = toggleForm(newPlay(), String(kit.id))
  const open = now(p, build, play, gear)
  assert.equal(open.form?.name, 'Kit de granadas')
  assert.notDeepEqual(names(open.bar), names(land.bar))
  assert.equal(toggleForm(play, String(kit.id)).form, null)
  assert.equal(swapTo(play, 1).form, null)
  assert.equal(now(p, setSkill(build, 1, null), play, gear).form, null)
})

test('attuning changes the bar; a tempest overloads and a weaver keeps the old one in the off hand', () => {
  const p = get('Elementalist')
  const staff = setWeapon(p, emptyBuild(), 0, 'main', 'Staff')
  const water = attune(newPlay(), 'Water')
  assert.notDeepEqual(names(look('Elementalist', staff).bar), names(now(p, staff, water, gear).bar))
  assert.deepEqual(now(p, staff, water, gear).attunements, ['Water', 'Water'])
  const tempest = now(p, setSpec(p, staff, 2, 48), water, gear)
  assert.deepEqual(names(tempest.keys), ['Sintonía con el fuego', 'Sobrecargar agua', 'Sintonía con el aire', 'Sintonía con la tierra'])
  assert.deepEqual(now(p, setSpec(p, staff, 2, 56), water, gear).attunements, ['Water', 'Fire'])
})

test('the boons that a build gives are the same in every attunement', () => {
  const p = get('Elementalist')
  const build = setSpec(p, setWeapon(p, emptyBuild(), 0, 'main', 'Hammer'), 2, 67)
  const of = (element: string) => [...now(p, build, attune(newPlay(), element), gear).gives].map(([boon, list]) => [boon, list.length]).sort()
  for (const element of ['Water', 'Air', 'Earth']) assert.deepEqual(of(element), of('Fire'))
  for (const boon of ['Might', 'Resolution', 'Quickness', 'Protection']) assert.ok(of('Fire').some(([b]) => b === boon), boon)
})

test('forms change the keys, the slots or the first skill, as each one does', () => {
  const berserker = setWeapon(get('Warrior'), setSpec(get('Warrior'), emptyBuild(), 2, 18), 0, 'main', 'Axe')
  assert.deepEqual(names(look('Warrior', berserker).keys), ['Eviscerar', 'Berserker'])
  assert.deepEqual(names(look('Warrior', berserker, { form: '30435' }).keys), ['Decapitar', 'Berserker'])
  // The mirage has an ambush with every weapon, on land and underwater.
  for (const underwater of [false, true]) {
    for (const weapon of weaponOptions(get('Mesmer'), 'main', underwater)) {
      const mirage = setSpec(get('Mesmer'), emptyBuild(), 2, 59)
      const build = fromView(mirage, setWeapon(get('Mesmer'), viewOf(mirage, underwater), 0, 'main', weapon))
      assert.ok(look('Mesmer', build, { underwater }).keys.some((k) => k.opens === 'ambush'), `${weapon} ${underwater}`)
    }
  }
  const mirage = setWeapon(get('Mesmer'), setSpec(get('Mesmer'), emptyBuild(), 2, 59), 0, 'main', 'Axe')
  assert.equal(look('Mesmer', mirage).keys.at(-1)!.name, 'Emboscada')
  assert.equal(names(look('Mesmer', mirage, { form: 'ambush' }).bar)[0], 'Hachas imaginarias')
  const vindicator = setLegend(setSpec(get('Revenant'), emptyBuild(), 2, 69), 0, 'Legend7')
  assert.equal(names(look('Revenant', vindicator, { form: '81410' }).slots)[4], 'Urna de san Viktor')
  const galeshot = look('Ranger', setSpec(get('Ranger'), emptyBuild(), 2, 78), { form: '76787' })
  assert.equal(galeshot.form?.bars, 2)
  assert.equal(names(look('Ranger', setSpec(get('Ranger'), emptyBuild(), 2, 55), { form: '42944' }).keys).length, 2)
})

test('every form of every profession can be opened from something on screen', () => {
  for (const p of professions) {
    for (const spec of [null, ...[...p.specializations.values()].filter((s) => s.elite).map((s) => s.id)]) {
      let build = setWeapon(p, setSpec(p, emptyBuild(), 2, spec), 0, 'main', weaponOptions(p, 'main')[0])
      if (p.pets.size) build = { ...build, pets: [1, null] }
      if (p.legends.length) build = setLegend(build, 0, 'Legend2')
      for (const underwater of [false, true]) {
        const start = { ...newPlay(), underwater }
        const cells = now(p, build, start, gear)
        for (const { opens } of [...cells.keys, ...cells.slots]) {
          if (!opens) continue
          const after = now(p, build, toggleForm(start, opens), gear)
          assert.equal(after.form?.id, opens, `${p.id} ${spec}`)
          assert.ok([...after.keys, ...after.slots].some((c) => c.opens === opens), `${p.id} ${spec}: ${opens} can't be closed`)
        }
      }
    }
  }
})

test('no list of a key has gaps underwater', () => {
  for (const p of professions) {
    for (const { id } of [...p.specializations.values()].filter((s) => s.elite)) {
      for (const cell of look(p.id, setSpec(p, emptyBuild(), 2, id), { underwater: true }).keys) {
        for (const { skills } of cell.list ?? []) assert.ok(skills.length && skills.every(Boolean), `${p.id} ${id}`)
      }
    }
  }
})

test('takes underwater only what works there', () => {
  const p = get('Guardian')
  let build = setRace(p, emptyBuild(), 'Human')
  for (const slot of [0, 1, 2, 3, 4]) build = setSkill(build, slot, skillOptions(p, build, slot)[0].id)
  const wet = takeUnderwater(p, build)
  assert.ok(isDry(build) && !isDry(wet))
  wet.water.skills.forEach((id, i) => assert.ok(id === null || id === build.skills[i]))
  assert.deepEqual(wet.skills, build.skills)
})

test('weapon strength for the damage of a skill, only when it is known', () => {
  const p = get('Guardian')
  const build = setWeapon(p, setWeapon(p, emptyBuild(), 0, 'main', 'Greatsword'), 1, 'main', 'Greatsword')
  const greatsword = { slot: 'Weapon_1', weapon_type: 'Greatsword' }
  const of = (b: typeof build, skill: object, set = 0) => strengthOf(p, b, gear, set, skill)
  assert.equal(of(build, { slot: 'Heal', weapon_type: 'None' }), 690.5)
  assert.equal(of(build, greatsword), 1100)
  assert.equal(of(build, { slot: 'Weapon_1', weapon_type: 'None' }), undefined)
  // The rarity is the one of the set in use.
  const exotic = setExotic(build, ['main2'], true)
  assert.equal(of(exotic, greatsword), 1100)
  assert.equal(of(exotic, greatsword, 1), of({ ...build, mode: 'pvp' }, greatsword))
  assert.ok(of(exotic, greatsword, 1)! < 1100)
})

test('kits and profession keys take the rarity of the main hand, and shrouds stay unknown', () => {
  const p = get('Engineer')
  const armed = setWeapon(p, emptyBuild(), 0, 'main', 'Mace')
  const kit = { slot: 'Weapon_1', type: 'Bundle', weapon_type: 'None' }
  const belt = { slot: 'Toolbelt', type: 'Toolbelt', weapon_type: 'None' }
  assert.equal(strengthOf(p, armed, gear, 0, kit), 968.5)
  assert.equal(strengthOf(p, setExotic(armed, ['main1'], true), gear, 0, kit), 922.5)
  assert.equal(strengthOf(p, emptyBuild(), gear, 0, kit), undefined)
  assert.equal(strengthOf(p, emptyBuild(), gear, 0, belt), 690.5)
  assert.ok(strengthOf(p, armed, gear, 0, belt)! > 1000)
  const reaper = get('Necromancer')
  assert.equal(strengthOf(reaper, setWeapon(reaper, emptyBuild(), 0, 'main', 'Greatsword'), gear, 0, { slot: 'Downed_1', type: 'Transform', weapon_type: 'None' }), undefined)
})

test('names and icons that the interface writes by hand match the data', () => {
  const icons = new Set(professions.flatMap((p) => [...p.skills.values(), ...p.traits.values()].flatMap((r) => (r.facts ?? []).map((f) => f.icon))))
  for (const boon of BOON_IDS) assert.ok(icons.has(BOON_ICONS[boon]), boon)
  for (const attribute of ATTRIBUTE_IDS) assert.ok(ATTRIBUTE_ICONS[attribute], attribute)
  for (const p of professions) {
    for (const { id, name } of p.races) assert.equal(race(id), name)
    assert.ok(gear.slots.find((s: { id: string }) => s.id === 'Helm').icon[WEIGHTS[p.id]])
  }
})

test('a skill goes through its chain on its own, and swapping takes it back to the start', () => {
  const p = get('Guardian')
  const build = setWeapon(p, setWeapon(p, emptyBuild(), 0, 'main', 'Sword'), 0, 'off', 'Shield')
  const seen = (play: Play) => now(p, build, play, gear).bar
  const ids = (play: Play) => seen(play).map((c) => c.skill!.id)
  const start = ids(newPlay())
  // The data's flip stops at the second step: the third is only in `next_chain`.
  assert.deepEqual(seen(newPlay())[0].chain!.steps.map((s) => s.id), [9105, 9106, 9227])
  assert.equal(seen(newPlay())[1].chain, undefined)
  let play = stepTo(newPlay(), seen(newPlay())[0].chain!)
  assert.deepEqual(ids(play), [9106, ...start.slice(1)])
  play = stepTo(play, seen(play)[0].chain!)
  play = stepTo(play, seen(play)[4].chain!)
  assert.deepEqual([ids(play)[0], ids(play)[4]], [9227, 9224])
  assert.equal(ids(stepTo(play, seen(play)[0].chain!))[0], 9105)
  assert.equal(ids(stepTo(play, seen(play)[0].chain!, 1))[0], 9106)
  assert.deepEqual(ids(swapTo(play, 0)), start)
})

test("the forge, kits and chosen skills have chains; what opens a set doesn't", () => {
  const guardian = get('Guardian')
  const luminary = setSpec(guardian, emptyBuild(), 2, 81)
  const forge = look('Guardian', luminary, { form: '77073' })
  assert.deepEqual(forge.bar.map((c) => c.chain?.steps.length ?? 1), [1, 2, 2, 2, 2])
  assert.equal(forge.form!.bars, 1)
  assert.equal(forge.keys.find((k) => k.key === 'F4')!.chain, undefined)

  const kit = look('Engineer', { ...emptyBuild(), skills: [null, 5904, 5836, null, null] }, { form: '5904' })
  assert.equal(kit.bar[0].chain!.steps.length, 3)
  assert.equal(kit.slots[1].chain, undefined)
  assert.equal(kit.slots[2].chain!.steps.length, 2)
})

test("a chain leaves out what isn't its next step", () => {
  const steps = (id: string, build: Build, first: number) => chainOf(get(id), build, get(id).skills.get(first)!).map((s) => s.id)
  assert.deepEqual(steps('Guardian', emptyBuild(), 9194), [9194]) // A trait's version
  assert.deepEqual(steps('Guardian', emptyBuild(), 9120), [9120]) // A copy with the same name
  assert.deepEqual(steps('Guardian', emptyBuild(), 9115), [9115]) // Another specialization's
  assert.deepEqual(steps('Ranger', emptyBuild(), 72922), [72922, 73112, 73087]) // The flip would skip two
})

test('chains are the same in both languages, and only the known ones repeat a name', async () => {
  // Real second steps with the name of the first, checked against the English wiki. Copies go in `COPIES`.
  const REAL = [6104, 9224, 71796, 71854, 76744, 76784, 77092]
  const repeated = new Set<number>()
  for (const p of professions) {
    const english = toProfession(JSON.parse(await readFile(new URL(`../public/data/en/professions/${p.id}.json`, import.meta.url), 'utf8')))
    for (const spec of [...p.specializations.values()].filter((s) => s.elite)) {
      const build = setSpec(p, emptyBuild(), 2, spec.id)
      for (const skill of p.skills.values()) {
        const chain = chainOf(english, build, english.skills.get(skill.id)!)
        assert.deepEqual(chainOf(p, build, skill).map((s) => s.id), chain.map((s) => s.id))
        chain.forEach((s, i) => { if (s.name === chain[i - 1]?.name) repeated.add(s.id) })
      }
    }
  }
  assert.deepEqual([...repeated].sort((a, b) => a - b), REAL)
})

test("a ranger picks each hammer skill, and an untamed changes them by unleashing", () => {
  const p = get('Ranger')
  const hammer = setWeapon(p, emptyBuild(), 0, 'main', 'Hammer')
  const ids = (build: Build, play: Partial<Play> = {}) => look('Ranger', build, play).bar.map((c) => c.skill!.id)
  const cells = look('Ranger', hammer).bar
  assert.deepEqual(cells.map((c) => c.versions?.map((s) => s.id)), [undefined, [69167, 63335], [69262, 63197], [69340, 63131], [69212, 63208]])
  const picked = setVersion(hammer, cells[4].versions!, 63208)
  assert.deepEqual(ids(picked), [63118, 69167, 69262, 69340, 63208])
  assert.deepEqual(ids(setVersion(picked, cells[4].versions!, 69212)), ids(hammer))
  // Only the picked one gives its boons.
  const might = (build: Build) => look('Ranger', build).gives.get('Might')?.map((s) => s.id) ?? []
  assert.ok(might(picked).includes(63208) && !might(hammer).includes(63208))

  const untamed = setSpec(p, picked, 2, 72)
  assert.deepEqual(ids(untamed), ids(hammer))
  assert.ok(look('Ranger', untamed).bar.every((c) => !c.versions))
  // Unleashed, the first skill and its chain stay. The ambush, a moment of being unleashed, changes that one too.
  assert.deepEqual(ids(untamed, { form: '63147' }), [63118, 63335, 63197, 63131, 63208])
  assert.equal(look('Ranger', untamed, { form: '63147' }).bar[0].chain!.steps.length, 3)
  assert.deepEqual(ids(untamed, { form: 'ambush' }), [63438, 63335, 63197, 63131, 63208])
  assert.deepEqual(untamed.versions, [63208])
  assert.ok(look('Ranger', setWeapon(p, emptyBuild(), 0, 'main', 'Greatsword')).bar.every((c) => !c.versions))
})

test('an ambush only changes the first skill of the other weapons, and being unleashed none', () => {
  const p = get('Ranger')
  const untamed = setSpec(p, setWeapon(p, emptyBuild(), 0, 'main', 'Greatsword'), 2, 72)
  const ids = (play: Partial<Play> = {}) => look('Ranger', untamed, play).bar.map((c) => c.skill!.id)
  const opened = look('Ranger', untamed).keys.filter((k) => k.skill).map((k) => [k.key, k.skill!.id, k.opens])
  assert.deepEqual(opened, [['F5', 63344, '63344'], ['F5', 63147, undefined], ['', 63350, 'ambush']])
  assert.deepEqual(ids({ form: 'ambush' }), [63350, ...ids().slice(1)])
  assert.deepEqual(ids({ form: '63147' }), ids())
})

test("stealth changes the thief's first skill with every weapon, and a deadeye's spends malice", () => {
  const p = get('Thief')
  for (const spec of [null, 7, 58, 71, 77]) {
    for (const underwater of [false, true]) {
      for (const weapon of weaponOptions(p, 'main', underwater)) {
        const weapons: Build['weapons'] = [{ main: weapon, off: null }, { main: null, off: null }]
        const build = setSpec(p, underwater ? { ...emptyBuild(), water: { ...emptyBuild().water, weapons } } : { ...emptyBuild(), weapons }, 2, spec)
        const usual = look('Thief', build, { underwater })
        const [attack, ...rest] = look('Thief', build, { underwater, form: 'stealth' }).bar
        const where = `${weapon} ${spec} ${underwater}`
        assert.ok(usual.keys.some((k) => k.opens === 'stealth'), where)
        assert.notEqual(attack.skill!.id, usual.bar[0].skill!.id, where)
        assert.equal(attack.skill!.weapon_type, weapon, where)
        assert.equal(attack.chain, undefined, where)
        // The deadeye's versions are the only ones of that specialization.
        assert.equal(attack.skill!.specialization === 58, spec === 58, where)
        assert.deepEqual(rest.map((c) => c.skill?.id), usual.bar.slice(1).map((c) => c.skill?.id), where)
      }
    }
  }
  assert.ok(look('Thief', emptyBuild()).keys.every((k) => k.opens !== 'stealth'))
})

test("a ranger's land spear changes in stealth, except its first skill", () => {
  const p = get('Ranger')
  const spear = setWeapon(p, emptyBuild(), 0, 'main', 'Spear')
  const ids = (build: Build, play: Partial<Play> = {}) => look('Ranger', build, play).bar.map((c) => c.skill!.id)
  assert.deepEqual(ids(spear, { form: 'stealth' }), [ids(spear)[0], 73030, 72913, 73150, 72993])
  for (const cell of look('Ranger', spear, { form: 'stealth' }).bar.slice(1)) {
    assert.equal(cell.skill!.slot, `Weapon_${cell.key}`)
  }
  const wet = { ...emptyBuild(), water: { ...emptyBuild().water, weapons: spear.weapons } }
  assert.ok(look('Ranger', wet, { underwater: true }).keys.every((k) => k.opens !== 'stealth'))
})

test('what a state puts in place of a skill counts once, under that state', () => {
  const places = (id: string, build: Build, gain: string) => {
    const { gives, effects } = look(id, build)
    return (gives.get(gain) ?? effects.find((e) => e.id === gain)?.sources ?? []).map((s) => [s.id, s.place])
  }
  const armed = (id: string, weapon: string, spec: number) => setSpec(get(id), setWeapon(get(id), emptyBuild(), 0, 'main', weapon), 2, spec)
  assert.deepEqual(places('Mesmer', armed('Mesmer', 'Greatsword', 59), 'Might').filter(([id]) => id === 44241), [[44241, 'Emboscada']])
  assert.deepEqual(places('Thief', armed('Thief', 'Staff', 58), 'Quickness').filter(([id]) => id === 69250), [[69250, 'Sigilo']])
  const might = places('Ranger', armed('Ranger', 'Hammer', 72), 'Might').filter(([id]) => id === 63208)
  assert.deepEqual(might, [[63208, get('Ranger').skills.get(63147)!.name]])
})

test("the vindicator's switch shows each half on its own", () => {
  const p = get('Revenant')
  const build = setLegend(setSpec(p, emptyBuild(), 2, 69), 0, 'Legend7')
  const red = look('Revenant', build).slots
  const blue = look('Revenant', build, { form: '81410' }).slots
  assert.deepEqual(red.map((c) => c.skill!.id), [62719, 62832, 62962, 62878, 62942])
  assert.ok(red.every((c) => !c.chain))
  assert.deepEqual(blue.map((c) => c.skill!.id), [62680, 62702, 62941, 62796, 62687])
  // Another weapon leaves it as it is.
  const play = { ...newPlay(), form: '81410' }
  assert.equal(swapTo(play, 1, look('Revenant', build, play).form).form, '81410')
})

test('a trait puts its own skill in the place of the usual one', () => {
  const line = (id: number, trait: number): Build['specs'] => [{ id, traits: [trait, trait, trait] }, null, null] as unknown as Build['specs']
  const hammer = setWeapon(get('Guardian'), emptyBuild(), 0, 'main', 'Hammer')
  assert.equal(look('Guardian', hammer).bar[1].skill!.id, 9194)
  assert.equal(look('Guardian', { ...hammer, specs: line(46, 587) }).bar[1].skill!.id, 53482)
  const scepter = setWeapon(get('Necromancer'), emptyBuild(), 0, 'main', 'Scepter')
  assert.equal(look('Necromancer', { ...scepter, specs: line(39, 801) }).bar[2].skill!.id, 51647)
  const shroud = (build: Build, underwater = false) => look('Necromancer', build, { form: '10574', underwater }).bar.map((c) => c.skill?.id)
  assert.deepEqual(shroud(scepter), [10554, 10604, 10588, 10594, 19504])
  assert.deepEqual(shroud({ ...scepter, specs: line(50, 905) }), [18504, 10604, 10588, 10594, 19504])
  // It has its own skills underwater.
  assert.deepEqual(shroud(scepter, true), [10690, 10644, 10645, 10643, 19504])
  assert.deepEqual(shroud({ ...scepter, specs: line(50, 905) }, true), [24287, 10644, 10645, 10643, 19504])
})

test('a downed character has the four skills of its profession, on land and underwater, and they count for nothing', () => {
  for (const p of professions) {
    for (const underwater of [false, true]) {
      const play = { ...newPlay(), underwater }
      const [up, down] = [play, toggleForm(play, DOWNED)].map((x) => now(p, emptyBuild(), x, gear))
      assert.deepEqual(down.bar.map((c) => c.skill?.slot), ['Downed_1', 'Downed_2', 'Downed_3', 'Downed_4', undefined], p.id)
      assert.ok(down.bar.every(({ skill, chain }) => !chain && (!skill || !underwater || !isLandOnly(skill))), p.id)
      assert.deepEqual([down.gives, down.conditions, down.totals, down.keys], [up.gives, up.conditions, up.totals, up.keys])
      assert.equal(strengthOf(p, down.view, gear, 0, down.bar[0].skill!), 690.5)
      assert.equal(down.form?.bars, p.id === 'Thief' && !underwater ? 2 : 1)
    }
  }
  const p = get('Guardian')
  const staff = setWeapon(p, emptyBuild(), 0, 'main', 'Staff')
  const downed = toggleForm(newPlay(), DOWNED)
  assert.equal(now(p, staff, toggleForm(downed, DOWNED), gear).bar[0].skill?.weapon_type, 'Staff')
  assert.equal(now(p, staff, swapTo(downed, 0, now(p, staff, downed, gear).form), gear).form, null)
  assert.deepEqual(names(look('Thief', emptyBuild(), { form: `${DOWNED}/1` }).bar).slice(0, 2), ['Cuchillo ponzoñoso', 'Escape sombrío'])
})
