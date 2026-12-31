// Downloads the game data in Spanish and English, the PvP and WvW numbers from the English wiki and what some food
// gives from both wikis, and saves what the site needs in public/data.
//
//   npm run data              update the saved data
//   npm run data -- --force   save even if the checks fail (after reading why they did)
//   npm run data -- --unmatched   also list the skills whose PvP and WvW numbers aren't all known

import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Api, LANGS, type Lang } from './data/api.ts'
import { buildOutput, isUseful } from './data/build.ts'
import { describeModeChanges, findModeProblems } from './data/check-modes.ts'
import { describeChanges, findDifferences, findEnglish, findProblems, lists } from './data/check.ts'
import { buildModes } from './data/modes.ts'
import { buildNeeds, pageOf, STATS_PAGE } from './data/needs.ts'
import { lacksBonuses, readDishes } from './data/nourishment.ts'
import { buildPvp, isPvpUpgrade, type ApiAmulet } from './data/pvp.ts'
import { settle, settleProfession } from './data/settle.ts'
import { load, loadCompetitive, save, saveCompetitive, type Competitive } from './data/store.ts'
import type { ApiItem, ApiSkill, ApiTrait, Output, Raw } from './data/types.ts'
import { Wiki } from './data/wiki.ts'

const DIR = fileURLToPath(new URL('../public/data', import.meta.url))
const force = process.argv.includes('--force')
const started = Date.now()
const api = new Api()
const wiki = new Wiki()
const wikiEs = new Wiki({ lang: 'es' })
const each = async <T>(get: (lang: Lang) => T | Promise<T>) =>
  Object.fromEntries(await Promise.all(LANGS.map(async (lang) => [lang, await get(lang)]))) as Record<Lang, T>

console.log('Downloading the game data in Spanish and English (about two minutes)…')
const previous = await each((lang) => load(join(DIR, lang)))
const previousModes = await loadCompetitive(DIR)

const all = <T extends { id: number | string }>(endpoint: string, lang: Lang) => api.many<T>(endpoint, undefined, lang)
const download = async (lang: Lang, items: Promise<ApiItem[]>): Promise<Raw> => {
  const [professions, specializations, legends, pets, races, stats, skills, traits] = await Promise.all([
    all<Raw['professions'][number]>('professions', lang),
    all<Raw['specializations'][number]>('specializations', lang),
    all<Raw['legends'][number]>('legends', lang),
    all<Raw['pets'][number]>('pets', lang),
    all<Raw['races'][number]>('races', lang),
    all<Raw['stats'][number]>('itemstats', lang),
    all<ApiSkill>('skills', lang),
    all<ApiTrait>('traits', lang),
  ])
  return { professions, specializations, legends, pets, races, stats, skills, traits, items: await items }
}
// The API can't search items by type, so all of them are read once, and the useful ones again in English.
const found = all<ApiItem>('items', 'es').then((every) => every.filter((i) => isUseful(i) || isPvpUpgrade(i)))
const items = found.then((some) => some.filter(isUseful))
const pvpItems = found.then((some) => some.filter(isPvpUpgrade))
const itemsEn = items.then((found) => api.many<ApiItem>('items', found.map((i) => i.id), 'en'))
const pvpItemsEn = pvpItems.then((found) => api.many<ApiItem>('items', found.map((i) => i.id), 'en'))
const amulets = each((lang) => all<ApiAmulet>('pvp/amulets', lang))
// One page after another, while the API answers.
const reading = (async () => ({
  skills: await wiki.category('Split skills'),
  traits: await wiki.category('Split traits'),
  relics: await wiki.category('Split relics'),
  runes: await wiki.category('PvP runes'),
  sigils: await wiki.category('PvP sigils'),
}))()
const namesOf = (list: ApiItem[]) => list.filter(lacksBonuses).map((i) => i.name)
const dishes = (async () => {
  const [es, en] = await Promise.all([wikiEs.named(namesOf(await items)), wiki.named(namesOf(await itemsEn))])
  return readDishes({ es, en }, await itemsEn)
})()
for (const promise of [pvpItemsEn, amulets, reading, dishes]) promise.catch(() => {}) // Reported below, where they're awaited.
const raw = await each((lang) => download(lang, lang === 'es' ? items : itemsEn)).catch(giveUp)
const { skills, lines: unlike } = settle({ es: raw.es.skills, en: raw.en.skills }, previous.es && lists(previous.es).skills)
for (const lang of LANGS) raw[lang].skills = skills[lang]
const settledProfessions = raw.es.professions.map((es) => settleProfession({ es, en: raw.en.professions.find((p) => p.id === es.id)! }, skills.es))
for (const lang of LANGS) raw[lang].professions = settledProfessions.map((p) => p[lang])
const bonuses = await dishes.catch(giveUp)
const next = await each((lang) => buildOutput({ ...raw[lang], dishes: bonuses[lang] }, lang))

