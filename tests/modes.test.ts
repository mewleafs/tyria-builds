// What changes in PvP and WvW: reading the wiki, matching it with the API, and the saved files.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import type { ApiItem, ApiSkill, Fact, GearFile, ProfessionFile } from '../scripts/data/types.ts'
import { describeModeChanges, findModeProblems } from '../scripts/data/check-modes.ts'
import { buildModes } from '../scripts/data/modes.ts'
import { buildPvp, parseGives } from '../scripts/data/pvp.ts'
import { templates, Wiki } from '../scripts/data/wiki.ts'
import type { NeedsFile } from '../src/expansions.ts'
import { CONDITIONAL, TRAITS } from '../src/gear.ts'
import { toProfession } from '../src/game.ts'
import { inMode, liveFacts } from '../src/live.ts'
import { CONDITIONAL_IN, factsIn, isPartial, SORTED, statIn, TRAITS_IN, type Mode, type ModesFile, type PvpFile } from '../src/modes.ts'
import { boonId } from '../src/words.ts'

const page = (id: number, split: string, rest: string) => ({
  title: 'A skill', text: `{{Skill infobox\n| split = ${split}\n| id = ${id}\n${rest}\n}}\nIgnored {{skill fact|damage|9}}`,
})
/** The file for one skill, with the same texts in both languages. */
function modesOf(skill: object, wiki: { title: string; text: string }) {
  const skills = [{ id: 1, name: 'One', ...skill } as ApiSkill]
  const records = { skills, traits: [] }
  return buildModes({ skills: [wiki], traits: [], relics: [] }, { es: records, en: records }, new Set())
}

test('templates are read with others and links inside', () => {
  const [box] = templates('{{Skill infobox|split=pve, wvw pvp|facts={{skill fact|might|5|game mode=pve}} [[A|b]]<!-- |x=1 -->|id=3}}')
  assert.deepEqual(box.params, { split: 'pve, wvw pvp', facts: '{{skill fact|might|5|game mode=pve}} [[A|b]]', id: '3' })
  assert.deepEqual(templates(box.params.facts)[0].params, { 1: 'might', 2: '5', 'game mode': 'pve' })
})

test('the wiki client follows pages of results and tries again', async () => {
  let calls = 0
  const answers: (object | null)[] = [
    null,
    { continue: { gcmcontinue: 'x' }, query: { pages: [{ title: 'A', revisions: [{ slots: { main: { content: 'a' } } }] }] } },
    { query: { pages: [{ title: 'B', revisions: [{ slots: { main: { content: 'b' } } }] }] } },
  ]
  const wiki = new Wiki({
    fetch: async () => {
      const answer = answers[calls++]
      return answer ? Response.json(answer) : new Response('<html>busy</html>')
    },
    backoff: 0,
  } as ConstructorParameters<typeof Wiki>[0])
  assert.deepEqual((await wiki.category('Any')).map((p) => p.title), ['A', 'B'])
  assert.equal(wiki.retries, 1)
})

test('damage, durations and recharge change with the mode', () => {
  const facts: Fact[] = [
    { type: 'Damage', text: 'Damage', dmg_multiplier: 0.5, hit_count: 2 },
    { type: 'Buff', status: 'Might', duration: 10, apply_count: 3 },
    { type: 'Recharge', text: 'Recharge', value: 20 },
    { type: 'Range', text: 'Range', value: 900 },
  ]
  const { file, report } = modesOf({ facts }, page(1, 'pve, wvw, pvp', `| recharge = 20 | recharge pve = 20 | recharge pvp = 30 | recharge wvw = 25
    | facts = {{skill fact|damage|coefficient=1|strikes=2|game mode=pve}}{{skill fact|damage|coefficient=0.6|strikes=2|game mode=wvw pvp}}
    {{skill fact|might|10|stacks=3|game mode=pve wvw}}{{skill fact|might|6|stacks=2|game mode=pvp}}{{skill fact|range|900}}`))
  assert.deepEqual([report.split, report.partial], [1, 0])
  const skill = { id: 1, facts }
  const pvp = factsIn('pvp', 'skills', skill, file).facts
  assert.deepEqual([pvp[0].dmg_multiplier, pvp[1].duration, pvp[1].apply_count, pvp[2].value, pvp[3].value], [0.3, 6, 2, 30, 900])
  const wvw = factsIn('wvw', 'skills', skill, file).facts
  assert.deepEqual([wvw[0].dmg_multiplier, wvw[1].duration, wvw[2].value], [0.3, 10, 25])
  assert.deepEqual(factsIn('pve', 'skills', skill, file).facts, facts)
})

