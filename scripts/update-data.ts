// Downloads the game data in Spanish and saves what the site needs in public/data.
//
//   npm run data              update the saved data
//   npm run data -- --force   save even if the checks fail (after reading why they did)

import { fileURLToPath } from 'node:url'
import { Api } from './data/api.ts'
import { buildOutput, isUseful } from './data/build.ts'
import { describeChanges, findEnglish, findProblems, lists } from './data/check.ts'
import { load, save } from './data/store.ts'
import type { ApiItem, ApiSkill, ApiTrait, Raw } from './data/types.ts'

const DIR = fileURLToPath(new URL('../public/data', import.meta.url))
const force = process.argv.includes('--force')
const started = Date.now()
const api = new Api()

console.log('Downloading the game data in Spanish (about a minute)…')
const previous = await load(DIR)

const [professions, specializations, legends, pets, races, stats, skills, traits, items, skillsEn, traitsEn] =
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
    api.many<ApiItem>('items').then((all) => all.filter(isUseful)),
    api.many<ApiSkill>('skills', undefined, 'en'),
    api.many<ApiTrait>('traits', undefined, 'en'),
  ]).catch(giveUp)
const next = buildOutput({ professions, specializations, legends, pets, races, stats, skills, traits, items })
const upgrades = [...next.gear.runes, ...next.gear.sigils, ...next.gear.relics].map((u) => u.id)
const itemsEn = await api.many<ApiItem>('items', upgrades, 'en').catch(giveUp)

const seconds = Math.round((Date.now() - started) / 1000)
console.log(`Done in ${seconds} s: ${api.calls} requests, ${api.retries} retried.`)
console.log(Object.entries(lists(next)).map(([name, records]) => `${records.length} ${name}`).join(', '))
if (api.missing.length) {
  console.log(`\nThe API listed ${api.missing.length} records but didn't return them: ${api.missing.slice(0, 20).join(', ')}`)
}

const english = findEnglish(next, { skills: skillsEn, traits: traitsEn, items: itemsEn })
if (english.length) {
  console.log(`\nStill in English (${english.length} texts):`)
  for (const [text, times] of english.slice(0, 20)) console.log(`  ${times}× ${text.slice(0, 110)}`)
}

const problems = findProblems(next, previous)
if (problems.length) {
  console.error(`\n${problems.length} problems:`)
  for (const problem of problems.slice(0, 30)) console.error(`  ${problem}`)
}

const changes = previous && describeChanges(next, previous)
if (problems.length && !force) {
  console.error('\nNothing was saved; the previous data is intact. Try again later, or use --force if this is right.')
  process.exitCode = 1
} else if (previous && JSON.stringify(previous) === JSON.stringify(next)) {
  console.log('\nNo changes since the last update, so nothing was written.')
} else {
  await save(DIR, next, new Date().toISOString().slice(0, 10))
  console.log(changes ? '\nSaved. Changes:' : '\nSaved for the first time.')
  for (const line of changes ?? []) console.log(`  ${line}`)
}

function giveUp(error: Error): never {
  console.error(`\nThe download failed: ${error.message}\nNothing was saved; the previous data is intact. Try again in a few minutes.`)
  process.exit(1)
}
