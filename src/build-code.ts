// The game's own build codes, such as [&DQg1OSc5…]: what players copy from the build panel and paste
// in the chat. They hold specializations, traits, skills, pets, legends and kinds of weapon, but no
// gear, race or which weapon goes in which set. No interface code here.
//
// The layout, little endian (English wiki, "Chat link format"):
//   0x0D, profession, 3 × (specialization, traits), 10 × u16 skills (land and water in turn),
//   16 bytes of the ranger's pets or the revenant's legends, then a count and u16 for each kind of
//   weapon, and a count and u32 for each weapon skill variant.

import { hasSpec, isLandOnly, isTwoHanded, UNTAMED, viewOf, type Build, type Profession, type WeaponSet } from './game.ts'

const BUILD = 0x0d
const LENGTH = 44

/** Weapons go by the palette of their skills, which is the same in every profession. */
const WEAPONS: Record<string, number> = {
  Axe: 5, Longbow: 35, Dagger: 47, Focus: 49, Greatsword: 50, Hammer: 51, Mace: 53, Pistol: 54, Rifle: 85, Scepter: 86,
  Shield: 87, Staff: 89, Sword: 90, Torch: 102, Warhorn: 103, Shortbow: 107, Trident: 258, Spear: 265, Speargun: 293,
}

/** A revenant's skills have fixed places, whatever the legend. */
const LEGEND_SKILLS = [4572, 4614, 4651, 4564, 4554]

export interface BuildCode {
  /** The number that the data gives to each profession. */
  profession: number
  /** The trait of each tier goes from 1 to 3, and 0 is none. */
  specs: { id: number; choices: number[] }[]
  /** Palette IDs of healing, utilities and elite. */
  land: number[]
  water: number[]
  /** Pets or legends: two on land, two underwater. */
  companions: number[]
  weapons: number[]
  /** The skills picked in place of the usual ones, by their own ID. */
  versions: number[]
}

/** Nothing if there is no build code in the text. In brackets it can have anything around, as in a video's description. */
export function readCode(text: string): BuildCode | undefined {
  const [, code] = /\[&(DQ[A-Za-z0-9+/]+=*)\]/.exec(text) ?? /^\s*\[?&?([A-Za-z0-9+/]+=*)\]?\s*$/.exec(text) ?? []
  if (!code) return undefined
  let bytes: Uint8Array
  try {
    bytes = Uint8Array.from(atob(code), (c) => c.charCodeAt(0))
  } catch {
    return undefined
  }
  if (bytes.length < LENGTH || bytes[0] !== BUILD) return undefined
  const view = new DataView(bytes.buffer)
  const skills = (first: number) => [0, 1, 2, 3, 4].map((i) => view.getUint16(first + i * 4, true))
  const count = Math.max(0, Math.min(bytes[LENGTH] ?? 0, Math.floor((bytes.length - LENGTH - 1) / 2)))
  const after = LENGTH + 1 + count * 2
  const picked = Math.max(0, Math.min(bytes[after] ?? 0, Math.floor((bytes.length - after - 1) / 4)))
  return {
    profession: bytes[1],
    specs: [2, 4, 6].map((i) => ({ id: bytes[i], choices: [0, 2, 4].map((shift) => (bytes[i + 1] >> shift) & 3) })),
    land: skills(8),
    water: skills(10),
    companions: [...bytes.slice(28, 32)],
    weapons: Array.from({ length: count }, (_, i) => view.getUint16(LENGTH + 1 + i * 2, true)),
    versions: Array.from({ length: picked }, (_, i) => view.getUint32(after + 1 + i * 4, true)),
  }
}

export function writeCode({ profession, specs, land, water, companions, weapons, versions }: BuildCode, revenant = false): string {
  const bytes = new Uint8Array(LENGTH + (weapons.length ? 2 + weapons.length * 2 + versions.length * 4 : 0))
  const view = new DataView(bytes.buffer)
  bytes[0] = BUILD
  bytes[1] = profession
  specs.forEach(({ id, choices }, i) => {
    bytes[2 + i * 2] = id
    bytes[3 + i * 2] = choices.reduce((all, choice, tier) => all | (choice << (tier * 2)), 0)
  })
  land.forEach((id, i) => view.setUint16(8 + i * 4, id, true))
  water.forEach((id, i) => view.setUint16(10 + i * 4, id, true))
  bytes.set(companions, 28)
  if (revenant) {
    // The utilities of the legend that isn't in use, in their usual order.
    [companions[1], companions[3]].forEach((legend, place) => {
      if (legend) LEGEND_SKILLS.slice(1, 4).forEach((id, i) => view.setUint16(32 + place * 6 + i * 2, id, true))
    })
  }
  if (weapons.length) {
    bytes[LENGTH] = weapons.length
    weapons.forEach((id, i) => view.setUint16(LENGTH + 1 + i * 2, id, true))
    const after = LENGTH + 1 + weapons.length * 2
    bytes[after] = versions.length
    versions.forEach((id, i) => view.setUint32(after + 1 + i * 4, id, true))
  }
  return `[&${btoa(String.fromCharCode(...bytes))}]`
}

