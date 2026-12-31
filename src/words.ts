// Words for things the API only gives as codes, and how a fact reads. Weapons and attributes use the names
// that the game's own items and texts use in each language.

import type { Fact } from '../scripts/data/types.ts'
import { lang, say, t, type Pair } from './i18n.ts'

const WEAPONS: Record<string, Pair> = {
  Axe: ['Hacha', 'Axe'], Dagger: ['Daga', 'Dagger'], Focus: ['Foco', 'Focus'], Greatsword: ['Mandoble', 'Greatsword'],
  Hammer: ['Martillo', 'Hammer'], Longbow: ['Arco largo', 'Longbow'], Mace: ['Maza', 'Mace'], Pistol: ['Pistola', 'Pistol'],
  Rifle: ['Rifle', 'Rifle'], Scepter: ['Cetro', 'Scepter'], Shield: ['Escudo', 'Shield'], Shortbow: ['Arco corto', 'Shortbow'],
  Spear: ['Lanza', 'Spear'], Staff: ['Báculo', 'Staff'], Sword: ['Espada', 'Sword'], Speargun: ['Cañón de arpón', 'Harpoon Gun'],
  Torch: ['Antorcha', 'Torch'], Trident: ['Tridente', 'Trident'], Warhorn: ['Cuerno de guerra', 'Warhorn'],
}
export const WEAPON_IDS = Object.keys(WEAPONS)
export const weapon = (id: string) => say(WEAPONS[id])

/** Needed before the profession's data, which has the same names, is there. */
const RACES: Record<string, Pair> = {
  Asura: ['Asura', 'Asura'], Charr: ['Charr', 'Charr'], Human: ['Humano', 'Human'], Norn: ['Norn', 'Norn'], Sylvari: ['Sylvari', 'Sylvari'],
}
export const RACE_IDS = Object.keys(RACES)
export const race = (id: string) => say(RACES[id])

const ATTUNEMENTS: Record<string, Pair> = {
  Fire: ['Fuego', 'Fire'], Water: ['Agua', 'Water'], Air: ['Aire', 'Air'], Earth: ['Tierra', 'Earth'],
}
export const ELEMENTS = Object.keys(ATTUNEMENTS)
export const attunement = (id: string) => say(ATTUNEMENTS[id])
/** "Fuego", or "Fuego y aire" for a weaver with one in each hand. */
export const attunedTo = ([main, off]: [main: string, off: string]) =>
  (main === off ? attunement(main) : t(`${attunement(main)} y ${attunement(off).toLowerCase()}`, `${attunement(main)} and ${attunement(off)}`))

const ATTRIBUTES: Record<string, Pair> = {
  Power: ['Potencia', 'Power'], Precision: ['Precisión', 'Precision'], Toughness: ['Dureza', 'Toughness'],
  Vitality: ['Vitalidad', 'Vitality'], CritDamage: ['Ferocidad', 'Ferocity'], ConditionDamage: ['Daño de condición', 'Condition Damage'],
  ConditionDuration: ['Pericia', 'Expertise'], BoonDuration: ['Concentración', 'Concentration'],
  Healing: ['Poder de curación', 'Healing Power'],
}
export const ATTRIBUTE_IDS = Object.keys(ATTRIBUTES)
export const attribute = (id: string) => say(ATTRIBUTES[id])

/** Boons by their English name, which is their ID in the code, with the name that the data has in each language. */
const BOONS: Record<string, Pair> = {
  Might: ['Poder', 'Might'], Fury: ['Furia', 'Fury'], Swiftness: ['Celeridad', 'Swiftness'], Quickness: ['Rapidez', 'Quickness'],
  Protection: ['Protección', 'Protection'], Regeneration: ['Regeneración', 'Regeneration'], Vigor: ['Vigor', 'Vigor'],
  Aegis: ['Égida', 'Aegis'], Stability: ['Estabilidad', 'Stability'], Resistance: ['Resistencia', 'Resistance'],
  Resolution: ['Resolución', 'Resolution'], Alacrity: ['Alacridad', 'Alacrity'],
}
export const BOON_IDS = Object.keys(BOONS)
export const boon = (id: string) => say(BOONS[id])

