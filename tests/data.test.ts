// Checks the saved data and what happens when an update brings it incomplete.
import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { buildGear, buildOutput, isUseful } from '../scripts/data/build.ts'
import { describeChanges, findDifferences, findEnglish, findProblems, lists } from '../scripts/data/check.ts'
import { buildNourishment, readDishes } from '../scripts/data/nourishment.ts'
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

test('no number goes without a label', () => {
  for (const { skills, traits } of [saved, english].map(lists)) {
    for (const { name, facts = [] } of [...skills, ...traits]) assert.ok(facts.every((f) => f.type !== 'Number' || f.text), name)
  }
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

test('a combination takes the best jewel with its attributes, and the celestial one the jewel that lacks two', () => {
  const item = (id: number, type: string, points: Record<string, number>, more: object = {}) => ({
    id, name: `I${id}`, type, rarity: 'Exotic', level: 80,
    details: { type: 'Default', infix_upgrade: { id, attributes: Object.entries(points).map(([attribute, modifier]) => ({ attribute, modifier })) }, ...more },
  }) as ApiItem
  const gem = (id: number, points: Record<string, number>) => item(id, 'UpgradeComponent', points)
  const statOf = (id: number, multipliers: Record<string, number>) =>
    ({ id, name: `S${id}`, attributes: Object.entries(multipliers).map(([attribute, multiplier]) => ({ attribute, multiplier, value: 0 })) })
  const coat = { ...item(1, 'Armor', {}, { type: 'Coat', stat_choices: [161, 162, 559], attribute_adjustment: 100 }), rarity: 'Ascended' }
  const jewels = [gem(2, { Power: 14, Precision: 9 }), gem(3, { Precision: 15, Power: 25 }), gem(4, { Power: 15, Precision: 25 }), gem(5, { Power: 12, Precision: 12 })]
  const { stats } = buildGear([coat, ...jewels], [
    statOf(161, { Power: 0.35, Precision: 0.25 }), statOf(162, { Power: 0.35, Vitality: 0.25 }), statOf(559, { Power: 0.1, Precision: 0.1, Vitality: 0.1 }),
  ])
  assert.deepEqual(stats.map((s) => s.attributes.map((a) => a.jewel)), [[25, 15], [undefined, undefined], [12, 12, undefined]])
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

test('keeps each food once, without lower levels, trays or what changes nothing in a build', () => {
  const food = (id: number, name: string, description?: string, more: Partial<ApiItem> = {}): ApiItem =>
    ({ id, name, type: 'Consumable', rarity: 'Fine', level: 80, details: { type: 'Food', description }, ...more })
  const page = (id: number, effect: string) => ({ title: `${id}`, text: `{{item infobox\n| variables = {{nourishment|1 h|${effect}|id=5}}\n| id = ${id}, 999 <!--Guild-->\n}}` })
  const items = [
    food(1, 'Steak', '+100 Power\n+70 Precision\n+10% Experience from Kills'), food(2, 'Steak', '+100 Power<br>+70 Precision'),
    food(3, 'Small steak', '+20 Power', { level: 20 }), food(4, 'Bar', '30% Magic Find'), food(5, 'Pile of sand'),
    food(6, 'Feast of Steak', undefined, { rarity: 'Masterwork', description: 'Meal Feast: Double-click to set out a Feast' }),
    food(7, 'Mists-Infused Steak', undefined, { rarity: 'Ascended' }), food(8, 'Remedy', '+10% Damage vs. Undead'),
  ]
  const pages = [page(6, '+70 [[Precision]]<br>+100 [[Power]]'), page(7, 'Stats only apply in WvW:<br>+100 [[Healing Power|Healing]]<br>+10% [[Karma]]')]
  const dishes = readDishes({ es: pages, en: pages }, items)
  assert.deepEqual(buildNourishment(items, 'Food', dishes.en).map(({ icon, ...rest }) => rest), [
    { id: 1, name: 'Steak', bonuses: ['+100 Power', '+70 Precision'] },
    { id: 7, name: 'Mists-Infused Steak', bonuses: ['+100 Healing'], group: 'ascended', onlyWvw: true },
    { id: 8, name: 'Remedy', bonuses: ['+10% Damage vs. Undead'], group: 'against' },
  ])
})

test('a jade bot core gives what its text says, the best one first, the same in both languages', () => {
  const core = (id: number, description: string): ApiItem => ({ id, name: `C${id}`, type: 'PowerCore', rarity: 'Fine', level: 80, description })
  const items = [core(1, 'Increases vitality by 100. Required to equip 2 things.'), core(2, 'Aumenta la vitalidad en 235. Imprescindible.'), core(3, 'New text.')].filter(isUseful)
  assert.deepEqual(buildGear(items, []).cores.map(({ id, description, attributes }) => [id, description, attributes?.[0].modifier]), [
    [2, 'Aumenta la vitalidad en 235.', 235], [1, 'Increases vitality by 100.', 100], [3, undefined, undefined],
  ])
  const points = (list: typeof saved.gear.cores) => list.map(({ id, attributes }) => [id, attributes])
  assert.equal(saved.gear.cores.length, 10)
  assert.deepEqual(points(saved.gear.cores), points(english.gear.cores))
})

test('food and enhancements say the same in both languages, and every ascended dish has its bonuses', () => {
  for (const kind of ['food', 'utility'] as const) {
    const shape = (list: typeof saved.gear.food) => list.map(({ id, group, onlyWvw, bonuses }) => [id, group, onlyWvw, bonuses!.length, bonuses!.map((b) => b.match(/\d+/g)?.length ?? 0).sort()])
    assert.deepEqual(shape(saved.gear[kind]), shape(english.gear[kind]))
  }
  assert.ok(saved.gear.food.filter((f) => f.group === 'ascended').length >= 67)
})
