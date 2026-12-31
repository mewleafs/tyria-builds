// What a build gives besides the twelve boons, the gear that gives boons, and what makes a boon last longer or do
// more. No interface code here.

import type { Fact } from '../scripts/data/types.ts'
import { say, type Pair } from './i18n.ts'
import { BOON_ICONS, CONDITION_ICONS } from './icons.ts'
import type { Mode } from './modes.ts'
import type { Event } from './triggers.ts'
import { boon as boonName, boonId, condition as conditionName, finder } from './words.ts'

// Special effects. Every timed effect of the data that isn't a boon or a condition counts as one, known by its own
// name in the language in use, except these.

const file = (path: string) => `https://render.guildwars2.com/file/${path}.png`

/** The ones that the code has to know, by their English name: gear and combos give them too. Texts from the data. */
export const SHARED: Record<string, { name: Pair; icon: string; description: Pair }> = {
  Stealth: {
    name: ['Sigilo', 'Stealth'], icon: file('3BD4670638470439F3325B444FAF7D5FA620CCE5/62777'),
    description: ['Invisible. Termina si causas daño.', 'Currently invisible. Ends if you deal damage.'],
  },
  Superspeed: {
    name: ['Supervelocidad', 'Superspeed'], icon: file('E04392C3D8ED985125973AEB99D8460C483263F9/103458'),
    description: ['La velocidad de movimiento aumenta enormemente. Duración máxima: 10\u00a0segundos.', 'Movement speed is greatly increased. Maximum duration: 10s'],
  },
  'Fire Aura': {
    name: ['Aura de fuego', 'Fire Aura'], icon: file('2E7050E44690AFE0A396FA0DAD526699392743F3/2261521'),
    description: [
      'Un escudo de llamas te envuelve y quema a los enemigos; te otorga poder cada vez que recibes un golpe (recarga de 1 segundo por atacante).',
      'Enveloped in a fiery shield that burns foes, grants might each time you are struck (1-second cooldown per attacker).',
    ],
  },
  'Frost Aura': {
    name: ['Aura de escarcha', 'Frost Aura'], icon: file('719B80E35C276D68EF0AABB79126CF4CD42E3AF6/2261522'),
    description: [
      'Congela a los enemigos que te golpean (solo una vez por segundo y por atacante). El daño recibido se reduce en un 10\u00a0%.',
      'Chill foes that strike you (only once per second for each attacker); incoming damage is reduced by 10%.',
    ],
  },
  'Shocking Aura': {
    name: ['Aura de electrodescarga', 'Shocking Aura'], icon: file('79F60BF40AB3F306E7367CF3479A4163F76F3944/2261527'),
    description: [
      'Aturde a los enemigos atacantes cercanos con una descarga eléctrica (solo una vez cada 2 segundos por atacante).',
      'Stun nearby attacking foes with an electric shock (only once per 2 seconds for each attacker).',
    ],
  },
  'Magnetic Aura': {
    name: ['Aura magnética', 'Magnetic Aura'], icon: file('33D27C7FE0017F70749DE84576F56F381DDF0C30/2261524'),
    description: ['Refleja los proyectiles con energía magnética.', 'Reflect projectiles with magnetic energy.'],
  },
  'Light Aura': {
    name: ['Aura de luz', 'Light Aura'], icon: file('62405ED2322E80A4A95663BA6C6804DB0962E6B0/867451'),
    description: [
      'Cuando te golpean, ganas resolución. Se reduce el daño de condición recibido un 10\u00a0%. <c=@reminder>(Recarga: un\u00a0segundo)</c>',
      'When struck, you gain resolution. Incoming condition damage is reduced by 10%. <c=@reminder>(Cooldown: 1 Second )</c>',
    ],
  },
  'Dark Aura': {
    name: ['Aura oscura', 'Dark Aura'], icon: file('9471B12401BB04730A0614E277FEFD6AE43C5251/2261519'),
    description: [
      'Te rodeas de un aura oscura que reduce el daño de condición recibido y causas tormento cada vez que te golpean (1 s de recarga por atacante).',
      'Surrounded by a dark aura that reduces incoming condition damage and causes torment each time you are struck (1-second cooldown per attacker).',
    ],
  },
  'Chaos Aura': {
    name: ['Aura del caos', 'Chaos Aura'], icon: file('FEF378D8A91D0523A04A380ED0547F0BF944A967/2261518'),
    description: [
      'Te otorgas bendiciones aleatorias y a tu enemigo condiciones aleatorias cuando te golpean.',
      'Give yourself random boons and your foe random conditions whenever you are struck.',
    ],
  },
}