test('numbers of the other modes that the API mixes in go to their own mode', () => {
  const facts: Fact[] = [
    { type: 'Percent', text: 'Damage Increase', percent: 10 }, { type: 'Percent', text: 'Damage Increase', percent: 5 },
  ]
  const { file } = modesOf({ facts }, page(1, 'pve, wvw pvp',
    '| facts = {{skill fact|damage increase|10|game mode=pve}}{{skill fact|damage increase|5|game mode=wvw pvp}}'))
  const shown = (mode: Mode) => factsIn(mode, 'skills', { id: 1, facts }, file).facts.map((f) => f.percent)
  assert.deepEqual([shown('pve'), shown('pvp'), shown('wvw')], [[10], [5], [5]])
})

test("what doesn't match isn't changed, and it's said", () => {
  const facts: Fact[] = [{ type: 'Damage', text: 'Damage', dmg_multiplier: 3 }]
  const { file, report } = modesOf({ facts }, page(1, 'pve, wvw pvp',
    '| facts = {{skill fact|damage|coefficient=1|game mode=pve}}{{skill fact|damage|coefficient=0.6|game mode=wvw pvp}}'))
  assert.deepEqual(file.skills, {})
  assert.deepEqual(report.unmatched, ['One (1): damage'])
  assert.ok(isPartial('pvp', 'skills', 1, file))
  assert.ok(!isPartial('pve', 'skills', 1, file))
})

test("a trait's changes follow the facts that move, and go with the ones that disappear", () => {
  const record = {
    id: 1,
    facts: [{ type: 'Percent', percent: 1 }, { type: 'Percent', percent: 2 }, { type: 'Recharge', value: 20 }],
    traited_facts: [
      { type: 'Percent', percent: 9, requires_trait: 7, overrides: 0 },
      { type: 'Recharge', value: 16, requires_trait: 7, overrides: 2 },
      { type: 'Range', value: 600, requires_trait: 7, overrides: 3 },
    ],
  }
  const file: ModesFile = {
    skills: { 1: { pvp: { facts: { 0: null, 2: { value: 30 } }, traited: { 1: { value: 24 } }, add: [{ like: 1, value: 5 }] } } },
    traits: {}, relics: {}, protos: {}, partial: { skills: [], traits: [] },
  }
  const pvp = factsIn('pvp', 'skills', record, file)
  assert.deepEqual(liveFacts(pvp, new Set([7])).map((f) => f.percent ?? f.value), [2, 24, 5, 600])
  assert.equal(factsIn('wvw', 'skills', record, file), record)
})

test('PvP gear: what its lines give, and only what the game still has', () => {
  assert.deepEqual(parseGives('+10% Chill Duration'), { duration: { Chill: 10 } })
  assert.deepEqual(parseGives('Increase Inflicted Poison Duration: 25%'), { duration: { Poison: 25 } })
  assert.deepEqual(parseGives('+100 Healing Power'), { attributes: { Healing: 100 } })
  assert.equal(parseGives('+25% Movement Speed'), undefined)
  const rune = (id: number, name: string): ApiItem => ({
    id, name, type: 'UpgradeComponent', rarity: 'Exotic', level: 0, game_types: ['Pvp'], icon: 'i', details: { type: 'Rune', bonuses: ['+25 Power', '+100 Power'] },
  } as unknown as ApiItem)
  const items = [rune(1, 'Rune of Air'), rune(2, 'Rune of the Pack')]
  const wiki = (id: number, more = '') => ({ title: '', text: `{{Upgrade component infobox|type=Rune|id=${id}${more}}}` })
  const { runes } = buildPvp({ runes: [wiki(1), wiki(2, '|status=historical')], sigils: [] }, { es: [], en: [] }, { es: items, en: items }, {
    runes: [{ id: 9, name: 'Superior Rune of the Air' }], sigils: [], relics: [],
  } as unknown as GearFile)
  assert.deepEqual(runes.map((r) => [r.id, r.pve, r.gives]), [[1, 9, { attributes: { Power: 125 } }]])
})

