// PvP gear: one amulet, one rune, two sigils for each weapon set and a relic, in place of the character's own.
// No interface code here.

import type { GearFile, Upgrade } from '../scripts/data/types.ts'
import { setRace, type Build, type Profession, type SigilPair } from './game.ts'
import type { Lang } from './i18n.ts'
import type { Mode, PvpFile } from './modes.ts'

export interface Amulet {
  id: number
  name: string
  icon: string
  attributes: Partial<Record<string, number>>
}

/** What can be chosen in PvP, in one language. */
export interface PvpLists {
  amulets: Amulet[]
  runes: Upgrade[]
  sigils: Upgrade[]
  relics: Upgrade[]
}

export type AllGear = GearFile & {
  pvp?: PvpLists
  /** Relics whose numbers change with the mode. Their official text only has PvE's. */
  changing?: Set<number>
}

export function withPvp(gear: GearFile, { amulets, runes, sigils, missingRelics }: PvpFile, lang: Lang): AllGear {
  const upgrade = ({ id, name, icon, bonuses, description }: PvpFile['runes'][number]) =>
    ({ id, name: name[lang], icon, bonuses: bonuses?.[lang], description: description?.[lang] }) as Upgrade
  return {
    ...gear,
    pvp: {
      amulets: amulets.map((a) => ({ ...a, name: a.name[lang] })),
      runes: runes.map(upgrade),
      sigils: sigils.map(upgrade),
      relics: gear.relics.filter((r) => !missingRelics.includes(r.id)),
    },
  }
}

/** PvP has no race skills, so they go away. */
export const setMode = (profession: Profession, build: Build, mode: Mode): Build =>
  ({ ...(mode === 'pvp' ? { ...setRace(profession, build, null), race: build.race } : build), mode })

export const setPvp = (build: Build, choice: Partial<Build['pvp']>): Build => ({ ...build, pvp: { ...build.pvp, ...choice } })

export function setPvpSigil(build: Build, set: number, index: number, id: number | null): Build {
  const sigils = build.pvp.sigils.map((pair, s) =>
    (s === set ? pair.map((old, i) => (i === index ? id : old)) : pair) as SigilPair)
  return setPvp(build, { sigils: sigils as [SigilPair, SigilPair] })
}