/** A better version of another effect, which a trait puts in its place. */
const BETTER: [better: Pair, plain: Pair][] = [
  [["Fervor de Kalla mejorado", "Improved Kalla's Fervor"], ['Fervor de Kalla', "Kalla's Fervor"]],
]

/** Conditions and control, what foes suffer, marks that only say that a skill can be used, and other forms. */
export const NOT_EFFECTS: Pair[] = [
  ['Hemorragia', 'Bleeding'], ['Quemadura', 'Burning'], ['Confusión', 'Confusion'], ['Envenenado', 'Poisoned'], ['Tormento', 'Torment'],
  ['Cegado', 'Blinded'], ['Congelado', 'Chilled'], ['Incapacitado', 'Crippled'], ['Miedo', 'Fear'], ['Inmóvil', 'Immobile'],
  ['Lentitud', 'Slow'], ['Provocación', 'Taunt'], ['Vulnerabilidad', 'Vulnerability'], ['Debilidad', 'Weakness'], ['Atontar', 'Daze'],
  ['Aturdir', 'Stun'], ['Desvelado', 'Revealed'], ['¡Ardor preparado!', 'Fired Up!'], ['Espectro macabro', 'Grim Specter'],
  ['Merodear', 'Prowl'], ['Enraizar', 'Take Root'], ['Frenesí devorador', 'Feeding Frenzy'], ['Tornado', 'Tornado'],
  ['Violencia', 'Rampage'], ['Forma de liche', 'Lich Form'], ['Estallido de misiles listo', 'Rocket Burst Ready'], ['Mutado', 'Morphed'],
  ['Cargas de pararrayos', 'Lightning Rod Charges'], ['Focalización', 'Focusing'], ['Desterrado', 'Banished'],
  ['Hoja vinculante', 'Binding Blade'], ['Justicia', 'Justice'], ['Avance atrevido', 'Daring Advance'], ['Reposo', 'Repose'],
  ['Bomba de relojería', 'Time Bomb'], ['Contraataque listo', 'Counter Ready'], ['Compromiso forzado', 'Forced Engagement'],
  ['Marca calcinante', 'Igniting Brand'], ['Repetidor', 'Repeater'], ['Lanza con garfio', 'Hooked Spear'], ['Golpe de palma', 'Palm Strike'],
  ['Avance de la muerte', "Death's Advance"], ['Bomba skritt inestable', 'Unstable Skritt Bomb'], ['Agotamiento', 'Exhaustion'],
  ['Desencanto', 'Disenchantment'], ['Fulgor', 'Fulgor'], ['Extirpación', 'Extirpation'],
  ['Laúd tocando', 'Lute Playing'], ['Flauta tocando', 'Flute Playing'], ['Arpa tocando', 'Harp Playing'], ['Tambor tocando', 'Drum Playing'],
]

/** Effects with the name of a skill or trait that other ones give too, so they say something by themselves. */
export const NAMED_ALIKE: Pair[] = [
  ['Distorsión', 'Distortion'], ['Capa quimérica', 'Mirage Cloak'], ['Potencia berserker', "Berserker's Power"],
  ['Potenciación elemental', 'Elemental Empowerment'],
]

