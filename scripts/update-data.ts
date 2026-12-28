// Downloads the game data in Spanish, and the PvP and WvW numbers from the English wiki, and saves what the
// site needs in public/data.
//
//   npm run data              update the saved data
//   npm run data -- --force   save even if the checks fail (after reading why they did)
//   npm run data -- --unmatched   also list the skills whose PvP and WvW numbers aren't all known

import { fileURLToPath } from 'node:url'
import { Api } from './data/api.ts'
import { buildOutput, isUseful } from './data/build.ts'
import { describeChanges, findEnglish, findProblems, lists } from './data/check.ts'
import { describeModeChanges, findModeProblems } from './data/check-modes.ts'
import { buildModes } from './data/modes.ts'
import { buildPvp, isPvpUpgrade, type ApiAmulet } from './data/pvp.ts'
import { load, loadCompetitive, save, saveCompetitive, type Competitive } from './data/store.ts'
import type { ApiItem, ApiSkill, ApiTrait, Raw } from './data/types.ts'
import { Wiki } from './data/wiki.ts'

const DIR = fileURLToPath(new URL('../public/data', import.meta.url))
const force = process.argv.includes('--force')
const started = Date.now()
const api = new Api()
const wiki = new Wiki()

console.log('Downloading the game data in Spanish (about a minute)…')
const previous = await load(DIR)
const previousModes = await loadCompetitive(DIR)

// One page after another, while the API answers.
const reading = (async () => ({
  skills: await wiki.category('Split skills'),
  traits: await wiki.category('Split traits'),
  relics: await wiki.category('Split relics'),
  runes: await wiki.category('PvP runes'),
  sigils: await wiki.category('PvP sigils'),
}))()
reading.catch(() => {}) // It's reported below, where it's awaited.

const [professions, specializations, legends, pets, races, stats, skills, traits, itemsAndPvp, skillsEn, traitsEn, amulets, amuletsEn] =
  await Promise.all([
    api.many<Raw['professions'][number]>('professions'),
    api.many<Raw['specializations'][number]>('specializations'),
    api.many<Raw['legends'][number]>('legends'),
    api.many<Raw['pets'][number]>('pets'),
    api.many<Raw['races'][number]>('races'),
    api.many<Raw['stats'][number]>('itemstats'),
    api.many<ApiSkill>('skills'),
    api.many<ApiTrait>('traits'),
    // The API can't search items by type, so all of them are read.
    api.many<ApiItem>('items').then((all) => all.filter((i) => isUseful(i) || isPvpUpgrade(i))),
    api.many<ApiSkill>('skills', undefined, 'en'),
    api.many<ApiTrait>('traits', undefined, 'en'),
    api.many<ApiAmulet>('pvp/amulets'),
    api.many<ApiAmulet>('pvp/amulets', undefined, 'en'),
  ]).catch(giveUp)
const items = itemsAndPvp.filter(isUseful)
const pvpItems = itemsAndPvp.filter(isPvpUpgrade)
const next = buildOutput({ professions, specializations, legends, pets, races, stats, skills, traits, items })
const upgrades = [...next.gear.runes, ...next.gear.sigils, ...next.gear.relics].map((u) => u.id)
const itemsEn = await api.many<ApiItem>('items', upgrades, 'en').catch(giveUp)
const pvpItemsEn = await api.many<ApiItem>('items', pvpItems.map((i) => i.id), 'en').catch(giveUp)

const pages = await reading.catch(giveUp)
const own = lists(next)
const { file: modes, report } = buildModes(
  pages,
  { skills: { es: own.skills, en: skillsEn }, traits: { es: own.traits, en: traitsEn } },
  { skills: new Set(own.skills.map((s) => s.id)), traits: new Set(own.traits.map((t) => t.id)), relics: new Set(next.gear.relics.map((r) => r.id)) },
)
const english = (list: { id: number }[]) => itemsEn.filter((i) => list.some((u) => u.id === i.id))
const competitive: Competitive = {
  modes,
  pvp: buildPvp(
    pages, { es: amulets, en: amuletsEn }, { es: pvpItems, en: pvpItemsEn },
    { runes: english(next.gear.runes), sigils: english(next.gear.sigils), relics: english(next.gear.relics) },
  ),
}

const seconds = Math.round((Date.now() - started) / 1000)
console.log(`Done in ${seconds} s: ${api.calls} requests, ${api.retries} retried.`)
console.log(Object.entries(lists(next)).map(([name, records]) => `${records.length} ${name}`).join(', '))
if (api.missing.length) {
  console.log(`\nThe API listed ${api.missing.length} records but didn't return them: ${api.missing.slice(0, 20).join(', ')}`)
}

const untranslated = findEnglish(next, { skills: skillsEn, traits: traitsEn, items: itemsEn })
console.log(`\nPvP and WvW: the wiki splits ${report.split} of our skills and traits (${wiki.calls} requests, ${wiki.retries} retried); ` +
  `${report.partial} have some number that couldn't be matched with the API's. The API lacks ${report.absent} facts.`)
for (const line of process.argv.includes('--unmatched') ? report.unmatched : []) console.log(`  ${line}`)
if (untranslated.length) {
  console.log(`\nStill in English (${untranslated.length} texts):`)
  for (const [text, times] of untranslated.slice(0, 20)) console.log(`  ${times}× ${text.slice(0, 110)}`)
}

const problems = [...findProblems(next, previous), ...findModeProblems(competitive, report, previousModes)]
if (problems.length) {
  console.error(`\n${problems.length} problems:`)
  for (const problem of problems.slice(0, 30)) console.error(`  ${problem}`)
}

const changes = previous && [
  ...describeChanges(next, previous), ...(previousModes ? describeModeChanges(competitive, previousModes) : ['PvP and WvW: saved for the first time']),
]
if (problems.length && !force) {
  console.error('\nNothing was saved; the previous data is intact. Try again later, or use --force if this is right.')
  process.exitCode = 1
} else if (previous && previousModes && JSON.stringify([previous, sorted(previousModes)]) === JSON.stringify([next, sorted(competitive)])) {
  console.log('\nNo changes since the last update, so nothing was written.')
} else {
  await saveCompetitive(DIR, competitive)
  await save(DIR, next, new Date().toISOString().slice(0, 10))
  console.log(changes ? '\nSaved. Changes:' : '\nSaved for the first time.')
  for (const line of changes ?? []) console.log(`  ${line}`)
}

/** The saved file has its parts in another order. */
function sorted({ modes: { skills, traits, relics, protos, partial }, pvp }: Competitive) {
  return { skills, traits, relics, protos, partial, pvp }
}

function giveUp(error: Error): never {
  console.error(`\nThe download failed: ${error.message}\nNothing was saved; the previous data is intact. Try again in a few minutes.`)
  process.exit(1)
}
