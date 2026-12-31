// Guards the saved PvP and WvW data, as `check.ts` does with the rest. Pure functions: no network, no disk.

import type { ModesReport } from './modes.ts'
import { NO_RELICS } from './pvp.ts'
import type { Competitive } from './store.ts'

/** Everything wrong with the new files. Empty means that they are safe to save. */
export function findModeProblems(next: Competitive, report: ModesReport, previous?: Competitive): string[] {
  const sizes = ({ modes, pvp, needs }: Competitive) => ({
    'skills in other modes': Object.keys(modes.skills).length, 'traits in other modes': Object.keys(modes.traits).length,
    'relics in other modes': Object.keys(modes.relics).length,
    'relics of an expansion': Object.keys(needs.relics).length, 'pets of an expansion': Object.keys(needs.pets).length,
    'attributes of an expansion': Object.keys(needs.stats).length,
    'PvP amulets': pvp.amulets.length, 'PvP runes': pvp.runes.length, 'PvP sigils': pvp.sigils.length,
  })
  const before = previous && sizes(previous)
  const problems = Object.entries(sizes(next)).flatMap(([name, size]) => {
    const old = before?.[name as keyof typeof before] ?? 0
    return !size ? [`${name}: empty`] : size < old * 0.9 ? [`${name}: ${old - size} of ${old} disappeared`] : []
  })
  // A change in how the wiki writes its pages would leave most of them without a match.
  if (report.partial > report.split * 0.2) problems.push(`modes: ${report.partial} of ${report.split} skills and traits don't match the wiki`)
  if (next.pvp.missingRelics.length !== NO_RELICS.length) problems.push('pvp: the relics that it lacks have another name')
  return problems
}

/** What changed, as lines to print. */
export function describeModeChanges(next: Competitive, previous: Competitive): string[] {
  return (['skills', 'traits', 'relics'] as const).flatMap((kind) => {
    const [now, old] = [next.modes[kind], previous.modes[kind]]
    const ids = [...new Set([...Object.keys(now), ...Object.keys(old)])].filter((id) => JSON.stringify(now[id]) !== JSON.stringify(old[id]))
    return ids.length ? [`${kind} in other modes: ${ids.length} changed (${ids.slice(0, 8).join(', ')}${ids.length > 8 ? ', …' : ''})`] : []
  }).concat(JSON.stringify(next.pvp) === JSON.stringify(previous.pvp) ? [] : ['PvP gear: changed'])
    .concat(JSON.stringify(next.needs) === JSON.stringify(previous.needs) ? [] : ['expansions: changed'])
}