/** The own effect of a skill or trait that, in one language, isn't called quite the same. */
export const NAMED_APART: Pair[] = [
  ['Postura berserker', "Berserker's Stance"], ['Pies ligeros', 'Light on Your Feet'], ['Precursor de la muerte', 'Forerunner of Death'],
]

const sharedId = finder(Object.fromEntries(Object.entries(SHARED).map(([id, { name }]) => [id, name])))
const lower = (name: string) => name.toLowerCase()
const hidden = new Set(NOT_EFFECTS.flat().map(lower))
const plain = new Map(BETTER.flatMap(([better, normal]) => better.map((name, i) => [lower(name), normal[i]] as const)))

/** Whether a fact is the better version of another effect. */
export const isBetter = ({ status }: Fact) => plain.has(lower(String(status)))

/** What a fact gives for a time: a boon or a special effect. */
export function gainId({ type, status, duration }: Fact): string | undefined {
  if (!['Buff', 'PrefixedBuff'].includes(type!) || !status || !(Number(duration) > 0)) return undefined
  const name = String(status)
  if (hidden.has(lower(name))) return undefined
  return boonId(name) ?? sharedId(name) ?? plain.get(lower(name)) ?? name
}

const bare = (name: string) => lower(name).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const alike = new Set(NAMED_ALIKE.flat().map(bare))

/**
 * The effects that are only what one skill or trait does, under its own name, such as Flame Wheel. They say nothing
 * that its details don't, so they aren't in the list of the build.
 */
export function ownEffects(records: Iterable<{ name: string; facts?: Fact[]; traited_facts?: Fact[] }>): Set<string> {
  const own = new Set(NAMED_APART.flat())
  for (const { name, facts = [], traited_facts = [] } of records) {
    for (const fact of [...facts, ...traited_facts]) {
      const id = gainId(fact)
      if (id && !SHARED[id] && !boonId(id) && bare(id) === bare(name) && !alike.has(bare(id))) own.add(id)
    }
  }
  return own
}

// Gear

/** [stacks, seconds] everywhere, or in PvE, PvP and WvW. */
type Given = [number, number] | [pve: [number, number], pvp: [number, number], wvw: [number, number]]
/** Seconds, everywhere or in PvE, PvP and WvW. */
type Every = number | [number, number, number]

export interface GearGift {
  gives: Record<string, Given>
  cooldown?: Every
  /** Nobody of yours, for conditions. */
  who?: 'self' | 'group'
  /** The percentage of times that it happens, when it isn't every time. */
  chance?: number
  /** What happens to trigger it. Without this, it needs something of the build (`GEAR_NEEDS` in src/boons.ts). */
  on?: Event[]
}

const inModes = (pve: [number, number], pvp: [number, number], wvw = pvp): Given => [pve, pvp, wvw]