// The saved files.

const read = async <T>(path: string) => JSON.parse(await readFile(new URL(`../public/data/${path}`, import.meta.url), 'utf8')) as T
const modes = await read<ModesFile>('modes.json')
const pvp = await read<PvpFile>('pvp.json')
const needs = await read<NeedsFile>('needs.json')
const gear = await read<GearFile>('es/gear.json')
const ids = (await read<{ professions: { id: string }[] }>('es/index.json')).professions.map((p) => p.id)
const files = await Promise.all(ids.map((id) => read<ProfessionFile>(`es/professions/${id}.json`)))
const records = {
  skills: new Map(files.flatMap((f) => [...f.traits.flatMap((t) => (t.skills ?? []) as ApiSkill[]), ...f.skills]).map((s) => [s.id, s])),
  traits: new Map(files.flatMap((f) => f.traits).map((t) => [t.id, t])),
}
const MODES: Mode[] = ['pve', 'pvp', 'wvw']

test('Fireball does less damage in PvP and WvW', () => {
  const multiplier = (mode: Mode) => factsIn(mode, 'skills', records.skills.get(5491)!, modes).facts!.find((f) => f.type === 'Damage')!.dmg_multiplier
  assert.deepEqual(MODES.map(multiplier), [1.4, 0.666, 0.666])
})

test('what a trait adds to a skill comes with one number, the one of the mode', async () => {
  const added = async (id: string, skill: number, trait: number, mode: Mode) => {
    const p = inMode(toProfession(JSON.parse(await readFile(new URL(`../public/data/es/professions/${id}.json`, import.meta.url), 'utf8'))), mode, modes)
    return p.skills.get(skill)!.traited_facts!.filter((f) => f.requires_trait === trait && f.overrides === undefined).map((f) => f.duration ?? f.value)
  }
  // Cry of Frustration with Bountiful Disillusionment: the trait's own facts say which is which.
  assert.deepEqual(await Promise.all((['pve', 'pvp', 'wvw'] as const).map((m) => added('Mesmer', 10190, 1687, m))), [[8], [5], [5]])
  // Vault with Staff Master: 2 for each of 5 points of initiative in PvE, 1 for each of 6 in PvP.
  assert.deepEqual(await added('Thief', 30597, 1884, 'pve'), [10])
  assert.deepEqual(await added('Thief', 30597, 1884, 'pvp'), [6])
})

/** What a trait adds to or changes in a skill or another trait, in each mode: its numbers and stacks. */
const inEachMode = await Promise.all(MODES.map(async (mode) => {
  const all = files.map((f) => inMode(toProfession(f), mode, modes))
  return { mode, all }
}))
const given = (id: number, trait: number) => inEachMode.map(({ all }) => {
  const record = all.flatMap((p) => p.skills.get(id) ?? p.traits.get(id) ?? [])[0]
  return record.traited_facts!.filter((f) => f.requires_trait === trait)
})
const numbers = (id: number, trait: number, ...types: string[]) => given(id, trait).map((facts) =>
  facts.filter((f) => types.includes(f.type!)).map((f) => f.value ?? f.percent ?? (Number(f.apply_count) > 1 ? `${f.apply_count} x ${f.duration}` : f.duration)))