/** Finds an ID by its name in either language. */
export const finder = (words: Record<string, Pair>) => {
  const ids = new Map(Object.entries(words).flatMap(([id, names]) => names.map((name) => [name.toLowerCase(), id] as const)))
  return (name: unknown) => ids.get(String(name).toLowerCase())
}
/** The boon that a fact's `status` names, if it's one. */
export const boonId = finder(BOONS)

/** Conditions, in the same way: the ones that hurt first. */
const CONDITIONS: Record<string, Pair> = {
  Bleeding: ['Hemorragia', 'Bleeding'], Burning: ['Quemadura', 'Burning'], Confusion: ['Confusión', 'Confusion'],
  Poisoned: ['Envenenado', 'Poisoned'], Torment: ['Tormento', 'Torment'], Blinded: ['Cegado', 'Blinded'], Chilled: ['Congelado', 'Chilled'],
  Crippled: ['Incapacitado', 'Crippled'], Fear: ['Miedo', 'Fear'], Immobile: ['Inmóvil', 'Immobile'], Slow: ['Lentitud', 'Slow'],
  Taunt: ['Provocación', 'Taunt'], Vulnerability: ['Vulnerabilidad', 'Vulnerability'], Weakness: ['Debilidad', 'Weakness'],
}
export const CONDITION_IDS = Object.keys(CONDITIONS)
export const condition = (id: string) => say(CONDITIONS[id])
/** The condition that a fact's `status` names, if it's one. */
export const conditionId = finder(CONDITIONS)
/** What `LASTING` calls a condition. */
export const lastingOf = (condition: string) => (({ Poisoned: 'Poison', Chilled: 'Chill', Crippled: 'Cripple' } as Record<string, string>)[condition] ?? condition)

/** What runes and sigils make last longer, as their texts call it. */
const LASTING: Record<string, Pair> = {
  Condition: ['condición', 'condition'], Boon: ['bendición', 'boon'],
  Bleeding: ['hemorragia', 'bleeding'], Burning: ['quemadura', 'burning'], Poison: ['veneno', 'poison'], Torment: ['tormento', 'torment'],
  Confusion: ['confusión', 'confusion'], Chill: ['congelación', 'chill'], Cripple: ['incapacitación', 'cripple'],
  Weakness: ['debilidad', 'weakness'], Vulnerability: ['vulnerabilidad', 'vulnerability'], Fear: ['miedo', 'fear'],
  Might: ['poder', 'might'], Fury: ['furia', 'fury'], Swiftness: ['celeridad', 'swiftness'], Quickness: ['rapidez', 'quickness'],
  Protection: ['protección', 'protection'], Regeneration: ['regeneración', 'regeneration'],
  Daze: ['atontamiento', 'daze'], Stun: ['aturdimiento', 'stun'],
}
export const lastingId = finder(LASTING)

export const durationOf = (id: string) => t(`Duración de ${LASTING[id][0]}`, `${capital(LASTING[id][1])} Duration`)

export const capital = (text: string) => text.replace(/^./, (c) => c.toUpperCase())

// The API gives combos only as codes. In Spanish, wording from its own texts ("Campo de combo: relámpago",
// "remates de rotación") and, for the rest, from the Spanish wiki's skill tooltips.
const FIELDS: Record<string, Pair> = {
  Fire: ['fuego', 'Fire'], Ice: ['hielo', 'Ice'], Light: ['luz', 'Light'], Lightning: ['relámpago', 'Lightning'], Water: ['agua', 'Water'],
  Smoke: ['humo', 'Smoke'], Dark: ['oscuridad', 'Dark'], Poison: ['veneno', 'Poison'], Ethereal: ['etéreo', 'Ethereal'],
}