/** Relics that give boons or effects by themselves. Their numbers come from the English wiki, read on 2026-12-28. */
export const RELICS: Record<number, GearGift> = {
  100063: { gives: { 'Shocking Aura': [1, 4] }, cooldown: 30, who: 'self' }, // Surging
  100385: { gives: { Stability: inModes([2, 4], [2, 3], [2, 4]) }, cooldown: 20, who: 'self' }, // Centaur
  100388: { gives: { Resistance: [1, 2] }, who: 'group' }, // Astral Ward
  100435: { gives: { Protection: [1, 6], 'Magnetic Aura': [1, 4] }, cooldown: 30, who: 'group' }, // Earth
  100450: { gives: { Quickness: inModes([1, 4], [1, 2], [1, 4]) }, who: 'self' }, // Chronomancer
  100455: { gives: { Protection: [1, 4], Regeneration: [1, 4], Resolution: [1, 4] }, cooldown: 15, who: 'self' }, // Durability
  100614: { gives: { Vigor: inModes([1, 5], [1, 3], [1, 5]) }, cooldown: [1, 3, 1], who: 'self', on: ['evade'] }, // Evasion
  100694: { gives: { Superspeed: [1, 2] }, cooldown: 5, who: 'group' }, // Unseen Invasion
  100752: { gives: { Superspeed: inModes([1, 4], [1, 3], [1, 4]), Might: [5, 6], Fury: [1, 5] }, cooldown: 30, who: 'group' }, // Pack
  100794: { gives: { Resistance: [1, 2.5] }, cooldown: 10, who: 'self' }, // Resistance
  100893: { gives: { Protection: [1, 1], Resolution: [1, 1] }, cooldown: 30, who: 'group' }, // Zephyrite, each second
  101116: { gives: { Swiftness: [1, 10] }, cooldown: 10, who: 'group' }, // Febe
  101139: { gives: { Might: inModes([3, 9], [1, 8]), Fury: inModes([1, 5], [1, 3]) }, cooldown: 1, who: 'group' }, // Midnight King
  101767: { gives: { Might: inModes([8, 10], [6, 8], [6, 10]) }, cooldown: 10, who: 'self' }, // Twin Generals
  103015: { gives: { Alacrity: inModes([1, 4], [1, 1]), Regeneration: inModes([1, 4], [1, 2], [1, 3]) }, who: 'self', on: ['dodge'] }, // Rivers
  103984: { gives: { 'Frost Aura': [1, 4], 'Light Aura': [1, 4] }, cooldown: 20, who: 'self' }, // Reunification
  104256: { gives: { Might: inModes([8, 10], [6, 8]), Fury: inModes([1, 10], [1, 5]) }, cooldown: 20, who: 'group' }, // Altruism
  104501: { gives: { 'Fire Aura': [1, 4] }, cooldown: 20, who: 'self' }, // Fire
  104733: { gives: { Protection: [1, 3] }, who: 'self' }, // Phenom
  104994: { gives: { Might: [1, 8] }, cooldown: 1, who: 'self' }, // Mistburn
  106221: { gives: { Quickness: inModes([1, 5], [1, 1.5]) }, cooldown: [1, 5, 1], who: 'self' }, // Pirate Queen
  109267: { gives: { Protection: inModes([1, 4], [1, 3]) }, who: 'self' }, // Sacred Grounds
  109998: { gives: { Superspeed: inModes([1, 3], [1, 2.5]), Might: [2, 10], Swiftness: [1, 10] }, who: 'group' }, // Tyrian Hero
}

/**
 * Sigils, from their own texts; those of PvP are items of their own. The wiki says how much might two of those give.
 * Left out: the ones that steal boons or give one at random.
 */
export const SIGILS: Record<number, GearGift> = {
  24561: { gives: { Quickness: [1, 3] }, cooldown: 20, who: 'self', on: ['crit'] }, // Rage
  24562: { gives: { Might: [1, 10] }, cooldown: 1, who: 'self', on: ['crit'] }, // Strength
  24589: { gives: { Swiftness: [1, 20] }, who: 'self', on: ['kill'] }, // Speed
  24601: { gives: { Might: [5, 12] }, cooldown: 9, who: 'self', on: ['swapTo'] }, // Battle
  24865: { gives: { Quickness: [1, 5] }, cooldown: 20, who: 'self' }, // Celerity
  71130: { gives: { Might: [5, 10] }, cooldown: 3, who: 'self', on: ['interrupt'] }, // Ruthlessness
  72092: { gives: { Swiftness: [1, 5], Quickness: [1, 1] }, cooldown: 9, who: 'self', on: ['swapTo'] }, // Agility
  21155: { gives: { Might: [4, 5] }, cooldown: 9, who: 'self', on: ['swapTo'] }, // Battle, PvP
  81221: { gives: { Might: [5, 3] }, cooldown: 3, who: 'self', on: ['interrupt'] }, // Ruthlessness, PvP
  81222: { gives: { Might: [1, 10] }, cooldown: 2, who: 'self', on: ['hit'] }, // Courage, PvP
}