test("the wiki says whose are the numbers that the API gives together", () => {
  assert.deepEqual(numbers(43845, 2137, 'Number'), [[6], [4], [4]], 'Cauterize, Enhanced Capacity Storage Unit')
  assert.deepEqual(numbers(42009, 2137, 'Percent'), [[20, 50], [10, 10], [10, 10]], 'Prime Light Beam, field and burning')
  assert.deepEqual(numbers(69302, 788, 'Buff'), [['3 x 10'], ['2 x 10'], ['3 x 10']], 'Life Siphon, Overflowing Thirst')
  assert.deepEqual(numbers(6053, 394, 'Buff'), [[3], [2], [3]], 'Magnetic Shield, Over Shield')
  assert.deepEqual(numbers(42297, 2112, 'Time', 'Number'), [[10, 5], [30, 5], [30]], 'Manifest Sand Shade, Sand Savant')
  assert.deepEqual(numbers(905, 2147, 'Buff', 'Time'), [[2, 1], [1, 5], [1, 5]], 'Dhuumfire, Mantle of Sand')
  assert.deepEqual(numbers(515, 2291, 'Percent'), [[33], [15], [15]], 'Serrated Steel, Mechanical Genius')
  assert.deepEqual(numbers(1900, 2151, 'AttributeAdjust'), [[150], [75], [75]], 'Pack Alpha, Elevated Bond')
  assert.deepEqual(numbers(46170, 635, 'Time'), [[20], [24], [24]], 'Hammer of Wisdom, Eternal Armory')
  assert.deepEqual(numbers(5681, 265, 'Percent'), [[7], [1], [1]], 'Geyser, Arcane Resurrection')
  assert.deepEqual(numbers(77282, 2344, 'Buff'), [['11 x 10'], ['9 x 8'], ['9 x 8']], "Fox's Fury, Evocation")
  assert.deepEqual(numbers(29772, 2014, 'Buff'), [[10, 5], [7], [6]], 'Bandage Self, Speed of Synergy')
  assert.deepEqual(numbers(1874, 2055, 'Percent'), [[1.5], [1.25], [1.25]], 'Celestial Being, Eclipse')
  // Seed of Life and Lunar Impact have only the PvE numbers in the API, and the trait has the others.
  assert.deepEqual(numbers(31406, 2055, 'Buff'), [['3 x 6'], [4], [4]])
  assert.deepEqual(numbers(31318, 2055, 'Buff'), [[3], [1], [1]])
})

test('a trait gives a skill only the boons that the mode has, with its numbers', () => {
  const boons = (id: number, trait: number) => given(id, trait).map((facts) => facts.filter((f) => f.status).map((f) => `${boonId(f.status!)} ${f.apply_count} x ${f.duration}`).sort())
  const twice = <T,>(pve: T, others: T) => [pve, others, others]
  assert.deepEqual(boons(77319, 2425), twice(['Might 4 x 10', 'Quickness 1 x 4'], ['Fury 1 x 2', 'Swiftness 1 x 3']), 'Bluster, Cloudburst')
  assert.deepEqual(boons(76664, 2425), twice(['Might 8 x 10', 'Quickness 1 x 8'], ['Fury 1 x 6', 'Quickness 1 x 3']), 'Hawkeye, Cloudburst')
  assert.deepEqual(boons(63167, 2289), twice(['Alacrity 1 x 5'], ['Regeneration 1 x 3']), 'Grasping Shadows, Shadestep')
  assert.deepEqual(boons(76931, 2367), [['Fury 1 x 8', 'Might 8 x 15', 'Quickness 1 x 8'], ['Quickness 1 x 4'], ['Quickness 1 x 2']], 'Crescendo, Life of the Party')
  assert.deepEqual(boons(76552, 2367), twice(['Might 5 x 8', 'Quickness 1 x 6'], ['Might 3 x 6']), 'Lively Lute, Life of the Party')
  assert.deepEqual(boons(1480, 1667), [['Stability 1 x 3'], ['Quickness 1 x 2'], ['Stability 1 x 3']], 'Marching Orders, Martial Cadence')
  assert.deepEqual(boons(76708, 2330), twice(['Alacrity 1 x 4'], ['Fury 1 x 5', 'Might 1 x 8']), 'Luminous Staff, Resplendent Weaponry')
  // The API has only PvE's here, and the traits have the others.
  assert.deepEqual(boons(5492, 264), twice(['Might 1 x 15'], ['Might 1 x 6']), 'Fire Attunement, Elemental Attunement')
  assert.deepEqual(boons(10191, 1687), twice(['Might 5 x 8'], ['Might 3 x 6']), 'Mind Wrack, Bountiful Disillusionment')
})