const FINISHERS: Record<string, Pair> = {
  Leap: ['salto', 'Leap'], Blast: ['descarga', 'Blast'], Projectile: ['proyectil físico', 'Physical Projectile'], Whirl: ['rotación', 'Whirl'],
}

/** A combo, by its field. */
export const comboName = (field: string) => t(`Combo de ${FIELDS[field][0]}`, `${FIELDS[field][1]} combo`) // own translation

/** Whether a fact says that conditions are removed or turned into boons: its icon is the same as many others'. */
export const removesConditions = (text = '') =>
  /^((Initial |Self |Chain Reaction |Damaging |Passive |Active )*Conditions? (Removed|Removal|Converted|to Boons))/i.test(text)
  || /^(Autoeliminación de condiciones|Condiciones .*(eliminadas|convertidas)|De condiciones a bendiciones)/.test(text)

const ALLIES = /\ball(y|ies)\b|\bsquad\b|\bparty\b|aliad[oa]s?\b|escuadra|grupo/i
const YOU = /\b(gains?|you|yourself|ganas?|ganando|obtienes?|otorgándote|te otorgas?|te otorga|recibes|ti mismo)\b/i
const ANY_BOON = /\bboons?\b|bendici/i

/**
 * Who gets a boon or effect, as the text of what gives it says: the sentences that name it, or else those about boons
 * in general. Undefined when it doesn't say, or says both.
 */
export function whoGets(description: string | undefined, name: string): 'self' | 'group' | undefined {
  const sentences = (description ?? '').replace(/<br>/g, '. ').replace(/<[^>]+>/g, '').split(/(?<=[.!:;\n])\s*/)
  const named = sentences.filter((s) => s.toLowerCase().includes(name.toLowerCase()))
  const about = named.length ? named : sentences.filter((s) => ANY_BOON.test(s))
  const group = about.some((s) => ALLIES.test(s))
  const self = about.some((s) => !ALLIES.test(s) && YOU.test(s))
  return group === self ? undefined : group ? 'group' : 'self'
}

export const number = (value: unknown) => Number(value).toLocaleString(lang(), { maximumFractionDigits: 2, useGrouping: 'always' } as Intl.NumberFormatOptions)

/** Spanish leaves a space before the unit, where a line never breaks. */
export const seconds = (value: unknown) => `${number(value)}${t('\u00A0', '')}s`

/** Attributes, with the thousands apart even below 10 000. */
export const points = (n: number) => n.toLocaleString(lang(), { useGrouping: 'always' } as Intl.NumberFormatOptions)

/** Here too. */
export const percent = (n: unknown) => `${number(n)}${t('\u00A0', '')}%`

/** "A, B y C" */
export const listed = (names: string[]) => new Intl.ListFormat(lang()).format(names)

/** "A, B o C" */
export const either = (names: string[]) => new Intl.ListFormat(lang(), { type: 'disjunction' }).format(names)

/** Puts names in alphabetical order. */
export const byName = <T,>(name: (item: T) => string) => (a: T, b: T) => name(a).localeCompare(name(b), lang())

/** "+750 de potencia y daño de condición" */
export function gainText(gained: Partial<Record<string, number>>, critChance = 0): string {
  const byValue = new Map<number, string[]>()
  for (const [a, value] of Object.entries(gained)) {
    byValue.set(value!, [...(byValue.get(value!) ?? []), t(attribute(a).toLowerCase(), attribute(a))])
  }
  return listed([
    ...[...byValue].map(([value, names]) => `${value < 0 ? '' : '+'}${points(value)} ${t('de ', '')}${listed(names)}`),
    ...(critChance ? [`+${percent(critChance)} ${t('de prob. de crítico', 'Critical Chance')}`] : []),
  ])
}

/**
 * One line of a tooltip, such as "Vulnerabilidad ×5 (8 s)". Null when there is nothing to say.
 * `damage` is what a damage fact does right now, if it can be told.
 */
