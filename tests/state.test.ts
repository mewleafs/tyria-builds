// Coming back to a build from its link, whole or damaged.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { emptyBuild, fromView, legendOptions, setLegend, setRace, setSkill, setSpec, setWeapon, skillOptions, toggleTrait, toProfession, viewOf, weaponOptions, type Build, type Profession } from '../src/game.ts'
import { addRune, INFUSIONS, PLACES, setAllStats, setExotic, setInfusions, setRelic, setSigil } from '../src/gear.ts'
import { fromLink, toLink } from '../src/link.ts'
import { petOptions, setPet } from '../src/mechanics.ts'
import { restore, takenAway } from '../src/state.ts'
import { RACE_IDS, WEAPON_IDS } from '../src/words.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/es/${path}`, import.meta.url), 'utf8'))
const gear = await read('gear.json')
const ids: string[] = (await read('index.json')).professions.map((p: { id: string }) => p.id)
const professions = await Promise.all(ids.map(async (id) => toProfession(await read(`professions/${id}.json`))))

const get = (id: string) => professions[ids.indexOf(id)]
const open = (link: string) => {
  const { profession, stored } = fromLink(link)!
  return restore(get(profession), gear, stored)
}

test('a build comes back from its link the same, in every profession and elite specialization', () => {
  for (const p of professions) {
    for (const elite of [...p.specializations.values()].filter((s) => s.elite)) {
      let build = setRace(p, setSpec(p, emptyBuild(), 2, elite.id), 'Norn')
      build = toggleTrait(build, 2, 1, elite.major_traits[4])
      for (const water of [false, true]) {
        let view = viewOf(build, water)
        view = setWeapon(p, view, 1, 'main', weaponOptions(p, 'main', water).at(-1)!)
        if (!p.legends.length) for (const slot of [0, 1, 2, 3, 4]) view = setSkill(view, slot, skillOptions(p, view, slot).at(-1)?.id ?? null)
        else view = setLegend(view, 1, legendOptions(p, view, 1).at(-1)!.id)
        if (p.pets.size) view = setPet(view, 0, petOptions(p, view, 0)[0].id)
        build = fromView(build, setSigil(view, 1, 0, gear.sigils[3].id))
      }
      build = setRelic(addRune({ ...build, gear: { ...build.gear, stats: setAllStats(build, gear.stats[0].id).gear.stats } }, gear.runes[0].id), gear.relics[0].id)
      build = setInfusions(setExotic(build, ['Helm', 'Ring2', 'water2'], true), [{ id: 'Healing', count: 10 }, { id: 'Power', count: 3 }])
      const link = toLink(p, build)
      const back = fromLink(link)!
      assert.equal(back.profession, p.id)
      assert.deepEqual(restore(p, gear, back.stored), build, `${p.id} ${elite.name}`)
      assert.match(link, /^#[A-Za-z]+\.[3-9][0-9A-Za-z]{12,112}$/)
    }
  }
})

test('what no longer exists comes back empty', () => {
  const [p] = professions
  for (const damaged of [null, 7, 'x', {}, { specs: 3, gear: null, water: 'no' }]) assert.deepEqual(restore(p, gear, damaged), emptyBuild())
  const gone = {
    ...emptyBuild(), race: 'Tengu', specs: [{ id: -1, traits: [1, 2, 3] }, null, { id: 1, traits: 'no' }], skills: [1, 2, 3, 4, 5],
    weapons: [{ main: 'Banjo', off: 'Banjo' }, null], pets: [9999, null], morphs: [1, 2, 3], familiar: 'Void',
    gear: { stats: { Hat: 161, Helm: -5 }, exotic: ['Hat'], infusions: [{ id: 'CritDamage', count: 5 }, null, { id: 7 }], runes: [{ id: 1, count: 6 }], sigils: [[1, 2], [3, 4]], relic: 8 },
  }
  assert.deepEqual(restore(p, gear, gone), emptyBuild())
})

test('an empty build has a short link, and what isn\'t a link to a build gives nothing', () => {
  assert.equal(toLink(get('Thief'), emptyBuild()), '#Thief.300')
  assert.deepEqual(open('#Thief.300'), emptyBuild())
  assert.deepEqual(open('#Thief.2'), emptyBuild())
  assert.deepEqual(restore(professions[0], gear, fromLink('#Thief.1')!.stored), emptyBuild())
  for (const other of ['', '#', '#Thief', '#Thief.3', '#Thief.30', '#Thief.A00', '#Thief.12', '#../x.1', '#1.1']) assert.equal(fromLink(other), undefined)
  // Damaged ones give what can be read.
  for (const damaged of ['#Guardian.1.zz.~-~99999999.---.%', '#Guardian.1.9.9~1e99', '#Guardian.2-~', '#Guardian.2%']) {
    assert.deepEqual(restore(professions[0], gear, fromLink(damaged)!.stored), emptyBuild())
  }
})

test('links know every weapon and race', () => {
  for (const race of RACE_IDS) assert.equal((fromLink(toLink(get('Thief'), { ...emptyBuild(), race }))!.stored as Build).race, race)
  for (const main of WEAPON_IDS) {
    const build: Build = { ...emptyBuild(), weapons: [{ main, off: null }, { main: null, off: null }] }
    assert.equal((fromLink(toLink(get('Thief'), build))!.stored as Build).weapons[0].main, main)
  }
})

/** Links that are already out there. Never change them: the long one of each pair says what the short one holds. */
const PUBLISHED: [long: string, short: string][] = [
  [
    '#Mesmer.1.3.1-jh-1ig-jk-a-iy-js-ix-1n-1mm-1oi-1mp.1-h-f--gs6-7wc-7w8-7wa-mrz-~4-izr-j6s..4h~19.--1.j5w-6.1-c-5-4.25a1',
    '#Mesmer.2EzaeQPH41vhL57rjRWU4hzl4JvJpG1lU000c2PqL5g41OCtjdxZgDx4C5aLfb0',
  ],
  [
    '#Revenant.1.3.3-1c4-1cw-1br-9-1c0-1cc-1df-1x-1pw-1qr-1q0.4--g-1-~5-7-2---izr-j6s..4h~19.--1.j5w-6.1-c-5-4.25a1',
    '#Revenant.2F0C9fyDO50voYvqq0A8FuqTBJyswEAONasN3mlEeIx4qm',
  ],
  [
    '#Ranger.1.3.8-sd-rs-1b6-p-r6-qs-su-1j-1lk-1mv-1n4.4--6--gst-9na-9oe-9n8-9jf---1-1j-izr-j6s..4h~19.--1.j5w-6.1-c-5-4.25a1',
    '#Ranger.2F1hw7GOU50AmpT2GGIHagBrn24Gruws8004i2lP65EGDL53w009kJzvJL6n9FP72ONGK',
  ],
]

test('links open the same as when they were made', () => {
  for (const [long, short] of PUBLISHED) {
    const { profession } = fromLink(long)!
    const build = open(long)
    // The same code as before, with its length and check in place of the 2.
    const now = toLink(get(profession), build)
    assert.equal(now.replace(/\.[3-9]\w\w/, '.2'), short)
    assert.equal(now.length, short.length + 2)
    assert.deepEqual(open(short), build)
    assert.deepEqual(open(now), build)
    // Nothing of the long one was dropped.
    assert.ok(build.specs.every((s) => s?.traits.every(Boolean)))
    assert.ok(build.weapons[0].main && build.gear.relic && build.gear.infusions.length === 2)
    assert.equal(Object.keys(build.gear.stats).length, 19)
  }
})

test('a link that was cut or changed opens what can be read', () => {
  for (const [, short] of PUBLISHED) {
    for (let end = short.indexOf('.') + 2; end < short.length; end++) assert.ok(open(short.slice(0, end)))
    for (let at = short.indexOf('.') + 2; at < short.length; at++) assert.ok(open(`${short.slice(0, at)}z${short.slice(at + 1)}`))
    // A dot or a parenthesis that an app takes as part of the link.
    for (const extra of ['.', ')', '%20']) assert.deepEqual(open(short + extra), open(short))
  }
})

test('a change of mode, race or specialization says what it takes away', () => {
  const p = get('Thief')
  const racial = skillOptions(p, setRace(p, emptyBuild(), 'Human'), 1).find((s) => !skillOptions(p, emptyBuild(), 1).includes(s))!
  const human = setSkill(setRace(p, emptyBuild(), 'Human'), 1, racial.id)
  assert.deepEqual(takenAway(p, human, setRace(p, human, 'Asura')), [racial.name])
  assert.deepEqual(takenAway(p, human, { ...human, race: null, skills: [null, null, null, null, null] }), [racial.name])
  assert.deepEqual(takenAway(p, human, setSkill(human, 1, null)), [], 'what the visitor takes out needs no notice')
  const r = get('Revenant')
  const herald = setSpec(r, emptyBuild(), 2, 52)
  const legend = legendOptions(r, herald, 0).find((l) => !legendOptions(r, emptyBuild(), 0).includes(l))!
  assert.equal(takenAway(r, setLegend(herald, 0, legend.id), setSpec(r, setLegend(herald, 0, legend.id), 2, null)).length, 1)
})

test('a skill, legend or pet that is in another place changes places with the one here', () => {
  const p = get('Thief')
  const [a, b] = skillOptions(p, emptyBuild(), 1)
  const both = setSkill(setSkill(emptyBuild(), 1, a.id), 2, b.id)
  assert.deepEqual(setSkill(both, 1, b.id).skills, [null, b.id, a.id, null, null])
  assert.deepEqual(setSkill(both, 3, b.id).skills, [null, a.id, null, b.id, null])
  assert.deepEqual(setSkill(both, 1, null).skills, [null, null, b.id, null, null])
})

test('a link that is cut names no parts, and one with something that is gone does', () => {
  const lost = (link: string) => {
    const { profession, stored, lost } = fromLink(link)!
    return lost(get(profession), restore(get(profession), gear, stored))
  }
  assert.deepEqual(lost('#Guardian.204wnM96TKPncAi'), [])
  assert.deepEqual(lost('#Thief.1..-.----zzz'), ['skills'])
})

const whole = (link: string) => {
  const { profession, stored, isWhole } = fromLink(link)!
  return isWhole(get(profession), restore(get(profession), gear, stored))
}

test('a link knows when part of it is missing', () => {
  for (const link of [...PUBLISHED.flat(), '#Thief.1', '#Thief.2', '#Thief.1.3', `${PUBLISHED[0][1]}.`, `${PUBLISHED[0][1]})`]) assert.ok(whole(link), link)
  // A skill that doesn't exist, a weapon for the hand that a greatsword takes and an amulet of nobody.
  for (const link of ['#Thief.1..-.---zzz', '#Guardian.1...4-b', '#Thief.1..............', '#Thief.1............1.zz']) {
    assert.equal(whole(link), link === '#Thief.1..............', link)
  }
  // Without its last characters, a short one of before, without a check, is only taken for whole where the cut leaves another build that makes sense.
  for (const [, short] of PUBLISHED) {
    const cuts = Array.from({ length: short.length - short.indexOf('.') - 3 }, (_, i) => short.slice(0, -1 - i))
    const missed = cuts.filter(whole)
    assert.ok(missed.length <= cuts.length / 6, `${missed.length} of ${cuts.length}: ${missed.join(' ')}`)
  }
})

/** Builds of every size: nothing, little, whole ones, and one that fills nearly every place. */
const SEVERAL: [profession: string, build: Build][] = [
  ['Thief', emptyBuild()],
  ['Guardian', { ...emptyBuild(), race: 'Norn' }],
  ['Warrior', { ...emptyBuild(), mode: 'wvw', weapons: [{ main: 'Greatsword', off: null }, { main: 'Axe', off: 'Axe' }] }],
  ...PUBLISHED.map(([long]): [string, Build] => [fromLink(long)!.profession, open(long)]),
  ['Elementalist', fill(get('Elementalist'))],
]

/** The first thing that there is in each place, and a different one wherever it can be. */
function fill(p: Profession): Build {
  const [land, water] = [false, true].map((underwater) => {
    const view = viewOf(emptyBuild(), underwater)
    return [0, 1, 2, 3, 4].reduce((b, slot) => setSkill(b, slot, skillOptions(p, b, slot).find((s) => !b.skills.includes(s.id))!.id), view).skills
  })
  const upgrades = (list: { id: number }[], count: number) => list.slice(0, count).map(({ id }) => id)
  const [a, b, c, d, e, f, g, h] = upgrades(gear.sigils, 8)
  return restore(p, gear, {
    ...emptyBuild(), race: 'Sylvari', mode: 'wvw', skills: land,
    specs: [...p.specializations.values()].filter((s) => !s.elite).slice(0, 3).map((s) => ({ id: s.id, traits: [0, 4, 8].map((i) => s.major_traits[i]) })),
    weapons: [{ main: 'Dagger', off: 'Dagger' }, { main: 'Scepter', off: 'Focus' }],
    water: { ...emptyBuild().water, weapons: [{ main: 'Trident', off: null }, { main: null, off: null }], skills: water, sigils: [[e, f], [g, h]] },
    gear: {
      stats: Object.fromEntries(PLACES.map((place, i) => [place, gear.stats[i % 12].id])), exotic: ['Coat'],
      runes: upgrades(gear.runes, 6).map((id) => ({ id, count: 1 })), infusions: INFUSIONS.slice(0, 8).map((id) => ({ id, count: 2 })),
      sigils: [[a, b], [c, d]], relic: gear.relics[0].id, food: gear.food[0].id, utility: gear.utility[0].id, core: gear.cores[0].id,
    },
  })
}

/** A link that nobody can open says so by itself; any other has to know that it isn't whole. */
const isNoticed = (link: string) => !fromLink(link) || !get(fromLink(link)!.profession) || !whole(link)

test('every cut of a new link is noticed, at any length', () => {
  let longest = 0
  for (const [id, build] of SEVERAL) {
    const link = toLink(get(id), build)
    longest = Math.max(longest, link.length)
    assert.ok(whole(link), link)
    assert.deepEqual(open(link), build)
    // The last ones are "#Thief", "#T" and "#", which is the first screen.
    for (let end = link.length - 1; end > 0; end--) assert.ok(isNoticed(link.slice(0, end)), link.slice(0, end))
    // From the middle or the start of the code, too.
    const start = link.indexOf('.') + 4
    for (let at = start; at < link.length; at++) assert.ok(isNoticed(link.slice(0, at) + link.slice(at + 1)), `${link} without ${at}`)
  }
  // Long enough for a cut of 62 characters, which leaves the second character of the length as it was.
  assert.ok(longest > 150, `${longest}`)
})

test('every changed character of a new link is noticed', () => {
  const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
  for (const [id, build] of SEVERAL) {
    const link = toLink(get(id), build)
    for (let at = link.indexOf('.') + 1; at < link.length; at++) {
      for (const digit of digits) if (digit !== link[at]) assert.ok(isNoticed(link.slice(0, at) + digit + link.slice(at + 1)), `${link}: ${digit} at ${at}`)
    }
    // Some apps make everything small.
    if (link.toLowerCase().slice(id.length) !== link.slice(id.length)) assert.ok(isNoticed(link.slice(0, id.length + 2) + link.slice(id.length + 2).toLowerCase()))
  }
})

test('links without a check open the same as always, with no false warning', () => {
  for (const [id, build] of SEVERAL) {
    const before = toLink(get(id), build).replace(/\.[3-9]\w\w/, '.2')
    assert.ok(whole(before), before)
    assert.deepEqual(open(before), build)
  }
})

test('every ID of the data fits in a link', async () => {
  const pvp = JSON.parse(await readFile(new URL('../public/data/pvp.json', import.meta.url), 'utf8'))
  const fit = (bits: number, records: Iterable<{ id: number }>) => {
    for (const { id } of records) assert.ok(id > 0 && id < 2 ** bits, `${id} needs more than ${bits} bits`)
  }
  fit(18, [...gear.runes, ...gear.sigils, ...gear.relics, ...gear.food, ...gear.utility, ...gear.cores, ...pvp.runes, ...pvp.sigils])
  fit(12, gear.stats)
  fit(8, pvp.amulets)
  for (const p of professions) {
    fit(18, p.skills.values())
    fit(8, [...p.specializations.values(), ...p.pets.values()])
    fit(4, p.legends.map((l) => ({ id: Number(l.id.replace('Legend', '')) })))
  }
})