const onCrit = (chance: number): GearGift => ({ gives: { Might: [1, 5] }, chance, cooldown: 1, who: 'self', on: ['crit'] })
const onKill = (boon: string, seconds: number, chance?: number): GearGift => ({ gives: { [boon]: [1, seconds] }, who: 'self', on: ['kill'], ...(chance && { chance }) })

/**
 * The food that gives boons. Its own text says which, when and how often, and the times come from the English wiki, read on
 * 2026-12-31. The wiki doesn't have the time of 66539 and the five cheesecakes, nor of 8519: they have that of the dishes with
 * the same line.
 */
export const FOOD: Record<number, GearGift> = {
  8519: onKill('Swiftness', 10, 50), // Experimental Remnant
  12470: onKill('Might', 10), 76103: onKill('Might', 10), // Lotus Stirfry, Mushrooms Yakkington
  12471: onKill('Swiftness', 10, 60), 75053: onKill('Swiftness', 10, 60), 79793: onKill('Swiftness', 10, 60), // Seaweed Salad, Scrambled Eggs, Winterberry Seaweed Salad
  12478: onKill('Might', 10), 76388: onKill('Might', 10), // Truffle Sautee, Egg in a Cloud
  12479: { ...onCrit(40), on: ['critByDay'] }, // Ghost Pepper Popper
  12488: { gives: { Might: [1, 5] }, who: 'self', on: ['dodge'] }, // Orrian Truffle and Meat Stew
  48921: { gives: { Might: [3, 20] }, cooldown: 20, who: 'self' }, // Marjory's Experimental Chili
  66536: onCrit(33), 66539: onCrit(33), 68633: onCrit(33), 79776: onCrit(28), // Roasted Cactus, Prickly Pear Sorbet, Golden Dumpling, Winterberry Sorbet
  68632: onKill('Swiftness', 30), // Spring Roll
  79488: { ...onKill('Fury', 15), cooldown: 10 }, // Sweet Curried Mussels
  82642: { gives: { Quickness: [1, 5] }, cooldown: 20, who: 'self', on: ['dismount'] }, // Light-Roasted Coffee
  91729: onCrit(33), 91761: onCrit(33), 91834: onCrit(33), 91835: onCrit(33), 91851: onCrit(33), // Cheesecakes
}

const MODES: Mode[] = ['pve', 'pvp', 'wvw']
const pick = <T,>(value: T | [T, T, T], mode: Mode): T => (Array.isArray(value) && value.length === 3 ? value[MODES.indexOf(mode)] : value as T)

/** The same facts that a trait has, so that everything that reads those works with gear too. */
export function giftFacts({ gives, cooldown }: GearGift, mode: Mode): Fact[] {
  return [
    ...Object.entries(gives).map(([id, given]) => {
      const [stacks, seconds] = pick(given as [number, number], mode)
      return { type: 'Buff', ...factOf(id), apply_count: stacks, duration: seconds }
    }),
    ...(cooldown ? [{ type: 'Recharge', value: pick(cooldown, mode) }] : []),
  ]
}

/** How a boon, a condition or a shared effect is written in a fact. */
export const factOf = (id: string) => (SHARED[id]
  ? { status: say(SHARED[id].name), icon: SHARED[id].icon, description: say(SHARED[id].description) }
  : CONDITION_ICONS[id] ? { status: conditionName(id), icon: CONDITION_ICONS[id] } : { status: boonName(id), icon: BOON_ICONS[id] })

// What the API leaves out

/**
 * The boons, conditions and shared effects of the few records where the API has an empty list, a fact of the type
 * `BuffArray`. From the English wiki, read on 2026-12-28, and the conditions on 2026-12-31. Null in the modes that don't have one.
 */
