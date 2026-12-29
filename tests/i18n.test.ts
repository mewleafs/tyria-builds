// The site in English: same numbers as in Spanish, and nothing left in the other language.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { afterEach, test } from 'node:test'
import type { Fact, GearFile } from '../scripts/data/types.ts'
import {
  emptyBuild, setLegend, setSkill, setSpec, setWeapon, skillOptions, toggleTrait, toProfession, weaponOptions, type Build, type Profession,
} from '../src/game.ts'
import { addRune, parseRuneBonus, parseSigil, setAllStats, setSigil, totals } from '../src/gear.ts'
import { addressIn, lang, setLang, t, type Lang } from '../src/i18n.ts'
import { mechanics, setPet } from '../src/mechanics.ts'
import { now } from '../src/now.ts'
import { newPlay } from '../src/state.ts'
import {
  attunedTo, boon, BOON_IDS, describeFact, gainText, hyphenate, joined, legendName, percent, petName, race, statName, sumUp, upgradeName,
} from '../src/words.ts'

const read = async (path: string) => JSON.parse(await readFile(new URL(`../public/data/${path}`, import.meta.url), 'utf8'))
const load = async (language: Lang) => {
  const ids: string[] = (await read(`${language}/index.json`)).professions.map((p: { id: string }) => p.id)
  return {
    gear: await read(`${language}/gear.json`) as GearFile,
    professions: await Promise.all(ids.map(async (id) => toProfession(await read(`${language}/professions/${id}.json`)))),
  }
}
const [es, en] = [await load('es'), await load('en')]

afterEach(() => setLang('es'))

test('opens in Spanish, and gives each text in the chosen language', () => {
  assert.deepEqual([lang(), t('uno', 'one')], ['es', 'uno'])
  setLang('en')
  assert.deepEqual([lang(), t('uno', 'one')], ['en', 'one'])
})

test('every rune and sigil gives the same bonus in both languages', () => {
  es.gear.runes.forEach(({ name, bonuses = [] }, i) => {
    assert.deepEqual(en.gear.runes[i].bonuses!.map(parseRuneBonus), bonuses.map(parseRuneBonus), name)
    assert.ok(en.gear.runes[i].bonuses!.every(parseRuneBonus), en.gear.runes[i].name)
  })
  es.gear.sigils.forEach(({ name, description }, i) =>
    assert.deepEqual(parseSigil(en.gear.sigils[i].description!), parseSigil(description!), name))
})

/** Something chosen everywhere. */
function full(p: Profession, elite: number, gear: GearFile): Build {
  let build = setSpec(p, setAllStats(emptyBuild(), gear.stats[elite % gear.stats.length].id), 2, elite)
  for (const [line, spec] of [...p.specializations.values()].filter((s) => !s.elite).slice(0, 2).entries()) build = setSpec(p, build, line, spec.id)
  build.specs.forEach((spec, line) => [0, 1, 2].forEach((tier) => {
    build = toggleTrait(build, line, tier, p.specializations.get(spec!.id)!.major_traits[tier * 3 + (elite % 3)])
  }))
  build = setWeapon(p, build, 0, 'main', weaponOptions(p, 'main')[elite % 3])
  for (let slot = 0; slot < 5; slot++) build = setSkill(build, slot, skillOptions(p, build, slot).sort((a, b) => a.id - b.id)[0]?.id ?? null)
  if (p.legends.length) build = setLegend(build, 0, 'Legend2')
  if (p.pets.size) build = setPet(build, 0, 1)
  return setSigil(addRune(build, gear.runes[elite % gear.runes.length].id), 0, 0, gear.sigils.find((s) => parseSigil(s.description!))!.id)
}

test('the same build has the same attributes, boons and keys in both languages', () => {
  const play = { ...newPlay(), boons: Object.fromEntries(BOON_IDS.map((id) => [id, 5])) }
  es.professions.forEach((p, i) => {
    for (const { id } of [...p.specializations.values()].filter((s) => s.elite)) {
      const build = full(p, id, es.gear)
      const active = { boons: play.boons }
      assert.deepEqual(totals(en.professions[i], build, en.gear, 0, active), totals(p, build, es.gear, 0, active), `${p.id} ${id}`)
      const [one, other] = [now(p, build, play, es.gear), now(en.professions[i], build, play, en.gear)]
      assert.deepEqual([...other.gives.keys()].sort(), [...one.gives.keys()].sort(), `${p.id} ${id}`)
      assert.deepEqual(other.counting, one.counting)
      for (const place of ['bar', 'slots', 'keys'] as const) {
        assert.deepEqual(other[place].map((c) => c.skill?.id), one[place].map((c) => c.skill?.id), `${p.id} ${id} ${place}`)
      }
    }
  })
})

const SPANISH = /[áéíóúñ¿¡«»]|\b(de|del|la|los|las|el|con|por|para|una?|elige|sin)\b/i

