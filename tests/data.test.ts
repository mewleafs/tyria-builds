// Checks the saved data and what happens when an update brings it incomplete.
import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { buildGear, buildOutput, isUseful } from '../scripts/data/build.ts'
import { describeChanges, findDifferences, findEnglish, findProblems, lists } from '../scripts/data/check.ts'
import { load, save } from '../scripts/data/store.ts'
import type { ApiItem, ApiSkill, Raw } from '../scripts/data/types.ts'

const saved = (await load(fileURLToPath(new URL('../public/data/es', import.meta.url))))!
const english = (await load(fileURLToPath(new URL('../public/data/en', import.meta.url))))!
const copy = () => structuredClone(saved)
const stat = (name: string) => saved.gear.stats.find((s) => s.name === name)!
const slot = (id: string) => saved.gear.slots.find((s) => s.id === id)!
const points = (statName: string, slotId: string, attribute: string) => {
  const a = stat(statName).attributes.find((x) => x.attribute === attribute)!
  const { kind, adjustment } = slot(slotId)
  const flat = kind === 'Trinket' || kind === 'Back' ? a.trinketValue : 0
  return Math.round(a.multiplier * adjustment.Ascended + flat)
}

test('the saved data passes its own checks', () => {
  assert.deepEqual(findProblems(saved, saved), [])
  assert.equal(lists(saved).specializations.length, 81)
  assert.equal(saved.professions.Revenant.legends!.length, 8)
  assert.deepEqual(findProblems(english, english), [])
})

test('both languages have the same records in the same order', () => {
  assert.deepEqual(findDifferences(saved, english), [])
  const next = copy()
  next.gear.runes.reverse()
  assert.deepEqual(findDifferences(next, english), ['runes: not the same ones in both languages'])
})

test('ascended gear gives the same points as in the game', () => {
  assert.equal(points('de berserker', 'Amulet', 'Power'), 157)
  assert.equal(points('de berserker', 'Amulet', 'Precision'), 108)
  assert.equal(points('de berserker', 'Coat', 'Power'), 141)
  assert.equal(points('de berserker', 'Greatsword', 'Power'), 251)
  assert.equal(points('de berserker', 'Back', 'Power'), 63)
})

test('each stat combination appears once', () => {
  const names = saved.gear.stats.map((s) => s.name)
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [])
})

test('finds missing skills, traits and professions', () => {
  const next = copy()
  const weaponSkill = next.professions.Thief.profession.weapons.Dagger.skills[0].id
  next.professions.Thief.skills = next.professions.Thief.skills.filter((s) => s.id !== weaponSkill)
  const trait = next.professions.Mesmer.traits.shift()!
  delete next.professions.Revenant
  const problems = findProblems(next).join('\n')
  assert.match(problems, new RegExp(`Thief: skill ${weaponSkill} missing`))
  assert.match(problems, new RegExp(`Mesmer: trait ${trait.id} missing`))
  assert.match(problems, /Revenant: profession missing/)
})

test('refuses an update that loses a large part of a list', () => {
  const next = copy()
  next.gear.relics = next.gear.relics.slice(0, 60)
  assert.match(findProblems(next, saved).join(), /relics: \d+ of \d+ disappeared/)
  next.gear.relics = saved.gear.relics.slice(1)
  assert.deepEqual(findProblems(next, saved), [])
})

test('describes what changed', () => {
  const next = copy()
  next.gear.runes[0].bonuses = ['+1']
  const removed = next.gear.sigils.pop()!
  assert.deepEqual(describeChanges(next, saved), [
    `runes: 1 changed (${next.gear.runes[0].name})`,
    `sigils: 1 removed (${removed.name})`,
  ])
  assert.deepEqual(describeChanges(saved, saved), [])
})

test('saving and loading gives the same data and leaves no temporary files', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'tyria-'))
  try {
    assert.equal(await load(dir), undefined)
    await save(dir, saved, '2026-01-01')
    assert.deepEqual(await load(dir), saved)
    assert.deepEqual((await readdir(dir, { recursive: true })).filter((f) => f.endsWith('.tmp')), [])
  } finally {
    await rm(dir, { recursive: true })
  }
})

const skill = (id: number, more: Partial<ApiSkill> = {}): ApiSkill => ({ id, name: `S${id}`, ...more })
const raw = (skills: ApiSkill[]): Raw => ({
  professions: [{
    id: 'Thief', name: 'Ladrón', code: 5, icon: '', icon_big: '', specializations: [],
    weapons: { Dagger: { skills: [{ id: 1, slot: 'Weapon_1' }] } }, skills: [], skills_by_palette: [],
  }],
  specializations: [], traits: [], legends: [], pets: [], races: [], stats: [], items: [], skills,
})

test('keeps the skills that others lead to, and drops the rest', () => {
  const output = buildOutput(raw([skill(1, { flip_skill: 2 }), skill(2, { bundle_skills: [3], flip_skill: 1 }), skill(3), skill(9)]), 'es')
  assert.deepEqual(output.professions.Thief.skills.map((s) => s.id), [1, 2, 3])
})

test('uses the official labels of each language, and reports text that is still in English', () => {
  const facts = [
    { type: 'Recharge', text: 'Recharge' },
    { type: 'Buff', text: 'Apply Buff/Condition', status: 'Furia' },
    { type: 'Number', text: 'Brand New Label' },
  ]
  const output = buildOutput(raw([skill(1, { facts, description: 'Atacas.' })]), 'es')
  assert.deepEqual(output.professions.Thief.skills[0].facts!.map((f) => f.text), [
    'Tiempo de recarga', undefined, 'Brand New Label',
  ])
  const inEnglish = buildOutput(raw([skill(1, { facts: [...facts, { type: 'StunBreak', text: 'StunBreak' }] })]), 'en')
  assert.deepEqual(inEnglish.professions.Thief.skills[0].facts!.map((f) => f.text), [
    'Recharge', undefined, 'Brand New Label', 'Breaks Stun',
  ])
  const english = { skills: [skill(1, { facts, description: 'You attack.' })], traits: [], items: [] }
  assert.deepEqual(findEnglish(output, english), [['Brand New Label', 1]])
})

test('keeps superior runes and exotic relics once, without PvP or lesser ones', () => {
  const item = (id: number, more: Partial<ApiItem>): ApiItem =>
    ({ id, name: `I${id}`, type: 'UpgradeComponent', rarity: 'Exotic', level: 60, details: { type: 'Rune' }, ...more })
  const items = [
    item(1, {}), item(2, { level: 0 }), item(3, { rarity: 'Rare' }),
    item(5, { type: 'Relic', name: 'R', description: 'd', details: undefined }),
    item(4, { type: 'Relic', name: 'R', description: 'd', details: undefined }),
    item(6, { type: 'Relic', rarity: 'Legendary', details: undefined }),
  ].filter(isUseful)
  const gear = buildGear(items, [])
  assert.deepEqual(gear.runes.map((r) => r.id), [1])
  assert.deepEqual(gear.relics.map((r) => r.id), [4])
})
