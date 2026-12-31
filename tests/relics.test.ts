// The numbers of the relics in each mode.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { setLang } from '../src/i18n.ts'
import type { ModesFile } from '../src/modes.ts'
import { relicRows } from '../src/relics.ts'

const { relics }: ModesFile = JSON.parse(await readFile(new URL('../public/data/modes.json', import.meta.url), 'utf8'))
const rows = (id: number) => relicRows(id, relics[id]).map(({ name, by }) => [name, by.pve, by.pvp, by.wvw].join(' | ').replaceAll('\u00a0', ' '))

test('each number is in its mode, with the words of the game', () => {
  setLang('es')
  assert.deepEqual(rows(100153), ['Quemadura | ×2 (8 s) | 4 s | 4 s', 'Tormento | ×3 (8 s) | ×2 (6 s) | ×2 (6 s)'])
  assert.deepEqual(rows(102595), ['Daño | ×1,32 | ×0,36 | ×0,36'])
  assert.deepEqual(rows(101767).slice(1), ['Poder | ×8 (10 s) | ×6 (8 s) | ×6 (10 s)', 'Poder por golpe | 10 s | 8 s | 10 s'])
  // The wiki doesn't say PvP's.
  assert.deepEqual(rows(100238), ['Tiempo de recarga | 60 s |  | 120 s'])
  setLang('en')
  assert.deepEqual(rows(104424), ['Condition damage per stack | 30 | 50 | 50'])
  assert.deepEqual(rows(101191).map((r) => r.split(' | ')[0]), ['Damage to Healing', 'Damage Increase', 'Damage Reduced', 'Interval'])
})

test('every relic has words in both languages, and something that does change', () => {
  for (const lang of ['es', 'en'] as const) {
    setLang(lang)
    for (const [id, facts] of Object.entries(relics)) {
      const all = relicRows(Number(id), facts)
      assert.ok(all.length > 0, id)
      assert.equal(new Set(all.map((r) => r.name)).size, all.length, id)
      // A label without words shows as the wiki has it, in lower case.
      for (const { name, by } of all) {
        assert.match(name, /^\p{Lu}/u, `${id} ${name}`)
        assert.ok(new Set([by.pve, by.pvp, by.wvw]).size > 1, `${id} ${name}`)
      }
    }
  }
})
