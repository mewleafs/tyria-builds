// What some traits give only at times that neither a boon nor a form tells, such as with some health or against burning foes.
// Each one is turned on by hand, beside the attributes. No interface code here.

import type { Pair } from './i18n.ts'
import type { Attribute } from './gear.ts'
import type { Mode } from './modes.ts'

/** One value everywhere, or one for PvE, PvP and WvW. */
type Every<T> = T | { pve: T; pvp: T; wvw: T }
const modes = <T,>(pve: T, pvp: T, wvw = pvp): Every<T> => ({ pve, pvp, wvw })

interface Rule {
  when: Every<Pair>
  /** What several traits share, such as berserk mode: they go on together. Without it, the trait's own ID. */
  state?: string
  /** Only one of these at a time, such as each part of the health. */
  one?: true
  add?: Partial<Record<Attribute, Every<number>>>
  critChance?: Every<number>
  /** Percentage of every attribute. */
  all?: Every<number>
  /** Percentage of maximum health. */
  health?: Every<number>
  /** Percentage that conditions last longer. */
  conditionDuration?: Every<number>
  /** The trait's conversions once more. */
  again?: true
  /** What the trait gives for each legend, once more. */
  legends?: true
  /** It comes as an effect with a name of its own, which conversions don't read. */
  effect?: true
}

export interface Situation extends Omit<Rule, 'when' | 'state' | 'add' | 'critChance' | 'all' | 'health' | 'conditionDuration'> {
  trait: number
  /** What is on or off. */
  key: string
  when: Pair
  add: Partial<Record<Attribute, number>>
  critChance: number
  all: number
  health: number
  conditionDuration: number
}

const BERSERK = { state: 'berserk', when: ['En modo cólera', 'In berserk mode'] as Pair }
const CARAPACE = { state: 'carapace', when: ['Con 30 acumulaciones de caparazón', 'With 30 stacks of carapace'] as Pair, effect: true as const }
const EMPOWERED = { state: 'empowered', when: ['Con 10 acumulaciones de Potenciación elemental', 'With 10 stacks of Elemental Empowerment'] as Pair }
const EVOLVED = { state: 'evolved', when: ['Al evolucionar', 'After you evolve'] as Pair }
const over = (health: number): Pair => [`Con más del ${health}\u00A0% de salud`, `Above ${health}% health`]
const under = (health: number): Pair => [`Con menos del ${health}\u00A0% de salud`, `Below ${health}% health`]

/**
 * What stacks counts with all its stacks. The numbers come from the game's data where it has them, and from the English wiki,
 * read on 2026-12-31. `npm run data` won't refresh them. Bonuses to the damage itself aren't attributes, so they aren't here.
 */
