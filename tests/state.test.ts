// Coming back to a build from its link, whole or damaged.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { emptyBuild, fromView, legendOptions, setLegend, setRace, setSkill, setSpec, setWeapon, skillOptions, toggleTrait, toProfession, viewOf, weaponOptions, type Build } from '../src/game.ts'
import { addRune, setAllStats, setExotic, setInfusions, setRelic, setSigil } from '../src/gear.ts'
import { fromLink, toLink } from '../src/link.ts'
import { petOptions, setPet } from '../src/mechanics.ts'
import { restore } from '../src/state.ts'
import { RACE_IDS, WEAPON_IDS } from '../src/words.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/es/${path}`, import.meta.url), 'utf8'))
const gear = await read('gear.json')
const ids: string[] = (await read('index.json')).professions.map((p: { id: string }) => p.id)
const professions = await Promise.all(ids.map(async (id) => toProfession(await read(`professions/${id}.json`))))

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
      const link = toLink(p.id, build)
      const back = fromLink(link)!
      assert.equal(back.profession, p.id)
      assert.deepEqual(restore(p, gear, back.stored), build, `${p.id} ${elite.name}`)
      assert.match(link, /^#[\w.~-]{20,320}$/)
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
  assert.equal(toLink('Thief', emptyBuild()), '#Thief.1')
  assert.deepEqual(restore(professions[0], gear, fromLink('#Thief.1')!.stored), emptyBuild())
  for (const other of ['', '#', '#Thief', '#Thief.2.3', '#../x.1', '#1.1']) assert.equal(fromLink(other), undefined)
  // Damaged ones give what can be read.
  for (const damaged of ['#Guardian.1.zz.~-~99999999.---.%', '#Guardian.1.9.9~1e99']) {
    assert.deepEqual(restore(professions[0], gear, fromLink(damaged)!.stored), emptyBuild())
  }
})

test('links know every weapon and race', () => {
  for (const race of RACE_IDS) assert.equal((fromLink(toLink('Thief', { ...emptyBuild(), race }))!.stored as Build).race, race)
  for (const main of WEAPON_IDS) {
    const build: Build = { ...emptyBuild(), weapons: [{ main, off: null }, { main: null, off: null }] }
    assert.equal((fromLink(toLink('Thief', build))!.stored as Build).weapons[0].main, main)
  }
})

test('links open the same as when they were made', () => {
  for (const link of [
    '#Mesmer.1.3.1-jh-1ig-jk-a-iy-js-ix-1n-1mm-1oi-1mp.1-h-f--gs6-7wc-7w8-7wa-mrz-~4-izr-j6s..4h~19.--1.j5w-6.1-c-5-4.25a1',
    '#Revenant.1.3.3-1c4-1cw-1br-9-1c0-1cc-1df-1x-1pw-1qr-1q0.4--g-1-~5-7-2---izr-j6s..4h~19.--1.j5w-6.1-c-5-4.25a1',
    '#Ranger.1.3.8-sd-rs-1b6-p-r6-qs-su-1j-1lk-1mv-1n4.4--6--gst-9na-9oe-9n8-9jf---1-1j-izr-j6s..4h~19.--1.j5w-6.1-c-5-4.25a1',
  ]) {
    const { profession, stored } = fromLink(link)!
    assert.equal(toLink(profession, restore(professions[ids.indexOf(profession)], gear, stored)), link)
  }
})