test('a scourge sees one burning in Dhuumfire, the one of the mode', () => {
  const burning = inEachMode.map(({ all }) => liveFacts(all.find((p) => p.id === 'Necromancer')!.traits.get(905)!, new Set([2147]))
    .filter((f) => f.type === 'Buff').map((f) => f.duration))
  assert.deepEqual(burning, [[2], [1], [1]])
})

test('each jade sphere gives the boons of the mode with Spectacular Sphere', () => {
  const boons = (id: number) => given(id, 2234).map((facts) => facts.filter((f) => f.type === 'Buff').map((f) => `${boonId(f.status!)} ${f.apply_count} x ${f.duration}`).sort())
  const [quick, swift] = ['Quickness 1 x 2', 'Swiftness 1 x 2']
  assert.deepEqual(boons(62813), [['Might 5 x 10', quick], ['Might 1 x 6', swift], ['Might 1 x 6', swift]])
  assert.deepEqual(boons(62723), [[quick, 'Vigor 1 x 5'], [swift, 'Vigor 1 x 3'], [swift, 'Vigor 1 x 3']])
  assert.deepEqual(boons(62940), [['Fury 1 x 5', quick], ['Fury 1 x 3', swift], [quick, swift]])
  assert.deepEqual(boons(62837), [['Aegis 1 x 3', quick], ['Resistance 1 x 2', swift], ['Resistance 1 x 2', swift]])
})

test('no trait adds the numbers of several modes, except where nobody says whose they are', () => {
  const several = new Set<string>()
  for (const { all } of inEachMode) {
    for (const p of all) {
      for (const record of [...p.skills.values(), ...p.traits.values()]) {
        const own = (record.traited_facts ?? []).filter((f) => f.overrides === undefined && p.traits.has(f.requires_trait as number))
        for (const [key, group] of Map.groupBy(own, (f) => `${f.requires_trait} on ${record.id}: ${JSON.stringify([f.type, f.text, f.status, (f.prefix as Fact | undefined)?.status])}`)) {
          if (group.length > 1) several.add(key.split(':')[0])
        }
      }
    }
  }
  // Natural Convergence, twice; Bandage Self, which gives two in PvE; and spheres that the site doesn't show.
  assert.deepEqual([...several].filter((k) => !/^2234 on (6[23]|75)/.test(k)).sort(), ['2014 on 29772', '2055 on 31503', '2055 on 34070'])
})

test('the data still has every number that is sorted by hand', () => {
  for (const [trait, by] of Object.entries(SORTED)) {
    for (const [id, threes] of Object.entries(by)) {
      const facts = (records.skills.get(Number(id)) ?? records.traits.get(Number(id)))?.traited_facts?.filter((f) => f.requires_trait === Number(trait)) ?? []
      const has = (n: number) => facts.some((f) => [f.value, f.percent, f.duration, f.apply_count].includes(n))
      assert.ok(threes.flat(2).every(has), `${trait} on ${id}`)
    }
  }
})

