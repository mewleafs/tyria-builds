// A whole build in the part of the address after the "#", so that reloading or sharing it keeps the build.
//
//   #Mesmer.<length><check><code>    the one the site writes: every choice packed into letters and numbers, as `layout` says
//   #Mesmer.2<code>                  the same without a check, as the site wrote it until 2026-12-28
//   #Mesmer.1.<race>.<specs>.<land>.<water>.<stats>.<exotic>.<runes>.<infusions>.<relic>.<morphs>.<familiar>.<mode>.<pvp>.<versions>.<food>
//
// The last is the first one there was, and still the one to write by hand: sections go between dots and their values
// between dashes, in base 36; nothing means not chosen.
// The first character after the dot tells them apart. The length starts at 186, which is "30" in base 62, so it never
// begins with 1 or 2. No code gets near 434 characters, so a character from A on is free for another version.
// Links must keep working since the open beta (2026-12-28): only add to the end of these lists, of `layout` and of each
// section of the long ones, and for any other change use a new version and keep reading the old ones.

import type { Build, Profession } from './game.ts'
import type { Mode } from './modes.ts'

const LONG = '1'
/** Packed, without a check. */
const UNCHECKED = '2'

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

const chunks = <T,>(list: T[], size: number) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
/** Each group of eight characters is a number of its own, small enough for JavaScript. */
const GROUP = 8
/** The bits that fit in so many characters. */
const held = (characters: number) => Math.floor(characters * Math.log2(DIGITS.length))
/** The bits that a number up to this one needs. */
const room = (most: number) => 32 - Math.clz32(most)

/** Zeros at the end go without saying. */
function pack(bits: string): string {
  const text = bits.replace(/0+$/, '')
  return chunks([...text], held(GROUP)).map((part) => {
    let size = 1
    while (held(size) < part.length) size++
    let number = parseInt(part.join('').padEnd(held(size), '0'), 2)
    let digits = ''
    for (; digits.length < size; number = Math.floor(number / DIGITS.length)) digits = DIGITS[number % DIGITS.length] + digits
    return digits
  }).join('')
}

/** What is added to the length of a code, so that its first character is 3 or more. */
const FROM = 3 * DIGITS.length
/** Changes with any character of the code that changes, and with most that trade places: 3 and 62 share no divisor. */
const checkOf = (code: string) => DIGITS[[...code].reduce((all, digit) => (all * 3 + DIGITS.indexOf(digit)) % DIGITS.length, 0)]
/** What goes before a code: two characters for its length, so that no cut goes unnoticed, and one for its check. */
function headOf(code: string): string {
  const length = code.length + FROM
  return DIGITS[Math.floor(length / DIGITS.length)] + DIGITS[length % DIGITS.length] + checkOf(code)
}

const unpack = (text: string) => chunks([...text], GROUP).map((part) => {
  const number = part.reduce((all, digit) => all * DIGITS.length + DIGITS.indexOf(digit), 0)
  return number.toString(2).padStart(held(part.length), '0').slice(-held(part.length))
}).join('')

/** Writes a value in so many bits, or reads the next ones. Gives the value either way, and 0 is not chosen. */
type Bits = (width: number, value?: Value) => number

/** IDs of skills and items. A test checks that every ID of the data fits in its place. */
const ID = 18