export function describeFact(fact: Fact, damage?: number): string | null {
  const label = fact.text ?? (fact.target ? attribute(fact.target as string) : undefined)
  const withValue = (value: string) => (label ? `${label}: ${value}` : value)
  const word = (words: Record<string, Pair>, id: unknown) => (words[id as string] ? say(words[id as string]) : '')
  switch (fact.type) {
    case 'Buff':
    case 'PrefixedBuff': {
      if (!fact.status) return null
      const stacks = Number(fact.apply_count) > 1 ? ` ×${fact.apply_count}` : ''
      const time = fact.duration ? ` (${seconds(fact.duration)})` : ''
      return `${fact.status}${stacks}${time}`
    }
    case 'Damage': {
      const hits = Number(fact.hit_count) > 1 ? ` (${fact.hit_count} ${t('golpes', 'hits')})` : ''
      // Without the strength of what deals it, only what it multiplies.
      return withValue(`${damage === undefined ? `×${number(fact.dmg_multiplier)}` : number(damage)}${hits}`)
    }
    case 'AttributeAdjust':
      return fact.value === undefined ? label ?? null : withValue(`${Number(fact.value) > 0 ? '+' : ''}${number(fact.value)}`)
    case 'BuffConversion': {
      const [from, to] = [attribute(fact.source as string), attribute(fact.target as string)]
      return t(`${percent(fact.percent)} de ${from} pasa a ${to}`, `Gain ${to} Based on a Percentage of ${from}: ${percent(fact.percent)}`)
    }
    case 'ComboField':
      return withValue(word(FIELDS, fact.field_type))
    case 'ComboFinisher': {
      const chance = Number(fact.percent) < 100 ? ` (${percent(fact.percent)})` : ''
      return withValue(`${word(FINISHERS, fact.finisher_type)}${chance}`)
    }
    case 'Recharge':
      return withValue(seconds(fact.value))
    case 'Time':
    case 'Duration':
      return withValue(seconds(fact.duration))
    case 'Range':
    case 'Number':
      return withValue(number(fact.value))
    case 'Distance':
    case 'Radius':
      return withValue(number(fact.distance))
  }
  return fact.percent === undefined ? label ?? null : withValue(percent(fact.percent))
}

// Shorter names, for lists where every one starts or ends the same

/** Every pet is "adolescente" or "juvenil". */
export const petName = (name: string) => name.replace(/ (adolescente|juvenil)|^Juvenile /, '')

/** "Postura de asesino legendario" and "Legendary Assassin Stance". */
export const legendName = (name: string) => capital(name.replace(/^Postura de |^Legendary | Stance$/g, ''))

/** "de berserker" → "Berserker", so that lists can be sorted and searched by the word that matters. */
export const statName = (name: string) => capital(name.replace(/^de /i, ''))

/** What is left of "Runa superior del erudito", "Superior Sigil of Force" or "Relic of the Thief". */
export const upgradeName = (name: string) => capital(
  name.replace(/^(Runa|Sello|Reliquia) (superior )?(del? (la |las |los |el )?)?|^(Superior )?(Rune|Sigil|Relic) of (the )?|^(Núcleo de robot de jade|Jade Bot Core): /i, '') || name)

/** Adds up what six runes repeat: "+25 de potencia" and "+50 de potencia" read as "+75 de potencia". */
export function sumUp(bonuses: string[]): string[] {
  const sums = new Map<string, number>()
  for (const text of bonuses) {
    const [, amount, rest] = /^([+-]\s*\d+)\s*(%? ?.+?)\.?$/.exec(text) ?? [, '', text]
    // The same attribute goes by two names.
    const name = rest!.replace(/^de curación$/i, 'de poder de curación').replace(/^healing$/i, 'Healing Power')
    sums.set(name, (sums.get(name) ?? 0) + Number(amount!.replace(/\s/g, '')))
  }
  return [...sums].map(([rest, sum]) => (sum ? `${sum > 0 ? '+' : ''}${sum}${rest.startsWith('%') ? t('\u00A0', '') : ' '}${rest}` : rest))
}