type Listed = Record<string, Given | [[number, number] | null, [number, number] | null, [number, number] | null]>
const LISTED: Record<number, Listed> = {
  30008: { Swiftness: [1, 10], Superspeed: [1, 2.5] }, // Cyclone
  44612: { Quickness: inModes([1, 6], [1, 4]), Fury: [1, 6], Swiftness: [1, 6] }, // Fervent Stance
  76687: { Might: [2, 8], Fury: [1, 1] }, // Daring Advance
  2330: { Alacrity: [[1, 4], null, null], Might: [null, [1, 8], [1, 8]], Fury: [null, [1, 5], [1, 5]] }, // Resplendent Weaponry
  80210: { Protection: [1, 3], Regeneration: [1, 3], Swiftness: [1, 5], Weakness: [1, 3], Crippled: [1, 3], Confusion: inModes([6, 6], [4, 5]) }, // Detonate Chaos
  76503: { Burning: [[1, 3], [1, 4], [1, 6]], Torment: [[4, 3], [3, 4], [4, 6]], Poisoned: [[1, 3], [1, 4], [1, 6]] }, // Unyielding Impact
  ...Object.fromEntries([76602, 76647].map((id): [number, Listed] => // Innervate Preservation
    [id, { Aegis: [[1, 3], null, null], Resistance: [[1, 4], null, null], Stability: inModes([5, 5], [2, 3]) }])),
  ...Object.fromEntries([77003, 77050].map((id): [number, Listed] => [id, { Might: inModes([8, 10], [4, 8]), Fury: [1, 5] }])), // Innervate Anguish
  919: { Quickness: [1, 5], Fury: [1, 10] }, // Dread
  2194: { Quickness: [[1, 4], [1, 4], null], Fury: [1, 4], Swiftness: [null, null, [1, 4]], Might: [null, null, [3, 8]] }, // Deathly Haste
}

/** The record with the boons that the API leaves out. The places of the other facts stay, because the traits' changes go by them. */
export function withListed<T extends { id: number; facts?: Fact[] }>(record: T, mode: Mode): T {
  const listed = LISTED[record.id]
  const at = record.facts?.findIndex((f) => f.type === 'BuffArray') ?? -1
  if (!listed || at < 0) return record
  const [first, ...rest] = Object.entries(listed).flatMap(([id, given]): Fact[] => {
    const amount = pick(given as [number, number] | null, mode)
    return amount ? [{ type: 'Buff', ...factOf(id), apply_count: amount[0], duration: amount[1] }] : []
  })
  const known = new Set([first, ...rest].map((f) => f.status))
  // The wiki's copy in modes.json already added some of them, at the end.
  const others = record.facts!.filter((f) => !known.has(f.status as string) || f.type !== 'Buff')
  return { ...record, facts: [...others.map((f, i) => (i === at ? first : f)), ...rest] }
}

// What makes them better

/** Traits that make a boon last longer, on top of the boon duration. The percentage is in the trait's facts. */
export const LONGER: Record<number, string> = { 604: 'Resolution', 1779: 'Resolution', 1984: 'Might' }

/**
 * Traits and relics that make a boon do more, besides those that change an attribute (`CONDITIONAL` in src/gear.ts).
 * `percent` is which of the trait's percentages says how much, when one does.
 */
export const STRONGER: Record<string, { trait?: number; relic?: number; percent?: number }[]> = {
  Protection: [
    { trait: 1948, percent: 0 }, { trait: 394, percent: 0 }, { trait: 2086, percent: 0 }, { trait: 860, percent: 0 }, { relic: 110009 },
  ],
  Regeneration: [{ trait: 1059, percent: 0 }, { trait: 1813, percent: 0 }, { trait: 1086, percent: 0 }, { relic: 100442 }],
  Swiftness: [{ trait: 2165, percent: 0 }, { trait: 1234 }, { trait: 2363, percent: -1 }, { relic: 100148 }],
  Alacrity: [{ trait: 1859 }],
  Resistance: [{ trait: 1720 }, { relic: 105585 }],
  Resolution: [{ trait: 1380, percent: 0 }, { relic: 109522 }],
  Quickness: [{ trait: 2085 }],
  Might: [{ relic: 100115 }],
}
