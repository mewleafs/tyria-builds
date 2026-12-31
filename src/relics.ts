// What a relic does in each mode, where it isn't the same in the three. The game's text has no numbers. No interface code here.

import { NOT_EFFECTS, SHARED } from './effects.ts'
import { amountText } from './gain-text.ts'
import { say, t, type Pair } from './i18n.ts'
import type { Mode, RelicFact } from './modes.ts'
import { boon, boonId, number, percent, seconds } from './words.ts'

const MODES: Mode[] = ['pve', 'pvp', 'wvw']

const time = (f: RelicFact) => seconds(f.value)
const plain = (f: RelicFact) => number(f.value)
const share = (f: RelicFact) => percent(f.value)
/** Its damage depends on more than the relic, so this is what it multiplies, for all its hits. */
const times = (f: RelicFact) => `×${number(f.value)}`

/**
 * The wiki's labels that aren't a boon, an effect or a condition. The Spanish is the official one of the same facts of skills and
 * traits. A test lists the labels without words.
 */
const LABELS: Record<string, [name: Pair, text: (f: RelicFact) => string]> = {
  damage: [['Daño', 'Damage'], times],
  recharge: [['Tiempo de recarga', 'Recharge'], time],
  healing: [['Curación', 'Healing'], plain],
  barrier: [['Barrera', 'Barrier'], plain],
  interval: [['Intervalo', 'Interval'], time],
  percent: [['Conviertes el daño en curación', 'Damage to Healing'], share], // Relic of Zakiros, the only one with it
  'damage to healing': [['Conviertes el daño en curación', 'Damage to Healing'], share],
  'damage increase': [['Aumento de daño', 'Damage Increase'], share],
  'bloodstone fervor damage increase': [['Aumento de daño', 'Damage Increase'], share],
  'damage reduced': [['Daño reducido', 'Damage Reduced'], share],
  'healing increase': [['Aumento de curación', 'Healing Increase'], share],
  'critical chance increase': [['Aumento de la probabilidad de daño crítico', 'Critical Chance Increase'], share],
  'movement speed increase': [['Aumento de la velocidad de movimiento', 'Movement Speed Increase'], share],
  'endurance gained': [['Aguante ganado', 'Endurance Gained'], plain],
  'conditions removed': [['Condiciones eliminadas', 'Conditions Removed'], plain],
  'conditions converted to boons': [['Condiciones convertidas en bendiciones', 'Conditions Converted to Boons'], plain],
  'stack threshold': [['Umbral de acumulación', 'Stack Threshold'], plain],
  'life siphon damage': [['Daño de succión de vida', 'Life Siphon Damage'], plain],
  'life siphon healing': [['Curación de succión de vida', 'Life Siphon Healing'], plain],
  'missile reflect duration': [['Duración del reflejo', 'Reflection Duration'], time],
  float: [['Flotar', 'Float'], time],
  'agony of the choir': [['Agonía del coro', 'Agony of the Choir'], time],
  'gain all boons for base duration': [['Todas las bendiciones', 'All boons'], time], // own translation
  'condition damage per stack': [['Daño de condición por acumulación', 'Condition damage per stack'], plain], // own translation
}

/**
 * Where the wiki says the difference only in the text of an effect, read on 2026-12-31. `npm run data` won't refresh these. They
 * take the place of that effect.
 */
const IN_A_TEXT: Record<number, { instead: string; facts: RelicFact[] }> = {
  // Nourys: the other facts already say it.
  101191: { instead: 'nourys s hunger', facts: [] },
  104424: { instead: 'relic of thorns', facts: [
    { label: 'condition damage per stack', modes: ['pve'], value: 30 }, { label: 'condition damage per stack', modes: ['pvp', 'wvw'], value: 50 },
  ] },
  // Visionary
  110152: { instead: 'vloxx s vision', facts: [{ label: 'damage increase', modes: ['pve'], value: 10 }, { label: 'damage increase', modes: ['pvp', 'wvw'], value: 15 }] },
}

/** The name of a boon, an effect or a condition. */
function statusName(label: string): string | undefined {
  const id = boonId(label)
  if (id) return boon(id)
  const known = [...Object.values(SHARED).map(({ name }) => name), ...NOT_EFFECTS].find(([, en]) => en.toLowerCase() === label)
  return known && say(known)
}

export interface RelicRow {
  name: string
  /** Nothing where the wiki doesn't give the mode a number. */
  by: Partial<Record<Mode, string>>
}

/** What changes between modes, a row for each number. */
export function relicRows(id: number, facts: RelicFact[]): RelicRow[] {
  const { instead, facts: more } = IN_A_TEXT[id] ?? { instead: '', facts: [] }
  const rows: (RelicRow & { label: string })[] = []
  for (const fact of [...facts.filter((f) => f.label !== instead), ...more]) {
    const [name, text] = LABELS[fact.label] ?? []
    const value = text ? text(fact) : amountText({ stacks: fact.count ?? 1, seconds: fact.value })
    // The Relic of the Twin Generals gives might twice: at once, and for each foe that it hits.
    const again = rows.some((r) => r.label === fact.label)
    let row = rows.find((r) => r.label === fact.label && fact.modes.every((m) => r.by[m] === undefined))
    if (!row) {
      const own = name ? say(name) : statusName(fact.label) ?? fact.label
      rows.push(row = { label: fact.label, name: again ? t(`${own} por golpe`, `${own} per hit`) : own, by: {} })
    }
    for (const mode of fact.modes) row.by[mode] = value
  }
  return rows.map(({ name, by }) => ({ name, by: Object.fromEntries(MODES.flatMap((m) => (by[m] === undefined ? [] : [[m, by[m]]]))) }))
}