/** What goes in a packed link, in order. The same steps write it and read it, so both always agree. */
function layout(bits: Bits, sections: Value[][]): Value[][] {
  const [race, specs, land, water, stats, exotic, runes, infusions, relic, morphs, familiar, mode, pvp, versions, food] = sections
  const row = (widths: number[], values: Value[]) => widths.map((width, i) => bits(width, values[i]))
  /** One bit says if there is any. */
  const maybe = (widths: number[], values: Value[]) => (bits(1, values.some(Boolean) ? 1 : 0) ? row(widths, values) : widths.map(() => 0))
  /** Each different value once, and then which of them goes in each place. */
  const shared = (size: number, width: number, values: Value[]) => {
    const known = [...new Set(values.filter(Boolean))]
    const count = bits(room(size), known.length)
    const each = Array.from({ length: count }, (_, i) => bits(width, known[i]))
    return Array.from({ length: size }, (_, i) => each[bits(room(count), known.indexOf(values[i]) + 1) - 1] ?? 0)
  }
  /** How many there are, and then each one. */
  const several = (width: number, widths: number[], values: Value[]) =>
    Array.from({ length: bits(width, Math.ceil(values.length / widths.length)) }, (_, i) => row(widths, values.slice(i * widths.length))).flat()
  const both = (from: number, to: number) => [...land.slice(from, to), ...water.slice(from, to)]
  const four = (width: number) => Array<number>(4).fill(width)

  const newRace = row([3], race)
  const newMode = row([2], mode)
  const newSpecs = row([8, 2, 2, 2, 8, 2, 2, 2, 8, 2, 2, 2], specs)
  const weapons = row(four(5), land)
  // Underwater every weapon takes both hands.
  const [first, second] = row([5, 5], [water[0], water[2]])
  const skills = shared(10, ID, both(4, 9))
  const legends = maybe(four(4), both(9, 11))
  const pets = maybe(four(8), both(11, 13))
  const sigils = shared(8, ID, both(13, 17))
  const newStats = shared(PLACES.length, 12, stats)
  const newRelic = row([ID], relic)
  const newRunes = several(3, [ID, 3], runes)
  const newInfusions = several(4, [4, 5], infusions)
  const newExotic = maybe(PLACES.map(() => 1), exotic)
  const newMorphs = maybe([ID, ID, ID], morphs)
  const newFamiliar = row([3], familiar)
  const newVersions = several(4, [ID], versions)
  const newPvp = bits(1, pvp.some(Boolean) ? 1 : 0) ? [...row([8, ID, ID], pvp), ...shared(4, ID, pvp.slice(3))] : []
  const newFood = row([ID, ID, ID], food)
  return [
    newRace, newSpecs,
    [...weapons, ...skills.slice(0, 5), ...legends.slice(0, 2), ...pets.slice(0, 2), ...sigils.slice(0, 4)],
    [first, 0, second, 0, ...skills.slice(5), ...legends.slice(2), ...pets.slice(2), ...sigils.slice(4)],
    newStats, newExotic, newRunes, newInfusions, newRelic, newMorphs, newFamiliar, newMode, newPvp, newVersions, newFood,
  ]
}

function write(sections: Value[][]): string {
  let text = ''
  layout((width, value) => {
    const number = value && value < 2 ** width ? value : 0
    if (width) text += number.toString(2).padStart(width, '0')
    return number
  }, sections)
  return pack(text)
}

function read(packed: string): Value[][] {
  const text = unpack(packed)
  let at = 0
  return layout((width) => {
    const part = text.slice(at, at += width)
    return part ? parseInt(part.padEnd(width, '0'), 2) : 0
  }, Array(SECTIONS).fill([]))
}

const SECTIONS = 15
/** The longest run of a value in a long link: "4h~19" is 19 times "4h". */
const MOST = 40

function readSection(text = ''): Value[] {
  return text.split('-').flatMap((part) => {
    const [value, times] = part.split('~')
    const number = /^[0-9a-z]+$/.test(value) ? parseInt(value, 36) : null
    return Array<Value>(Math.min(Number(times ?? 1) || 1, MOST)).fill(number)
  })
}

/** Every choice of a build, in the order of a link. */
function sectionsOf(profession: Profession, build: Build): Value[][] {
  const loadout = ({ weapons, skills, legends, pets }: Pick<Build, 'weapons' | 'skills' | 'legends' | 'pets'>, sigils: Value[][]) => [
    ...weapons.flatMap((w) => [code(WEAPONS, w.main), code(WEAPONS, w.off)]),
    ...skills,
    ...legends.map((l) => (l === null ? null : Number(l.replace(LEGEND, '')))),
    ...pets,
    ...sigils.flat(),
  ]
  const { gear, water, pvp } = build
  return [
    [code(RACES, build.race)],
    build.specs.flatMap((s) => [s?.id, ...[0, 1, 2].map((tier) => {
      const trait = s?.traits[tier]
      return trait ? (profession.specializations.get(s.id)!.major_traits.indexOf(trait) % 3) + 1 : null
    })]),
    loadout(build, gear.sigils),
    loadout(water, water.sigils),
    PLACES.map((place) => gear.stats[place]),
    PLACES.map((place) => (gear.exotic.includes(place) ? 1 : null)),
    gear.runes.flatMap(({ id, count }) => [id, count]),
    gear.infusions.flatMap(({ id, count }) => [code(INFUSIONS, id), count]),
    [gear.relic],
    build.morphs,
    [code(ELEMENTS, build.familiar)],
    [code(MODES, build.mode)],
    [pvp.amulet, pvp.rune, pvp.relic, ...pvp.sigils.flat()],
    build.versions,
    [gear.food, gear.utility, gear.core],
  ]
}

const codeOf = (profession: Profession, build: Build) => write(sectionsOf(profession, build))

export function toLink(profession: Profession, build: Build): string {
  const code = codeOf(profession, build)
  return `#${profession.id}.${headOf(code)}${code}`
}

export interface Link {
  profession: string
  /** Its choices, still to be checked with `restore`. */
  stored: unknown
  /** Whether everything in the link is in the build that came out of it. If not, it was cut or changed, or the game lost something. */
  isWhole: (profession: Profession, build: Build) => boolean
  /** The parts with fewer choices than the link has. What comes after a cut can't be known, so it may be none. */
  lost: (profession: Profession, build: Build) => Part[]
}

