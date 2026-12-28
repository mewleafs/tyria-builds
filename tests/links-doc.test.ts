// docs/links.md must say what src/link.ts does.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { toProfession, VERSIONS, type Build } from '../src/game.ts'
import { INFUSIONS, PLACES } from '../src/gear.ts'
import { fromLink, toLink } from '../src/link.ts'
import { restore } from '../src/state.ts'

const read = (path: string) => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const doc = (await read('docs/links.md')).replace(/\r/g, '')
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

test('the example makes the link at the top, and everything in it exists', async () => {
  const [, example] = /```\n(https:\S+)\n```/.exec(doc)!
  const [, code] = /```js\n([\s\S]+?)```/.exec(doc)!
  assert.equal(new Function(`${code}; return link`)(), example)
  const { profession, stored: build } = fromLink(new URL(example).hash)!
  const gear = await data('gear')
  const p = toProfession(await data(`professions/${profession}`))
  assert.equal(toLink(profession, restore(p, gear, build)), toLink(profession, build as Build))
})
