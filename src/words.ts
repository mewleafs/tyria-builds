// Interface words for things the API only gives as codes. Weapons and attributes use the names
// that the game's own items and texts use in Spanish.

import type { Fact } from '../scripts/data/types.ts'

export const WEAPONS: Record<string, string> = {
  Axe: 'Hacha', Dagger: 'Daga', Focus: 'Foco', Greatsword: 'Mandoble', Hammer: 'Martillo',
  Longbow: 'Arco largo', Mace: 'Maza', Pistol: 'Pistola', Rifle: 'Rifle', Scepter: 'Cetro',
  Shield: 'Escudo', Shortbow: 'Arco corto', Spear: 'Lanza', Staff: 'Báculo', Sword: 'Espada',
  Speargun: 'Cañón de arpón', Torch: 'Antorcha', Trident: 'Tridente', Warhorn: 'Cuerno de guerra',
}

/** Needed before the profession's data, which has the same names, is there. */
export const RACES: Record<string, string> = { Asura: 'Asura', Charr: 'Charr', Human: 'Humano', Norn: 'Norn', Sylvari: 'Sylvari' }

export const ATTUNEMENTS: Record<string, string> = { Fire: 'Fuego', Water: 'Agua', Air: 'Aire', Earth: 'Tierra' }

export const ATTRIBUTES: Record<string, string> = {
  Power: 'Potencia', Precision: 'Precisión', Toughness: 'Dureza', Vitality: 'Vitalidad',
  CritDamage: 'Ferocidad', ConditionDamage: 'Daño de condición', ConditionDuration: 'Pericia',
  BoonDuration: 'Concentración', Healing: 'Poder de curación',
}

// The API gives combos only as codes. Wording from its own texts ("Campo de combo: relámpago",
// "remates de rotación") and, for the rest, from the Spanish wiki's skill tooltips.
const FIELDS: Record<string, string> = {
  Fire: 'fuego', Ice: 'hielo', Light: 'luz', Lightning: 'relámpago', Water: 'agua', Smoke: 'humo',
  Dark: 'oscuridad', Poison: 'veneno', Ethereal: 'etéreo',
}

const FINISHERS: Record<string, string> = {
  Leap: 'salto', Blast: 'descarga', Projectile: 'proyectil físico', Whirl: 'rotación',
}

const number = (value: unknown) => Number(value).toLocaleString('es', { maximumFractionDigits: 2 })

/** Attributes, with the thousands apart even below 10 000. */
export const points = (n: number) => n.toLocaleString('es', { useGrouping: 'always' } as Intl.NumberFormatOptions)

export const percent = (n: number) => `${n.toLocaleString('es', { maximumFractionDigits: 2 })} %`

const list = new Intl.ListFormat('es')

/** "+750 de potencia y daño de condición" */
export function gainText(gained: Partial<Record<string, number>>, critChance = 0): string {
  const byValue = new Map<number, string[]>()
  for (const [a, value] of Object.entries(gained)) byValue.set(value!, [...(byValue.get(value!) ?? []), ATTRIBUTES[a].toLowerCase()])
  return list.format([
    ...[...byValue].map(([value, names]) => `${value < 0 ? '' : '+'}${points(value)} de ${list.format(names)}`),
    ...(critChance ? [`+${percent(critChance)} de prob. de crítico`] : []),
  ])
}

/**
 * One line of a tooltip, such as "Vulnerabilidad ×5 (8 s)". Null when there is nothing to say.
 * `damage` is what a damage fact does right now, if it can be told.
 */
export function describeFact(fact: Fact, damage?: number): string | null {
  const label = fact.text ?? (fact.target ? ATTRIBUTES[fact.target as string] : undefined)
  const withValue = (value: string) => (label ? `${label}: ${value}` : value)
  switch (fact.type) {
    case 'Buff':
    case 'PrefixedBuff': {
      if (!fact.status) return null
      const stacks = Number(fact.apply_count) > 1 ? ` ×${fact.apply_count}` : ''
      const time = fact.duration ? ` (${number(fact.duration)} s)` : ''
      return `${fact.status}${stacks}${time}`
    }
    case 'Damage': {
      const hits = Number(fact.hit_count) > 1 ? `${fact.hit_count} × ` : ''
      if (damage !== undefined) return withValue(`${number(damage)}${hits && ` (${fact.hit_count} golpes)`}`)
      return withValue(`${hits}${number(fact.dmg_multiplier)}`)
    }
    case 'AttributeAdjust':
      return fact.value === undefined ? label ?? null : withValue(`${Number(fact.value) > 0 ? '+' : ''}${number(fact.value)}`)
    case 'BuffConversion':
      return `${number(fact.percent)} % de ${ATTRIBUTES[fact.source as string]} pasa a ${ATTRIBUTES[fact.target as string]}`
    case 'ComboField':
      return withValue(FIELDS[fact.field_type as string] ?? '')
    case 'ComboFinisher': {
      const chance = Number(fact.percent) < 100 ? ` (${number(fact.percent)} %)` : ''
      return withValue(`${FINISHERS[fact.finisher_type as string] ?? ''}${chance}`)
    }
    case 'Recharge':
      return withValue(`${number(fact.value)} s`)
    case 'Time':
    case 'Duration':
      return withValue(`${number(fact.duration)} s`)
    case 'Range':
    case 'Number':
      return withValue(number(fact.value))
    case 'Distance':
    case 'Radius':
      return withValue(number(fact.distance))
  }
  return fact.percent === undefined ? label ?? null : withValue(`${number(fact.percent)} %`)
}

/** Lets long words break at a syllable: "Encantamiento" doesn't fit under an icon. */
export function hyphenate(name: string): string {
  // Between a vowel and "consonant + vowel" (ta-mien), or after n, r, l or s (can-ta).
  const syllable = /(?<=\p{L}[aeiouáéíóú]|[aeiouáéíóú][nrls])(?=[bcdfgjlmnñpqrstvz][aeiouáéíóú]\p{L})/giu
  return name.replace(/\p{L}{10,}/gu, (word) => word.replace(syllable, '\u00AD'))
}

export interface TextPart {
  text: string
  /** The game's own markup: "abilitytype" for the kind of skill, "reminder" for side notes. */
  tone?: string
}

/** Splits a description on the game's markup: `<c=@reminder>…</c>` and `<br>`. */
export function parseText(source: string): TextPart[] {
  const parts: TextPart[] = []
  let tone: string | undefined
  for (const piece of source.split(/(<[^>]+>)/)) {
    if (piece.startsWith('<')) {
      if (/^<br/i.test(piece)) parts.push({ text: '\n' })
      else tone = /^<c=@?(\w+)>/i.exec(piece)?.[1].toLowerCase()
    } else if (piece) {
      parts.push(tone ? { text: piece, tone } : { text: piece })
    }
  }
  return parts
}