test('nothing is in Spanish in the English data nor in what the rules add to it', () => {
  setLang('en')
  const left = new Set<string>()
  const check = (text?: string | null) => { if (text && SPANISH.test(text.replaceAll(/D[ée]jà vu|Gu?arde? de|El[oó]n/gi, ''))) left.add(text) }
  for (const p of en.professions) {
    for (const { name, description, facts = [], traited_facts = [] } of [...p.skills.values(), ...p.traits.values()]) {
      check(name)
      check(description)
      for (const fact of [...facts, ...traited_facts]) {
        const text = describeFact(fact as Fact)
        assert.ok(text === null || !/undefined|NaN|null|: $/.test(text), `${name}: ${text}`)
        check(text)
      }
    }
    for (const spec of [null, ...p.specializations.keys()]) {
      const build = setSpec(p, emptyBuild(), 2, spec)
      const { keys, sets } = mechanics(p, build, 'Fire')
      for (const text of [...keys.flatMap((k) => [k.key, k.empty, k.from, k.skill?.name, k.skill?.description]),
        ...sets.flatMap((s) => [s.name, ...s.rows.flatMap((r) => [r.label, ...r.skills.flatMap((k) => [k?.name, k?.description])])])]) check(text)
    }
    for (const { id, name } of p.races) assert.equal(race(id), name)
  }
  assert.deepEqual([...left], [])
  const statuses = new Set(en.professions.flatMap((p) => [...p.skills.values()].flatMap((s) => (s.facts ?? []).map((f) => f.status))))
  for (const id of BOON_IDS) assert.ok(statuses.has(boon(id)), id)
})

test('short names and numbers follow each language', () => {
  assert.equal(petName('Lobo juvenil'), 'Lobo')
  assert.deepEqual([attunedTo(['Fire', 'Fire']), attunedTo(['Water', 'Air'])], ['Fuego', 'Agua y aire'])
  assert.deepEqual([statName('de berserker'), upgradeName('Runa superior del erudito')], ['Berserker', 'Erudito'])
  assert.deepEqual(sumUp(['+10 % de duración de condición', '+5 % de duración de condición', '+25 de potencia']), [
    '+15\u00A0% de duración de condición', '+25 de potencia',
  ])
  assert.deepEqual([percent(5.5), gainText({ Power: 1750, ConditionDamage: 1750 })], ['5,5\u00A0%', '+1.750 de potencia y daño de condición'])
  assert.equal(joined(['Ganas salud cada segundo', 'Ganas pericia', '+70 de dureza']), 'Ganas salud cada segundo, ganas pericia, +70 de dureza')
  assert.equal(joined(['Revives a un aliado.', 'Furia aumenta todo.']), 'Revives a un aliado. Furia aumenta todo.')
  setLang('en')
  assert.equal(petName('Juvenile Wolf'), 'Wolf')
  assert.deepEqual([attunedTo(['Fire', 'Fire']), attunedTo(['Water', 'Air'])], ['Fire', 'Water and Air'])
  assert.deepEqual(['Shadowstep', 'Regeneration', 'Undercurrent', 'Intimidating', 'Unflinching', 'Fireball'].map((n) => hyphenate(n).replaceAll('\u00AD', '-')), [
    'Shadow-step', 'Regen-era-tion', 'Under-current', 'Intimi-dat-ing', 'Unflinch-ing', 'Fireball',
  ])
  assert.equal(legendName('Legendary Dragon Stance'), 'Dragon')
  assert.deepEqual(["Berserker's", 'Superior Rune of the Scholar', 'Superior Sigil of Force', 'Relic of the Thief'].map((n, i) => (i ? upgradeName(n) : statName(n))), [
    "Berserker's", 'Scholar', 'Force', 'Thief',
  ])
  assert.deepEqual(sumUp(['+25 Healing', '+35 Healing Power']), ['+60 Healing Power'], 'two names for one attribute')
  assert.deepEqual(sumUp(['+10% Condition Duration', '+5% Condition Duration', '+25 Power']), ['+15% Condition Duration', '+25 Power'])
  assert.deepEqual([percent(5.5), gainText({ Power: 1750, ConditionDamage: 1750 }, 5)], ['5.5%', '+1,750 Power and Condition Damage and +5% Critical Chance'])
})

test('the address says English, and keeps the build and the rest', () => {
  const at = (search: string) => ({ pathname: '/tyria-builds/', search, hash: '#Guardian.1.3' })
  assert.equal(addressIn('en', at('')), '/tyria-builds/?lang=en#Guardian.1.3')
  assert.equal(addressIn('en', at('?lang=es&a=1')), '/tyria-builds/?lang=en&a=1#Guardian.1.3')
  assert.equal(addressIn('es', at('?lang=en')), '/tyria-builds/#Guardian.1.3')
})
