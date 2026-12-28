// A whole build in the part of the address after the "#", so that reloading or sharing it keeps the build.
//
//   #Mesmer.1.<race>.<specs>.<land>.<water>.<stats>.<exotic>.<runes>.<infusions>.<relic>.<morphs>.<familiar>.<mode>.<pvp>.<versions>
//
// The 1 is the version. Sections go between dots and their values between dashes, in base 36; nothing means not chosen.
// While the site is in alpha the format can change freely. From the open beta on, links must keep working: only add to
// the end of these lists and of each section, and for any other change use a new version and keep reading the old one.

import type { Build } from './game.ts'
import type { Mode } from './modes.ts'

const VERSION = '1'

const RACES = ['Asura', 'Charr', 'Human', 'Norn', 'Sylvari']
const ELEMENTS = ['Fire', 'Water', 'Air', 'Earth']
const WEAPONS = [
  'Axe', 'Dagger', 'Focus', 'Greatsword', 'Hammer', 'Longbow', 'Mace', 'Pistol', 'Rifle', 'Scepter', 'Shield',
  'Shortbow', 'Spear', 'Speargun', 'Staff', 'Sword', 'Torch', 'Trident', 'Warhorn',
]
const PLACES = [
  'Helm', 'Shoulders', 'Coat', 'Gloves', 'Leggings', 'Boots', 'Back', 'Accessory1', 'Accessory2', 'Amulet', 'Ring1', 'Ring2',
  'HelmAquatic', 'main1', 'off1', 'water1', 'main2', 'off2', 'water2',
]
const INFUSIONS = [
  'Power', 'Precision', 'Toughness', 'Vitality', 'ConditionDamage', 'ConditionDuration', 'BoonDuration', 'Healing',
]
const LEGEND = 'Legend'
/** PvE goes without a number. */
const MODES: Mode[] = ['pvp', 'wvw']

type Value = number | null | undefined

/** From 1, because nothing means not chosen. */
const code = (list: string[], value: string | null) => (value === null ? null : list.indexOf(value) + 1 || null)
const name = (list: string[], value: Value) => (value ? list[value - 1] ?? null : null)

/** Repeated values go once with how many there are: "4h~19". */
function write(values: Value[]): string {
  const text = values.map((v) => v?.toString(36) ?? '')
  while (text.at(-1) === '') text.pop()
  const runs: [string, number][] = []
  for (const t of text) {
    const last = runs.at(-1)
    if (last?.[0] === t) last[1]++
    else runs.push([t, 1])
  }
  return runs.flatMap(([t, n]) => (n > 2 ? [`${t}~${n}`] : Array(n).fill(t))).join('-')
}

const MOST = 40

function read(text = ''): Value[] {
  return text.split('-').flatMap((part) => {
    const [value, times] = part.split('~')
    const number = /^[0-9a-z]+$/.test(value) ? parseInt(value, 36) : null
    return Array<Value>(Math.min(Number(times ?? 1) || 1, MOST)).fill(number)
  })
}

const chunks = <T,>(list: T[], size: number) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))

export function toLink(profession: string, build: Build): string {
  const loadout = ({ weapons, skills, legends, pets }: Pick<Build, 'weapons' | 'skills' | 'legends' | 'pets'>, sigils: Value[][]) => write([
    ...weapons.flatMap((w) => [code(WEAPONS, w.main), code(WEAPONS, w.off)]),
    ...skills,
    ...legends.map((l) => (l === null ? null : Number(l.replace(LEGEND, '')))),
    ...pets,
    ...sigils.flat(),
  ])
  const { gear, water, pvp } = build
  return `#${[
    profession,
    VERSION,
    write([code(RACES, build.race)]),
    write(build.specs.flatMap((s) => (s ? [s.id, ...s.traits] : [null, null, null, null]))),
    loadout(build, gear.sigils),
    loadout(water, water.sigils),
    write(PLACES.map((place) => gear.stats[place])),
    write(PLACES.map((place) => (gear.exotic.includes(place) ? 1 : null))),
    write(gear.runes.flatMap(({ id, count }) => [id, count])),
    write(gear.infusions.flatMap(({ id, count }) => [code(INFUSIONS, id), count])),
    write([gear.relic]),
    write(build.morphs),
    write([code(ELEMENTS, build.familiar)]),
    write([code(MODES, build.mode)]),
    write([pvp.amulet, pvp.rune, pvp.relic, ...pvp.sigils.flat()]),
    write(build.versions),
  ].join('.').replace(/\.+$/, '')}`
}

/** The profession and its choices, still to be checked with `restore`. Nothing if it isn't a link to a build. */
export function fromLink(hash: string): { profession: string; stored: unknown } | undefined {
  // Some apps escape the "~" when a link is sent.
  const [profession, version, ...sections] = hash.replace(/^#/, '').replace(/%7e/gi, '~').split('.')
  if (!/^[A-Za-z]+$/.test(profession) || version !== VERSION) return undefined
  const [race, specs, land, water, stats, exotic, runes, infusions, relic, morphs, familiar, mode, pvp, versions] = Array.from({ length: 14 }, (_, i) => read(sections[i]))
  const loadout = (v: Value[]) => ({
    weapons: [0, 2].map((i) => ({ main: name(WEAPONS, v[i]), off: name(WEAPONS, v[i + 1]) })),
    skills: v.slice(4, 9),
    legends: v.slice(9, 11).map((l) => (l ? LEGEND + l : null)),
    pets: v.slice(11, 13),
    sigils: chunks(v.slice(13, 17), 2),
  })
  const { sigils, ...onLand } = loadout(land)
  return {
    profession,
    stored: {
      race: name(RACES, race[0]),
      specs: chunks(specs, 4).map(([id, ...traits]) => (id ? { id, traits } : null)),
      ...onLand,
      water: loadout(water),
      gear: {
        stats: Object.fromEntries(PLACES.flatMap((place, i) => (stats[i] ? [[place, stats[i]]] : []))),
        exotic: PLACES.filter((_, i) => exotic[i]),
        runes: chunks(runes, 2).map(([id, count]) => ({ id, count })),
        infusions: chunks(infusions, 2).map(([id, count]) => ({ id: name(INFUSIONS, id), count })),
        sigils,
        relic: relic[0],
      },
      morphs,
      familiar: name(ELEMENTS, familiar[0]),
      mode: name(MODES, mode[0]),
      pvp: { amulet: pvp[0], rune: pvp[1], relic: pvp[2], sigils: chunks(pvp.slice(3, 7), 2) },
      versions,
    },
  }
}