const pages = await reading.catch(giveUp)
const { gear } = next.en
const pets = Object.values(next.en.professions).flatMap((p) => p.pets ?? [])
const { file: needs, missing: unknown } = buildNeeds(
  await wiki.named([STATS_PAGE, ...gear.relics.map(pageOf), ...pets.map(pageOf)]).catch(giveUp), gear, pets,
)
const { file: modes, report } = buildModes(pages, { es: records(next.es), en: records(next.en) }, new Set(next.en.gear.relics.map((r) => r.id)))
const competitive: Competitive = {
  modes, needs,
  pvp: buildPvp(pages, await amulets.catch(giveUp), { es: await pvpItems, en: await pvpItemsEn.catch(giveUp) }, next.en.gear),
}

const seconds = Math.round((Date.now() - started) / 1000)
console.log(`Done in ${seconds} s: ${api.calls} requests, ${api.retries} retried.`)
console.log(Object.entries(lists(next.es)).map(([name, records]) => `${records.length} ${name}`).join(', '))
if (api.missing.length) {
  console.log(`\nThe API listed ${api.missing.length} records but didn't return them: ${api.missing.slice(0, 20).join(', ')}`)
}

console.log(`\nPvP and WvW: the wiki splits ${report.split} of our skills and traits (${wiki.calls} requests, ${wiki.retries} retried); ` +
  `${report.partial} have some number that couldn't be matched with the API's. The API lacks ${report.absent} facts.`)
for (const line of process.argv.includes('--unmatched') ? report.unmatched : []) console.log(`  ${line}`)
if (unlike.length) {
  console.log(`\nThe API gives ${unlike.length} fields of these skills in another way in each language:`)
  for (const line of unlike) console.log(`  ${line}`)
}
if (unknown.length) console.log(`\nThe wiki doesn't say which expansion these need: ${unknown.join(', ')}`)
const english = findEnglish(next.es, raw.en)
if (english.length) {
  console.log(`\nStill in English in the Spanish data (${english.length} texts):`)
  for (const [text, times] of english.slice(0, 20)) console.log(`  ${times}× ${text.slice(0, 110)}`)
}

const problems = [
  ...LANGS.flatMap((lang) => findProblems(next[lang], previous[lang]).map((problem) => `${lang}: ${problem}`)),
  ...findDifferences(next.es, next.en),
  ...findModeProblems(competitive, report, previousModes),
]
if (problems.length) {
  console.error(`\n${problems.length} problems:`)
  for (const problem of problems.slice(0, 30)) console.error(`  ${problem}`)
}

if (problems.length && !force) {
  console.error('\nNothing was saved; the previous data is intact. Try again later, or use --force if this is right.')
  process.exitCode = 1
} else if (JSON.stringify([previous, previousModes]) === JSON.stringify([next, competitive])) {
  console.log('\nNo changes since the last update, so nothing was written.')
} else {
  const today = new Date().toISOString().slice(0, 10)
  await saveCompetitive(DIR, competitive)
  console.log(previousModes ? '\nSaved (PvP and WvW). Changes:' : '\nSaved for the first time (PvP and WvW).')
  for (const line of previousModes ? describeModeChanges(competitive, previousModes) : []) console.log(`  ${line}`)
  for (const lang of LANGS) {
    await save(join(DIR, lang), next[lang], today)
    const old = previous[lang]
    console.log(old ? `\nSaved (${lang}). Changes:` : `\nSaved for the first time (${lang}).`)
    for (const line of old ? describeChanges(next[lang], old) : []) console.log(`  ${line}`)
  }
}

/** Some skills are only inside the trait that gives them. */
function records(output: Output) {
  const { skills, traits } = lists(output)
  const all = [...traits.flatMap((t) => (t.skills ?? []) as ApiSkill[]), ...skills]
  return { skills: [...new Map(all.map((s) => [s.id, s])).values()], traits }
}

function giveUp(error: Error): never {
  console.error(`\nThe download failed: ${error.message}\nNothing was saved; the previous data is intact. Try again in a few minutes.`)
  process.exit(1)
}