/** The game only takes the code with a character of this profession. */
export function toCode(profession: Profession, build: Build): string {
  const places = new Map<number, number>()
  for (const [place, skill] of profession.palette) if (!places.has(skill)) places.set(skill, place)
  const revenant = profession.legends.length > 0
  const legend = (id: string | null) => profession.legends.find((l) => l.id === id)?.code ?? 0
  const views = [build, viewOf(build, true)]
  const [land, water] = views.map(({ skills, legends }) => (revenant
    ? LEGEND_SKILLS.map((id) => (legends[0] ? id : 0))
    : skills.map((id) => places.get(id ?? 0) ?? 0)))
  return writeCode({
    profession: profession.code,
    specs: build.specs.map((line) => {
      const majors = line ? profession.specializations.get(line.id)!.major_traits : []
      return { id: line?.id ?? 0, choices: (line?.traits ?? []).map((t) => (t === null ? 0 : (majors.indexOf(t) % 3) + 1)) }
    }),
    land,
    water,
    companions: views.flatMap(({ legends, pets }) => (revenant ? legends.map(legend) : pets.map((id) => id ?? 0))),
    versions: build.weapons.some((w) => w.main === 'Hammer') && !hasSpec(build, UNTAMED) ? build.versions : [],
    weapons: [...new Set(build.weapons.flatMap(({ main, off }) => [main, off]).flatMap((id) => (id ? WEAPONS[id] : [])))],
  }, revenant)
}

/**
 * What the code says, still to be checked with `restore`. What it can't say stays as it is in `current`:
 * gear, race, underwater weapons and, in codes from before they had them, the weapons.
 */
export function fromCode(profession: Profession, code: BuildCode, current: Build): unknown {
  const skillAt = new Map(profession.palette)
  const revenant = profession.legends.length > 0
  const loadout = (skills: number[], companions: number[]) => (revenant
    ? { legends: companions.map((id) => profession.legends.find((l) => l.code === id)?.id ?? null) }
    : { skills: skills.map((id) => skillAt.get(id) ?? null), pets: companions })
  return {
    ...current,
    specs: code.specs.map(({ id, choices }) => {
      const spec = profession.specializations.get(id)
      return spec ? { id, traits: choices.map((n, tier) => (n ? spec.major_traits[tier * 3 + n - 1] : null)) } : null
    }),
    ...loadout(code.land, code.companions.slice(0, 2)),
    water: { ...current.water, ...loadout(code.water, code.companions.slice(2)) },
    weapons: intoSets(profession, code.weapons) ?? current.weapons,
    versions: code.weapons.includes(WEAPONS.Hammer) ? code.versions : current.versions,
  }
}

/** The code lists each kind once, first those of the first set: they go wherever they fit in that order. */
function intoSets(profession: Profession, codes: number[]): Build['weapons'] | undefined {
  const sets: Build['weapons'] = [{ main: null, off: null }, { main: null, off: null }]
  let found = false
  for (const code of codes) {
    const id = Object.keys(WEAPONS).find((w) => WEAPONS[w] === code)
    const weapon = id && profession.weapons[id]
    if (!weapon || !weapon.skills.some((s) => isLandOnly(profession.skills.get(s.id)!))) continue
    const flags = weapon.flags as string[]
    const fits = ({ main, off }: WeaponSet): keyof WeaponSet | undefined => {
      if (!main && !off && isTwoHanded(profession, id)) return 'main'
      if (!main && !off && flags.includes('Mainhand')) return 'main'
      if (!off && !isTwoHanded(profession, main) && flags.includes('Offhand')) return 'off'
    }
    const set = sets.find(fits)
    if (!set) continue
    set[fits(set)!] = id
    found = true
  }
  return found ? sets : undefined
}