test('every saved change goes to a fact that exists', () => {
  for (const kind of ['skills', 'traits'] as const) {
    for (const id of modes.partial[kind]) assert.ok(records[kind].has(id), `${kind} ${id}`)
    for (const [id, patches] of Object.entries(modes[kind])) {
      const record = records[kind].get(Number(id))!
      assert.ok(record, `${kind} ${id}`)
      for (const [mode, patch] of Object.entries(patches)) {
        const count = record.facts?.length ?? 0
        for (const i of Object.keys(patch.facts ?? {})) assert.ok(Number(i) < count, `${kind} ${id} ${i}`)
        for (const i of Object.keys(patch.traited ?? {})) assert.ok(Number(i) < record.traited_facts!.length, `${kind} ${id} ${i}`)
        for (const lang of ['es', 'en'] as const) {
          const { facts = [], traited_facts = [] } = factsIn(mode as Mode, kind, record, modes, lang)
          for (const f of facts) assert.ok(!Object.values(f).includes(NaN) && !Object.values(f).includes(null), `${kind} ${id}`)
          for (const f of traited_facts) assert.ok(f.overrides === undefined || (f.overrides as number) < facts.length, `${kind} ${id}`)
        }
      }
    }
  }
})

test('the PvP gear is complete, and points to PvE gear that exists', () => {
  assert.deepEqual([pvp.amulets.length, pvp.runes.length, pvp.sigils.length], [18, 82, 26])
  for (const [mine, theirs] of [[pvp.runes, gear.runes], [pvp.sigils, gear.sigils]] as const) {
    for (const u of mine) assert.ok(u.pve === null || theirs.some((t) => t.id === u.pve), u.name.en)
  }
  for (const rune of pvp.runes) assert.ok(rune.bonuses?.es.length === 6 && rune.gives, rune.name.en)
  for (const sigil of pvp.sigils) assert.ok(sigil.description?.es, sigil.name.en)
  for (const id of [...pvp.missingRelics, ...Object.keys(modes.relics).map(Number)]) assert.ok(gear.relics.some((r) => r.id === id), `${id}`)
})

test("an attribute bonus in PvP or WvW replaces one of PvE's that isn't the same", () => {
  for (const [there, here] of [[TRAITS, TRAITS_IN], [CONDITIONAL, CONDITIONAL_IN]] as const) {
    for (const list of Object.values(here)) {
      for (const [id, own] of Object.entries<object>(list)) {
        const base = (there as Record<string, object>)[id]
        const shape = (o: object) => JSON.stringify(o).replace(/\d+/g, '')
        assert.equal(shape(own), shape(base), id)
        assert.notDeepEqual(own, base, id)
      }
    }
  }
  const everything = { attributes: gear.stats.find((s) => s.attributes.length === 9)!.attributes }
  assert.deepEqual([statIn('pvp', everything), statIn('wvw', everything)].map((s) => s.attributes.length), [9, 7])
})

test("the PvP and WvW attribute bonuses are the ones in the traits' facts", () => {
  for (const mode of ['pvp', 'wvw'] as const) {
    for (const [id, own] of Object.entries(TRAITS_IN[mode])) {
      const { facts = [] } = factsIn(mode, 'traits', records.traits.get(Number(id))!, modes)
      for (const [target, value] of Object.entries(own.add ?? {})) {
        assert.ok(facts.some((f) => f.target === target && f.value === value), `${mode} ${id}`)
      }
      for (const [source, target, percent] of own.convert ?? []) {
        assert.deepEqual(facts.filter((f) => f.source === source && f.target === target).map((f) => f.percent), [percent], `${mode} ${id}`)
      }
      if (own.critChance) assert.ok(facts.some((f) => f.percent === own.critChance), `${mode} ${id}`)
    }
  }
})

test('bad PvP and WvW data is refused', () => {
  const report = { split: 10, partial: 1, absent: 0, unmatched: [] }
  assert.deepEqual(findModeProblems({ modes, pvp, needs }, report, { modes, pvp, needs }), [])
  assert.equal(findModeProblems({ modes: { ...modes, skills: {} }, pvp, needs }, report).length, 1)
  assert.equal(findModeProblems({ modes, pvp: { ...pvp, runes: pvp.runes.slice(20) }, needs }, report, { modes, pvp, needs }).length, 1)
  assert.equal(findModeProblems({ modes, pvp, needs }, { ...report, partial: 5 }).length, 1)
  assert.deepEqual(describeModeChanges({ modes, pvp, needs }, { modes, pvp, needs }), [])
})