/** The parts of a build, as the page splits it. */
export type Part = 'race' | 'traits' | 'gear' | 'skills'
/** What each section is about, in order. Sigils go with the weapons of a loadout. */
const PARTS: (Part | undefined)[] = [
  'race', 'traits', undefined, undefined, 'gear', undefined, 'gear', 'gear', 'gear', 'skills', 'skills', undefined, 'gear', 'skills', 'gear',
]
const LOADOUTS = [2, 3]
/** Weapons, then skills, legends and pets, then sigils. */
const [WEAPONS_END, SKILLS_END] = [4, 13]

/** Being exotic says nothing about a piece without a combination. */
const EXOTIC = 5
const chosen = (sections: Value[][]) => sections.map((values, i) => (i === EXOTIC ? 0 : values.filter(Boolean).length))

/** Nothing if it isn't a link to a build. */
export function fromLink(hash: string): Link | undefined {
  // Some apps escape the "~" when a link is sent.
  const [profession, version, ...rest] = hash.replace(/^#/, '').replace(/%7e/gi, '~').split('.')
  if (!/^[A-Za-z]+$/.test(profession)) return undefined
  const [, head, packed] = new RegExp(`^(${UNCHECKED}|[3-9][0-9A-Za-z]{2})([0-9A-Za-z]*)`).exec(version ?? '') ?? []
  if (packed === undefined && version !== LONG) return undefined
  /** Nothing was cut or changed since the site wrote it. The links without a check can't tell. */
  const isIntact = packed === undefined || head === UNCHECKED || head === headOf(packed)
  const sections = packed === undefined ? Array.from({ length: SECTIONS }, (_, i) => readSection(rest[i])) : read(packed)
  const [race, specs, land, water, stats, exotic, runes, infusions, relic, morphs, familiar, mode, pvp, versions, food] = sections
  const loadout = (v: Value[]) => ({
    weapons: [0, 2].map((i) => ({ main: name(WEAPONS, v[i]), off: name(WEAPONS, v[i + 1]) })),
    skills: v.slice(4, 9),
    legends: v.slice(9, 11).map((l) => (l ? LEGEND + l : null)),
    pets: v.slice(11, 13),
    sigils: chunks(v.slice(13, 17), 2),
  })
  const { sigils, ...onLand } = loadout(land)
  const lost = (p: Profession, build: Build): Part[] => {
    if (packed !== undefined) {
      // In a short one, what comes after a cut or a change can be anything, so there is no telling which parts are missing.
      if (!isIntact) return []
      const again = codeOf(p, build)
      const same = [...packed].findIndex((digit, i) => digit !== again[i])
      if (same < 0 || same >= packed.length - GROUP) return []
    }
    const kept = sectionsOf(p, build)
    const fewer = (i: number, from?: number, to?: number) => {
      const [before, after] = [sections[i], kept[i]].map((values) => values.slice(from, to).filter(Boolean).length)
      return before > after
    }
    return (['race', 'traits', 'gear', 'skills'] as const).filter((part) => PARTS.some((own, i) => own === part && fewer(i))
      || (part === 'gear' && LOADOUTS.some((i) => fewer(i, 0, WEAPONS_END) || fewer(i, SKILLS_END)))
      || (part === 'skills' && LOADOUTS.some((i) => fewer(i, WEAPONS_END, SKILLS_END))))
  }
  return {
    profession,
    lost,
    // A short link is always written the same way. A long one may be written by hand, so only what is missing counts.
    isWhole: (p, build) => {
      if (packed !== undefined) return isIntact && codeOf(p, build) === packed
      const kept = chosen(sectionsOf(p, build))
      return chosen(sections).every((count, i) => count <= kept[i])
    },
    stored: {
      race: name(RACES, race[0]),
      specs: chunks(specs, 4).map(([id, ...picks]) => (id ? { id, [packed === undefined ? 'traits' : 'choices']: picks } : null)),
      ...onLand,
      water: loadout(water),
      gear: {
        stats: Object.fromEntries(PLACES.flatMap((place, i) => (stats[i] ? [[place, stats[i]]] : []))),
        exotic: PLACES.filter((_, i) => exotic[i]),
        runes: chunks(runes, 2).map(([id, count]) => ({ id, count })),
        infusions: chunks(infusions, 2).map(([id, count]) => ({ id: name(INFUSIONS, id), count })),
        sigils,
        relic: relic[0],
        food: food[0],
        utility: food[1],
        core: food[2],
      },
      morphs,
      familiar: name(ELEMENTS, familiar[0]),
      mode: name(MODES, mode[0]),
      pvp: { amulet: pvp[0], rune: pvp[1], relic: pvp[2], sigils: chunks(pvp.slice(3, 7), 2) },
      versions,
    },
  }
}
