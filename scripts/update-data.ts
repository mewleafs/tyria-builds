// Downloads the game data in Spanish and English and saves what the site needs in public/data.
//
//   npm run data              update the saved data
//   npm run data -- --force   save even if the checks fail (after reading why they did)

import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Api, LANGS, type Lang } from './data/api.ts'
import { buildOutput, isUseful } from './data/build.ts'
import { describeChanges, findDifferences, findEnglish, findProblems, lists } from './data/check.ts'
import { load, save } from './data/store.ts'
import type { ApiItem, ApiSkill, ApiTrait, Raw } from './data/types.ts'

const DIR = fileURLToPath(new URL('../public/data', import.meta.url))
const force = process.argv.includes('--force')
const started = Date.now()
const api = new Api()
const each = async <T>(get: (lang: Lang) => T | Promise<T>) =>
  Object.fromEntries(await Promise.all(LANGS.map(async (lang) => [lang, await get(lang)]))) as Record<Lang, T>

console.log('Downloading the game data in Spanish and English (about two minutes)…')
const previous = await each((lang) => load(join(DIR, lang)))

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
const items = all<ApiItem>('items', 'es').then((found) => found.filter(isUseful))
const itemsEn = items.then((found) => api.many<ApiItem>('items', found.map((i) => i.id), 'en'))
const raw = await each((lang) => download(lang, lang === 'es' ? items : itemsEn)).catch(giveUp)
const next = await each((lang) => buildOutput(raw[lang], lang))

const seconds = Math.round((Date.now() - started) / 1000)
console.log(`Done in ${seconds} s: ${api.calls} requests, ${api.retries} retried.`)
console.log(Object.entries(lists(next.es)).map(([name, records]) => `${records.length} ${name}`).join(', '))
if (api.missing.length) {
  console.log(`\nThe API listed ${api.missing.length} records but didn't return them: ${api.missing.slice(0, 20).join(', ')}`)
}

const english = findEnglish(next.es, raw.en)
if (english.length) {
  console.log(`\nStill in English in the Spanish data (${english.length} texts):`)
  for (const [text, times] of english.slice(0, 20)) console.log(`  ${times}× ${text.slice(0, 110)}`)
}

const problems = [
  ...LANGS.flatMap((lang) => findProblems(next[lang], previous[lang]).map((problem) => `${lang}: ${problem}`)),
  ...findDifferences(next.es, next.en),
]
if (problems.length) {
  console.error(`\n${problems.length} problems:`)
  for (const problem of problems.slice(0, 30)) console.error(`  ${problem}`)
}

if (problems.length && !force) {
  console.error('\nNothing was saved; the previous data is intact. Try again later, or use --force if this is right.')
  process.exitCode = 1
} else if (JSON.stringify(previous) === JSON.stringify(next)) {
  console.log('\nNo changes since the last update, so nothing was written.')
} else {
  const today = new Date().toISOString().slice(0, 10)
  for (const lang of LANGS) {
    await save(join(DIR, lang), next[lang], today)
    const old = previous[lang]
    console.log(old ? `\nSaved (${lang}). Changes:` : `\nSaved for the first time (${lang}).`)
    for (const line of old ? describeChanges(next[lang], old) : []) console.log(`  ${line}`)
  }
}

function giveUp(error: Error): never {
  console.error(`\nThe download failed: ${error.message}\nNothing was saved; the previous data is intact. Try again in a few minutes.`)
  process.exit(1)
}