export const SITUATIONS: Record<number, Rule[]> = {
  // Elementalist
  263: [{ when: ['Tras una habilidad arcana', 'After an arcane skill'], add: { CritDamage: 150 }, effect: true }],
  1503: [{ when: ['Al sintonizar con aire', 'After you attune to air'], add: { CritDamage: 250 }, effect: true }],
  2177: [{ when: ['Contra enemigos con debilidad', 'Against weakened foes'], critChance: modes(20, 15) }],
  2250: [{ ...EMPOWERED, all: 10 }],
  2241: [{ ...EMPOWERED, all: 10 }],
  // Engineer
  1541: [{ when: ['Tras Entrada explosiva', 'After Explosive Entrance'], critChance: 10 }],
  1892: [{ when: ['Con 10 acumulaciones de Carácter explosivo', 'With 10 stacks of Explosive Temper'], add: { CritDamage: 200 }, effect: true }],
  1914: [{ when: ['Con el enemigo a menos de 450', 'With the foe within 450'], critChance: modes(15, 15, 10) }],
  2377: [{ ...EVOLVED, all: 10 }],
  2334: [{ ...EVOLVED, all: modes(5, 2) }],
  // Guardian
  568: [{ when: ['Contra enemigos con quemadura', 'Against burning foes'], critChance: 10 }],
  // Mesmer
  708: [{ when: ['Con 10 acumulaciones de Elegancia de esgrimista', "With 10 stacks of Fencer's Finesse"], add: { CritDamage: 150 }, effect: true }],
  2353: [{ when: ['Con los cuatro instrumentos sonando', 'With the four instruments playing'], all: modes(16, 10, 16) }],
  // Necromancer
  810: [{ when: ['Con cinco condiciones distintas en el enemigo', 'With five different conditions on the foe'], critChance: modes(20, 15) }],
  856: [{ ...CARAPACE, add: { Toughness: modes(600, 300, 600) } }],
  855: [{ ...CARAPACE, add: { Power: 300, ConditionDamage: 300 } }],
  1931: [
    { one: true, when: over(75), add: { Healing: modes(150, 50, 150) } },
    { one: true, when: under(75), add: { Healing: modes(300, 100, 300) } },
    { one: true, when: under(50), add: { Healing: modes(450, 150, 450) } },
  ],
  2031: [{ when: ['Con 25 acumulaciones de vulnerabilidad en el enemigo', 'With 25 stacks of vulnerability on the foe'], critChance: 50 }],
  2121: [{ when: ['Con una sombra activa', 'With an active shade'], add: { BoonDuration: modes(225, 150), ConditionDuration: modes(225, 150) } }],
  2183: [{ when: ['Con 25 acumulaciones de plaga', 'With 25 stacks of blight'], health: modes(-25, -25, -37.5) }],
  // Ranger
  1011: [{ when: ['Con el golpe de apertura', 'With your opening strike'], critChance: 100 }],
  1068: [{ when: ['Tras golpear por la espalda o por un lado', 'After striking from behind or the side'], critChance: 10 }],
  2056: [{ when: ['Tras entrar en avatar celestial o salir de él', 'After entering or leaving Celestial Avatar'], conditionDuration: 10 }],
  // Revenant
  2142: [{ when: ['Con el aguante al máximo', 'At full endurance'], critChance: 33 }],
  2331: [{ when: ['Con Sabiduría cósmica activa', 'With Cosmic Wisdom active'], legends: true }],
  // Thief
  1215: [{ when: ['En sigilo', 'While stealthed'], critChance: 100 }],
  1268: [{ when: ['Tras golpear por la espalda o por un lado', 'After striking from behind or the side'], critChance: 7 }],
  1281: [{ when: modes(over(50), over(90)), critChance: 5 }],
  1704: [{ when: ['Desvelado', 'While revealed'], add: { Power: modes(120, 150) } }],
  // Warrior
  1315: [
    { one: true, when: ['Contra enemigos en actitud desafiante', 'Against defiant foes'], critChance: 25 },
    { one: true, when: ['Contra enemigos inhabilitados', 'Against disabled foes'], critChance: 50 },
  ],
  1336: [{ when: ['Tras una habilidad de estallido', 'After a burst skill'], critChance: 100, add: { CritDamage: 250 }, effect: true }],
  1343: [{ when: ['Contra enemigos con hemorragia', 'Against bleeding foes'], critChance: modes(5, 10) }],
  1344: [{ when: ['Tras usar cinco sellos', 'After using five signets'], add: { CritDamage: 500 }, effect: true }],
  1346: [{ when: ['Con 25 acumulaciones de Furor', 'With 25 stacks of Furious Surge'], add: { ConditionDamage: modes(375, 250) }, effect: true }],
  2011: [{ ...BERSERK, again: true }],
  2046: [{ ...BERSERK, add: { Power: 300, ConditionDamage: modes(150, 300) } }],
  2049: [{ ...BERSERK, critChance: modes(15, 15, 5) }],
  2236: [{ when: ['Tras golpear con una explosión', 'After hitting with an explosion'], add: { CritDamage: 250 }, effect: true }],
}

const inMode = <T,>(value: Every<T>, mode: Mode): T =>
  (value !== null && typeof value === 'object' && 'pve' in value ? value[mode] : value as T)

/** The situations that change something with these traits. */
export const situationsOf = (traits: number[], mode: Mode): Situation[] => traits.flatMap((trait) =>
  (SITUATIONS[trait] ?? []).map(({ when, state, one, add = {}, critChance = 0, all = 0, health = 0, conditionDuration = 0, ...rest }, i) => ({
    ...rest,
    ...(one && { one }),
    trait,
    key: state ?? (one ? `${trait}.${i}` : String(trait)),
    when: inMode(when, mode),
    add: Object.fromEntries(Object.entries(add).map(([a, value]) => [a, inMode(value, mode)])),
    critChance: inMode(critChance, mode), all: inMode(all, mode), health: inMode(health, mode), conditionDuration: inMode(conditionDuration, mode),
  })))

/** Turns one on or off. Of the ones that can't go together, the last one stays. */
export function toggleSituation(on: string[], key: string): string[] {
  if (on.includes(key)) return on.filter((k) => k !== key)
  const [trait, part] = key.split('.')
  return [...on.filter((k) => !part || k.split('.')[0] !== trait), key]
}
