// What traits and power do to a tooltip, and which boons a build gives.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { emptyBuild, setSkill, setSpec, setWeapon, toProfession, viewOf, weaponOptions, weaponSkills } from '../src/game.ts'
import { boonSources } from '../src/boons.ts'
import { damage, liveFacts, NO_WEAPON } from '../src/live.ts'
import { inUse, mechanics } from '../src/mechanics.ts'
import { boon as boonName, BOON_IDS, describeFact } from '../src/words.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/es/${path}`, import.meta.url), 'utf8'))
const ids: string[] = (await read('index.json')).professions.map((p: { id: string }) => p.id)
const professions = await Promise.all(ids.map(async (id) => toProfession(await read(`professions/${id}.json`))))
const get = (id: string) => professions.find((p) => p.id === id)!

test('a trait replaces or adds facts, and says which', () => {
  const skill = {
    facts: [{ type: 'Recharge', value: 20 }, { type: 'Range', value: 900 }],
    traited_facts: [
      { type: 'Recharge', value: 16, requires_trait: 1, overrides: 0 },
      { type: 'Range', value: 900, requires_trait: 1, overrides: 1 },
      { type: 'Buff', status: 'Furia', duration: 3, requires_trait: 2 },
    ],
  }
  assert.deepEqual(liveFacts(skill, new Set()), skill.facts)
  assert.deepEqual(liveFacts(skill, new Set([1])), [{ type: 'Recharge', value: 16, changed: true, by: 1, was: skill.facts[0] }, skill.facts[1]])
  assert.equal(liveFacts(skill, new Set([2]))[2].status, 'Furia')
})

test('every fact that a trait changes reads as finished text', () => {
  for (const p of professions) {
    const all = new Set(p.traits.keys())
    for (const record of [...p.skills.values(), ...p.traits.values()]) {
      for (const fact of liveFacts(record, all)) {
        const text = describeFact(fact)
        assert.ok(text === null || !/undefined|NaN|null|: $/.test(text), `${record.name}: ${text}`)
      }
    }
  }
})

test('damage as in the game: 266 for a multiplier of 1 with 1000 power', () => {
  const fact = { type: 'Damage', text: 'Daño', dmg_multiplier: 1, hit_count: 1 }
  assert.equal(damage(fact, 1000, NO_WEAPON), 266)
  assert.equal(describeFact({ ...fact, hit_count: 3 }, 798), 'Daño: 798 (3 golpes)')
  assert.equal(describeFact({ ...fact, dmg_multiplier: 1.2, hit_count: 3 }), 'Daño: ×1,2 (3 golpes)', 'without a strength, only what it multiplies')
})

test('knows which boons a build gives, and who gives them', () => {
  const p = get('Warrior')
  const build = setSkill(emptyBuild(), 1, 14404)
  const sources = boonSources(p, build, [], mechanics(p, build, 'Fire'))
  assert.deepEqual(sources.get('Might')?.map((s) => s.name), ['Sello de poder'])
  assert.equal(boonSources(p, emptyBuild(), [], { keys: [], sets: [] }).size, 0)
  const seen = new Set(professions.flatMap((q) => [...q.skills.values()].flatMap((s) => (s.facts ?? []).map((f) => f.status))))
  for (const id of BOON_IDS) assert.ok(seen.has(boonName(id)), id)
})

test('only the weapon in hand gives the burst skill, on land and underwater', () => {
  const p = get('Warrior')
  const build = setWeapon(p, setWeapon(p, emptyBuild(), 0, 'main', 'Greatsword'), 1, 'main', 'Axe')
  const f1 = (set: number) => mechanics(p, inUse(build, { set, legend: 0, pet: 0 }), 'Fire').keys.map((k) => k.skill?.name)
  assert.deepEqual([f1(0), f1(1)], [['Rebanamiento en parábola'], ['Eviscerar']])
  const view = setWeapon(p, viewOf(build, true), 0, 'main', 'Spear')
  assert.equal(mechanics(p, inUse(view, { set: 0, legend: 0, pet: 0 }), 'Fire').keys[0].skill!.name, 'Golpe rotatorio')
})

test('nothing that only works on land shows underwater', () => {
  for (const p of professions) {
    for (const spec of [null, ...[...p.specializations.values()].filter((s) => s.elite).map((s) => s.id)]) {
      let build = setSpec(p, emptyBuild(), 2, spec)
      const [main] = weaponOptions(p, 'main', true)
      build = setWeapon(p, viewOf(build, true), 0, 'main', main)
      const { keys, sets } = mechanics(p, build, 'Fire')
      const shown = [...keys.map((k) => k.skill), ...sets.flatMap((s) => s.rows.flatMap((r) => r.skills)),
        ...weaponSkills(p, build.weapons[0], 'Fire', 'Fire', true)]
      for (const skill of shown) assert.ok(!skill || !(skill.flags as string[] | undefined)?.includes('NoUnderwater'), `${p.id} ${spec} ${skill?.name}`)
    }
  }
})
