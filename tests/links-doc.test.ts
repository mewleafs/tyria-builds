// docs/links.md must say what src/link.ts does.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { emptyBuild, toProfession, VERSIONS, type Build } from '../src/game.ts'
import { INFUSIONS, PLACES } from '../src/gear.ts'
import { fromLink, toLink } from '../src/link.ts'
import { restore } from '../src/state.ts'

const read = (path: string) => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const doc = (await read('docs/links.md')).replace(/\r/g, '')
const scripts = [...doc.matchAll(/```js\n([\s\S]+?)```/g)].map(([, code]) => code)
const section = (title: string) => doc.split(`### ${title}\n`)[1].split('\n#')[0]
const stored = (link: string) => fromLink(link)!.stored as Build
const data = async (name: string) => JSON.parse(await read(`public/data/es/${name}.json`))

test('the lists are the ones in the code', () => {
  const coded = (title: string) => [...section(title).matchAll(/`(\w)` (\w+)/g)]
  assert.equal(coded('Races').length, 5)
  for (const [, code, race] of coded('Races')) assert.equal(stored(`#Thief.1.${code}`).race, race)
  assert.equal(coded('Weapons').length, 19)
  for (const [, code, weapon] of coded('Weapons')) assert.equal(stored(`#Thief.1...${code}`).weapons[0].main, weapon)
  assert.equal(coded('Infusions').length, INFUSIONS.length)
  for (const [, code, id] of coded('Infusions')) assert.deepEqual(stored(`#Thief.1.${'.'.repeat(7)}${code}-2`).gear.infusions, [{ id, count: 2 }])
  const places = [...section('Gear places').matchAll(/^\d+\. (\w+)$/gm)].map(([, place]) => place)
  assert.deepEqual([...places].sort(), [...PLACES].sort())
  places.forEach((place, i) => assert.deepEqual(stored(`#Thief.1.....${'-'.repeat(i)}4h`).gear.stats, { [place]: 161 }))
  places.forEach((place, i) => assert.deepEqual(stored(`#Thief.1......${'-'.repeat(i)}1`).gear.exotic, [place]))
})

test('the mode and the PvP gear are where it says', () => {
  const build = stored('#Thief.1............1.a-b-c-d-e-f-g')
  assert.equal(build.mode, 'pvp')
  assert.deepEqual(build.pvp, { amulet: 10, rune: 11, relic: 12, sigils: [[13, 14], [15, 16]] })
  assert.equal(stored('#Thief.1............2').mode, 'wvw')
})

test('the versions are where it says, with the IDs of the code', () => {
  const row = doc.split('| Versions |')[1].split('\n')[0]
  const ids = [...row.matchAll(/\d{5}/g)].map(([id]) => Number(id))
  assert.deepEqual([...ids].sort(), Object.values(VERSIONS).sort())
  assert.deepEqual((stored(`#Ranger.1${'.'.repeat(14)}${ids.map((id) => id.toString(36)).join('-')}`)).versions, ids)
})

test('the food, the enhancement and the jade bot core are where it says', () => {
  const { food, utility, core } = stored(`#Thief.1${'.'.repeat(15)}a-b-c`).gear
  assert.deepEqual([food, utility, core], [10, 11, 12])
})

test('the example makes the link at the top, and everything in it exists', async () => {
  const [, example] = /```\n(https:\S+)\n```/.exec(doc)!
  const [code] = scripts
  assert.equal(new Function(`${code}; return link`)(), example)
  const { profession, stored: build } = fromLink(new URL(example).hash)!
  const gear = await data('gear')
  const p = toProfession(await data(`professions/${profession}`))
  const { specs, weapons, skills, gear: { stats, runes, infusions, sigils, relic } } = restore(p, gear, build)
  const wanted = build as Build
  assert.deepEqual({ specs, weapons, skills, stats, runes, infusions, sigils, relic }, {
    specs: wanted.specs, weapons: wanted.weapons, skills: wanted.skills, stats: wanted.gear.stats, runes: wanted.gear.runes,
    infusions: wanted.gear.infusions, sigils: wanted.gear.sigils, relic: wanted.gear.relic,
  })
})

test('the reader of short links reads what the site writes', async () => {
  const headOf = new Function(`${scripts[1]}; return headOf`)()
  const readShort = new Function(`${scripts[2]}; return readShort`)()
  const p = toProfession(await data('professions/Ranger'))
  const all: Build = {
    ...emptyBuild(), race: 'Norn', mode: 'wvw',
    specs: [{ id: 8, traits: [null, null, null] }, null, { id: 55, traits: [null, null, null] }],
    weapons: [{ main: 'Hammer', off: null }, { main: 'Axe', off: 'Warhorn' }],
    skills: [11, 12, 13, 14, 15], legends: ['Legend1', null], pets: [59, 66], familiar: 'Air', morphs: [21, null, 23], versions: [63131, 63335],
    water: {
      weapons: [{ main: 'Spear', off: null }, { main: 'Speargun', off: null }], skills: [11, null, 16, 14, 17],
      legends: [null, 'Legend8'], pets: [27, null], sigils: [[31, 32], [null, 33]],
    },
    gear: {
      stats: { Helm: 161, Ring2: 1826, water2: 161 }, exotic: ['Coat', 'water2'], runes: [{ id: 41, count: 4 }, { id: 42, count: 2 }],
      infusions: [{ id: 'Healing', count: 18 }], sigils: [[31, 31], [34, null]], relic: 110152, food: 91805, utility: 9443, core: 96613,
    },
    pvp: { amulet: 52, rune: 51, relic: 53, sigils: [[54, 55], [54, null]] },
  }
  const majors = p.specializations.get(8)!.major_traits
  all.specs[0]!.traits = [majors[2], null, majors[6]]
  const link = toLink(p, all)
  const [, head, code] = /\.(...)(.*)/.exec(link)!
  assert.equal(headOf(code), head)
  assert.equal(toLink(p, emptyBuild()), `#Ranger.${headOf('')}`)
  assert.ok(doc.includes('`#Thief.300`') && headOf('') === '300')
  // The one that the site wrote before says the same.
  assert.deepEqual(readShort(`#Ranger.2${code}`), readShort(link))
  assert.deepEqual(readShort(`https://tyriabuilds.com/${link}`), {
    profession: 'Ranger', race: 4, mode: 2,
    specializations: [{ id: 8, traits: [3, 0, 1] }, { id: 0, traits: [0, 0, 0] }, { id: 55, traits: [0, 0, 0] }],
    weapons: [5, 0, 1, 19], waterWeapons: [13, 14], skills: [11, 12, 13, 14, 15, 11, 0, 16, 14, 17],
    legends: [1, 0, 0, 8], pets: [59, 66, 27, 0], sigils: [31, 31, 34, 0, 31, 32, 0, 33],
    stats: [161, ...Array(10).fill(0), 1826, ...Array(6).fill(0), 161], relic: 110152,
    runes: [{ id: 41, count: 4 }, { id: 42, count: 2 }], infusions: [{ id: 8, count: 18 }],
    exotic: [0, 0, 1, ...Array(15).fill(0), 1], morphs: [21, 0, 23], familiar: 3, versions: [63131, 63335],
    pvp: { amulet: 52, rune: 51, relic: 53, sigils: [54, 55, 54, 0] }, food: 91805, utility: 9443, core: 96613,
  })
  assert.equal(readShort('#Thief.2').pvp, null)
  assert.equal(readShort('#Thief.2').food, 0)
})