/** Bonuses as one text: "+100 de potencia, ganas salud cada segundo". Whole sentences stay as they are. */
export const joined = (bonuses: string[]): string => sumUp(bonuses).reduce((all, text) =>
  (all.endsWith('.') ? `${all} ${text}` : `${all}, ${text.replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase())}`))

/** English doesn't break by syllables that a rule can find, so only after these beginnings and before these endings. */
const ENGLISH_BREAKS = new RegExp([
  '(?<=^(?:over|under|great|ground|super|counter|inter|hydro|photo|electro|techno|neuro|spear|smoke|soul|spine|bristle|thunder|after|blood|other|day|shatter|trans|heart|earth|arche))(?=.{3})',
  '(?<=^(?:con|com|dis|ex|ef|di(?=men)|re(?=gen|juv|pl|con|cup|in|l|sis)|un(?!der)|en(?=[^aeiou])|in(?!ter)(?=[^aeiou])|im(?=m|p)))(?=.{4})',
  '(?<=.{3})(?=(?:storm|strike|thrower|step|fall|squall|spike|stinger|hunter|keeper|digger|crush|razor|guard|lands|shooter|bender|trail)$)',
  '(?<=.{3})(?=(?:[st]ion|ment|ity|(?<!\\1(.))ing)s?$)',
  '(?<=^(?:invigo|enfee|regen|intimi|immobi|relent|reju|explo|incen|recon|experi|inner|endo|indomi|unre|execu|invisi|dimen|effer|unyield|impla|unstop|rein|entan|instinc|envelop|resis|replen|unwaver|unsus|impos|relin|exuber|uncatch|improvi|unhin|exhila|enter|infil|unshak))(?=.{3})',
].join('|'), 'giu')

const HYPHEN = '\u00AD'
/** Never after one or two letters: "In-timidating" reads badly. */
const FIRST_PART = 3

/** Lets long words, of so many letters or more, break at a syllable: "Encantamiento" doesn't fit under an icon. */
export function hyphenate(name: string, from = 10): string {
  // Between a vowel and "consonant + vowel" (ta-mien), or after n, r, l, s, m or ns (can-ta, cons-truc). Some consonants go in
  // pairs (fil-tra), so c, g and p only end a syllable before others (repug-nan), and ll and rr are never split.
  const syllable = /(?<=\p{L}[aeiouáéíóú]|[aeiouáéíóú](?:[nrlsm]|ns)|[aeiouáéíóú][cgp](?![lr]))(?<!l(?=l)|r(?=r))(?=(?:ll|rr|[bcdfgpt]r|[bcfgp]l|[bcdfgjlmnñpqrstvz])[aeiouáéíóú]\p{L})/giu
  return name.replace(new RegExp(`\\p{L}{${from},}`, 'gu'), (word) => {
    let letters = 0
    return [...word.replace(lang() === 'en' ? ENGLISH_BREAKS : syllable, HYPHEN)]
      .filter((c) => (c === HYPHEN ? letters >= FIRST_PART : ++letters)).join('')
  })
}

export interface TextPart {
  text: string
  /** The game's own markup: "abilitytype" for the kind of skill, "reminder" for side notes. */
  tone?: string
}

/** Splits a description on the game's markup: `<c=@reminder>…</c>` and `<br>`. No line breaks between a number and its "%". */
export function parseText(source: string): TextPart[] {
  const parts: TextPart[] = []
  let tone: string | undefined
  // Some sentences of the data come without the space between them.
  const text = source.replace(/(\d) %/g, '$1\u00A0%').replace(/(\p{Ll}\.(?:<\/c>)?)(?=[\p{Lu}¡¿])/gu, '$1 ')
  for (const piece of text.split(/(<[^>]+>)/)) {
    if (piece.startsWith('<')) {
      if (/^<br/i.test(piece)) parts.push({ text: '\n' })
      else tone = /^<c=@?(\w+)>/i.exec(piece)?.[1].toLowerCase()
    } else if (piece) {
      parts.push(tone ? { text: piece, tone } : { text: piece })
    }
  }
  return parts
}
