// What changes in PvP and WvW. The API has one set of facts per skill and trait: the PvE ones, at times
// with the other modes' mixed in and nothing to tell them apart. The English wiki says which is which.
// Pure functions: no network, no disk.

import type { Added, Change, Mode, ModesFile, Patch, Proto, RelicFact } from '../../src/modes.ts'
import type { ApiSkill, ApiTrait, Fact } from './types.ts'
import { templates, type Page, type Template } from './wiki.ts'

const MODES: Mode[] = ['pve', 'pvp', 'wvw']

type Named = ApiSkill | ApiTrait
export interface Both<T> { es: T; en: T }

/** A fact of the wiki, with the modes that have it. */
interface Row {
  label: string
  modes: Mode[]
  /** Duration, percentage, distance… or the total damage coefficient. */
  value: number
  /** Stacks of a boon or condition, or hits. */
  count: number
  buff: boolean
  damage: boolean
}

export interface ModesReport {
  /** Skills and traits that the wiki splits, and those with something it says that couldn't be placed. */
  split: number
  partial: number
  /** Facts of the wiki that the API doesn't have in any mode, so the site doesn't show them. */
  absent: number
  /** "Fireball (5491): might", to look into. */
  unmatched: string[]
}

// Reading the wiki

/** The wiki's names for boons, conditions and control effects that the game calls otherwise. */
const EFFECTS: Record<string, string> = {
  might: 'Might', fury: 'Fury', quickness: 'Quickness', swiftness: 'Swiftness', protection: 'Protection',
  regeneration: 'Regeneration', vigor: 'Vigor', aegis: 'Aegis', stability: 'Stability', resistance: 'Resistance',
  resolution: 'Resolution', alacrity: 'Alacrity', stealth: 'Stealth', superspeed: 'Superspeed',
  bleeding: 'Bleeding', burning: 'Burning', confusion: 'Confusion', torment: 'Torment',
  poison: 'Poisoned', poisoned: 'Poisoned', vulnerability: 'Vulnerability', weakness: 'Weakness', slow: 'Slow',
  blind: 'Blinded', blinded: 'Blinded', blindness: 'Blinded', chill: 'Chilled', chilled: 'Chilled',
  cripple: 'Crippled', crippled: 'Crippled', fear: 'Fear', taunt: 'Taunt',
  immobile: 'Immobile', immobilize: 'Immobile', immobilized: 'Immobile',
}

/** Labels that the wiki's template writes for some kinds of fact, where the game has another. */
const LABELS: Record<string, string> = {
  targets: 'Number of Targets', 'allied targets': 'Number of Allied Targets',
  lifeforce: 'Life Force', 'daze alt': 'Daze', 'stun alt': 'Stun', 'all damage increase': 'Damage Increase',
  'all damage reduced': 'Damage Reduced',
}
/** The wiki works these out; the game's tooltips don't have them. */
const NOT_SHOWN = ['defiance break', 'misc', 'property', 'text']

const plain = (text: string) => text
  .replace(/<[^>]*>/g, '').replace(/\{\{[^}]*\}\}/g, '')
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
  .toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim()

const amount = (text = '') => {
  const found = /-?\d*\.?\d+/.exec(text.replace(/,/g, ''))
  return found ? Number(found[0]) : NaN
}

const modesIn = (text = ''): Mode[] => {
  const found = MODES.filter((mode) => text.toLowerCase().includes(mode))
  return found.length ? found : MODES
}

function readRow({ params: p }: Template): Row | undefined {
  const kind = (p[1] ?? '').toLowerCase()
  if (!kind || NOT_SHOWN.includes(kind)) return undefined
  const modes = modesIn(p['game mode'])
  if (kind === 'damage' || (kind === 'life siphon damage' && p.weapon)) {
    return { label: plain(p.alt ?? kind), modes, value: amount(p.coefficient), count: amount(p.strikes ?? '1'), buff: false, damage: true }
  }
  const effect = kind === 'effect' ? (p[2] ?? '').replace(/ \(.+\)$/, '') : EFFECTS[kind]
  if (effect) {
    const time = kind === 'effect' ? p[3] : p[2]
    const stacks = p.stacks ?? (kind === 'effect' ? p[4] : undefined)
    return { label: plain(effect), modes, value: amount(time || '0'), count: amount(stacks || '1'), buff: true, damage: false }
  }
  if (kind === 'gain' && p[4]) {
    return { label: `${plain(p[3])} to ${plain(p[2])}`, modes, value: amount(p[4]), count: 1, buff: false, damage: false }
  }
  const attribute = kind === 'attribute' || kind === 'gain'
  return {
    label: plain(p.alt ?? (attribute ? p[2] : LABELS[kind] ?? p[1])),
    modes, value: amount(attribute ? p[3] : p[2]), count: 1, buff: false, damage: false,
  }
}

/** `split=pve, wvw pvp`: the modes that have the same numbers. */
const splitOf = (params: Record<string, string>) => params.split.split(',').map(modesIn)

/** A cost or recharge in each mode: `recharge=30|recharge pvp=40`. Undefined where the page doesn't say. */
function readStat(params: Record<string, string>, stat: string): Partial<Record<Mode, number>> | undefined {
  const own = (mode: Mode) => params[`${stat} ${mode}`] ?? params[`${stat}-${mode}`]
  if (!MODES.some((m) => own(m))) return undefined
  const base = own('pve') || params[stat]
  const groups = splitOf(params)
  return Object.fromEntries(MODES.flatMap((mode) => {
    const group = groups.find((g) => g.includes(mode)) ?? [mode]
    // One value stands for every mode that goes with it.
    const text = own(mode) || group.map(own).find(Boolean) || (group.includes('pve') ? base : undefined)
    const value = amount(text)
    return Number.isNaN(value) ? [] : [[mode, value]]
  }))
}

// Matching it with the API

const FIELDS = ['dmg_multiplier', 'duration', 'percent', 'distance', 'value'] as const
/** The field of a fact that has its number. */
export const fieldOf = (fact: Fact) => FIELDS.find((f) => typeof fact[f] === 'number')

const isBuff = (fact: Fact) => fact.type === 'Buff' || fact.type === 'PrefixedBuff'
/** The wiki's names for the API's attributes. */
const ATTRIBUTES: Record<string, string> = {
  BoonDuration: 'concentration', ConditionDuration: 'expertise', ConditionDamage: 'condition damage', CritDamage: 'ferocity', Healing: 'healing power',
}
const attributeOf = (id: unknown) => ATTRIBUTES[id as string] ?? plain(String(id ?? ''))
const labelOf = (fact: Fact) => {
  if (fact.type === 'BuffConversion') return `${attributeOf(fact.source)} to ${attributeOf(fact.target)}`
  const text = isBuff(fact) ? fact.status : fact.text
  return text === undefined ? attributeOf(fact.target) : plain(String(text))
}
/** Facts that both always call the same, or that the wiki has out of its list. */
const PLAIN_FACTS = ['Recharge', 'Range', 'Distance', 'Radius', 'ComboField', 'ComboFinisher', 'StunBreak', 'Unblockable']

/** The API rounds times to whole seconds, and gives the damage of each hit with three decimals. */
function same(fact: Fact, row: Row): boolean {
  const field = fieldOf(fact)
  if (!field) return false
  const value = fact[field] as number
  if (row.damage) {
    const hits = Number(fact.hit_count ?? 1)
    return hits === row.count && Math.abs(value * hits - row.value) <= 0.0055 + 0.0006 * hits
  }
  if (row.buff && Number(fact.apply_count ?? 1) !== row.count && !(row.count === 1 && !fact.apply_count)) return false
  if (field === 'duration') return Math.abs(value - row.value) < 1 && Number.isInteger(value) || value === row.value
  return Math.abs(value - row.value) < 0.01
}

/** The row with the fact's own numbers. */
const rowOf = (fact: Fact, row: Row): Row => {
  const value = fact[fieldOf(fact)!] as number
  const hits = Number(fact.hit_count ?? 1)
  return row.damage ? { ...row, value: value * hits, count: hits } : { ...row, value, count: row.buff ? Number(fact.apply_count || 1) : 1 }
}

const round = (n: number) => Math.round(n * 1000) / 1000

/** What to change in the fact so that it says what the row does. Nothing when it already does. */
function changeOf(fact: Fact, row: Row): Change {
  const field = fieldOf(fact)!
  if (row.damage) {
    if (same(fact, row)) return {}
    return { value: round(row.value / row.count), ...(row.count !== Number(fact.hit_count ?? 1) && { count: row.count }) }
  }
  return {
    ...(Math.abs((fact[field] as number) - row.value) > 1e-6 && { value: row.value }),
    ...(row.buff && row.count !== Number(fact.apply_count || 1) && { count: row.count }),
  }
}

type Placed = { [M in Mode]: Map<number, Row | null> } & { extra: Record<Mode, Row[]> }

/** Healing of a whole channel on the wiki, and of each pulse in the API. */
function perPulse(facts: Fact[], indexes: number[], rows: Row[]): Row[] | undefined {
  const [first] = indexes.map((i) => Number(facts[i].value))
  if (!(first >= 50) || rows.some((r) => r.buff || r.damage)) return undefined
  for (const { value } of rows) {
    const pulses = Math.round(value / first)
    const fits = pulses > 1 && pulses <= 30 && indexes.every((i) =>
      rows.some((r) => Math.abs(r.value - pulses * Number(facts[i].value)) <= pulses / 2))
    if (fits) return rows.map((r) => ({ ...r, value: Math.round(r.value / pulses) }))
  }
  return undefined
}

/** Gives each row of a group a fact with the same label. Undefined if the API's numbers aren't the wiki's. */
function place(facts: Fact[], indexes: number[], given: Row[]): Placed | undefined {
  if (given.some((r) => Number.isNaN(r.value) || Number.isNaN(r.count))) return undefined
  let rows = given
  const strange = indexes.filter((i) => !rows.some((r) => same(facts[i], r)))
  if (strange.length) {
    const missing = rows.filter((r) => !indexes.some((i) => same(facts[i], r)))
    if (indexes.length > 1 && strange.length === 1 && missing.length === 1) {
      // Everything else is the same, so these two are too, and one of them is out of date: the API's stays.
      rows = rows.map((r) => (r === missing[0] ? rowOf(facts[strange[0]], r) : r))
    } else {
      const each = perPulse(facts, indexes, rows)
      if (!each) return undefined
      rows = each
    }
  }
  const placed: Placed = { pve: new Map(), pvp: new Map(), wvw: new Map(), extra: { pve: [], pvp: [], wvw: [] } }
  let order = indexes
  for (const mode of MODES) {
    const wanted = rows.filter((r) => r.modes.includes(mode))
    const free = [...order]
    const waiting: Row[] = []
    const to = placed[mode]
    for (const row of wanted) {
      const at = free.findIndex((i) => same(facts[i], row))
      if (at < 0) waiting.push(row)
      else to.set(free.splice(at, 1)[0], row)
    }
    for (const row of waiting) {
      if (free.length) to.set(free.shift()!, row)
      else placed.extra[mode].push(row)
    }
    // What is left belongs to another mode, or is a repetition: the API lists PvP's and WvW's apart even when
    // they are the same.
    for (const i of free) to.set(i, null)
    // The other modes' rows go in the same order as the PvE ones that they replace.
    if (mode === 'pve') order = [...to].sort(([, a], [, b]) => (a ? wanted.indexOf(a) : 99) - (b ? wanted.indexOf(b) : 99)).map(([i]) => i)
  }
  return placed
}

const groupBy = <T,>(list: T[], key: (item: T) => string) => Map.groupBy(list, key)

class Builder {
  file: ModesFile = { skills: {}, traits: {}, relics: {}, protos: {}, partial: { skills: [], traits: [] } }
  report: ModesReport = { split: 0, partial: 0, absent: 0, unmatched: [] }
  #protos = new Map<string, Proto>()

  constructor(all: Both<Named[]>) {
    // Where to copy from a fact that the API lacks: any other with its label.
    const spanish = new Map(all.es.map((r) => [`${'tier' in r}${r.id}`, r]))
    for (const record of all.en) {
      const other = spanish.get(`${'tier' in record}${record.id}`)
      record.facts?.forEach((en, i) => {
        const es = other?.facts?.[i]
        const label = labelOf(en)
        if (!es || !label || en.type === 'PrefixedBuff' || this.#protos.has(label)) return
        const pick = (f: Fact) => Object.fromEntries(['text', 'status', 'description']
          .flatMap((k) => (typeof f[k] === 'string' && !(isBuff(f) && k === 'text') ? [[k, f[k]]] : [])))
        this.#protos.set(label, { type: en.type!, field: fieldOf(en) ?? 'value', icon: en.icon as string, ...(en.target ? { target: en.target as string } : {}), es: pick(es), en: pick(en) })
      })
    }
  }

  add(kind: 'skills' | 'traits', record: Named, box: Template) {
    const problems: string[] = []
    const patches: Record<Mode, Patch> = { pve: {}, pvp: {}, wvw: {} }
    const facts = record.facts ?? []
    const change = (mode: Mode, index: number, value: Change | null) => {
      if (value === null || Object.keys(value).length) (patches[mode].facts ??= {})[index] = value
    }
    const extend = (mode: Mode, added: Added) => (patches[mode].add ??= []).push(added)

    const rows = templates(box.params.facts ?? '').filter((t) => t.name === 'skill fact').flatMap((t) => readRow(t) ?? [])
    const ammunition = readStat(box.params, 'ammunition')
    if (ammunition && !rows.some((r) => r.label === 'maximum count' && r.modes.length < 3)) {
      if (MODES.some((m) => ammunition[m] === undefined)) problems.push('ammunition')
      else {
        rows.splice(0, rows.length, ...rows.filter((r) => r.label !== 'maximum count'), ...MODES.flatMap((mode): Row[] => (ammunition[mode]
          ? [{ label: 'maximum count', modes: [mode], value: ammunition[mode]!, count: 1, buff: false, damage: false }] : [])))
      }
    }
    const labels = new Set(rows.map((r) => r.label))
    const together = splitOf(box.params)
    for (const [key, group] of groupBy(rows, (r) => `${r.buff ? 'buff' : r.damage ? 'damage' : ''}:${r.label}`)) {
      // A page at times names one of two modes that go together, and forgets the other.
      const absent = MODES.filter((mode) => !group.some((r) => r.modes.includes(mode)))
      for (const mode of absent) {
        const partners = together.find((g) => g.includes(mode)) ?? []
        for (const row of group) if (row.modes.some((m) => partners.includes(m))) row.modes = [...row.modes, mode]
      }
      if (group.every((r) => r.modes.length === 3)) continue
      const label = group[0].label
      const kin = (f: Fact) => fieldOf(f) && isBuff(f) === group[0].buff && (f.type === 'Damage') === group[0].damage
      let indexes = facts.flatMap((f, i) => (kin(f) && labelOf(f) === label ? [i] : []))
      let other = false
      if (!indexes.length && ['damage', 'healing', 'barrier'].includes(label)) {
        // The game may call it "Initial Damage"; its numbers say if it's the same one.
        indexes = facts.flatMap((f, i) => (kin(f) && (label === 'damage' || f.type === 'AttributeAdjust') && !labels.has(labelOf(f)) ? [i] : []))
        other = true
      }
      if (!indexes.length || (other && !place(facts, indexes, group))) {
        if (indexes.length) { problems.push(label); continue }
        // The site can't show in PvE what the API leaves out, and then it has nothing wrong in the other
        // modes either. Something that only they have is added.
        if (group.some((r) => r.modes.includes('pve'))) {
          // Unless it's there under a name that the wiki doesn't use.
          if (facts.some((f) => kin(f) && !PLAIN_FACTS.includes(f.type!) && !labels.has(labelOf(f)))) problems.push(label)
          else this.report.absent++
          continue
        }
        const proto = this.#protos.get(label)
        if (!proto || group.some((r) => Number.isNaN(r.value))) { problems.push(label); continue }
        this.file.protos[label] = proto
        for (const row of group) for (const mode of row.modes) extend(mode, { proto: label, ...addedValue(row) })
        continue
      }
      const placed = place(facts, indexes, group)
      if (!placed) { problems.push(key.replace(/^\w*:/, '')); continue }
      for (const mode of MODES) {
        for (const [i, row] of placed[mode]) change(mode, i, row && changeOf(facts[i], row))
        for (const row of placed.extra[mode]) extend(mode, { like: indexes[0], ...addedValue(row) })
      }
    }

    const recharge = readStat(box.params, 'recharge')
    if (recharge) {
      const index = facts.findIndex((f) => f.type === 'Recharge')
      const now = index < 0 ? 0 : (facts[index].value as number)
      if (!MODES.some((m) => Math.abs((recharge[m] ?? 0) - now) < 0.51)) problems.push('recharge')
      else {
        for (const mode of MODES) {
          const value = recharge[mode]
          if (value === undefined && mode !== 'pve') problems.push('recharge')
          else if (value === undefined || value === now) continue
          else if (index >= 0) change(mode, index, value ? { value } : null)
          else {
            this.file.protos.recharge = this.#protos.get('recharge')!
            extend(mode, { proto: 'recharge', value })
          }
        }
      }
    }
    for (const [stat, field] of [['energy', 'cost'], ['initiative', 'initiative']] as const) {
      const cost = readStat(box.params, stat)
      if (!cost) continue
      const now = Number(record[field] ?? 0)
      if (!MODES.some((m) => cost[m] === now)) { problems.push(stat); continue }
      for (const mode of MODES) if (cost[mode] !== undefined && cost[mode] !== now) patches[mode][field] = cost[mode]
    }

    record.traited_facts?.forEach((fact, j) => {
      const base = facts[fact.overrides as number]
      if (!base) return
      for (const mode of MODES) {
        const patch = patches[mode].facts?.[fact.overrides as number]
        if (!patch) continue
        // The trait leaves this number alone, so it's the mode's. If it changes it, nobody says to what.
        const kept: Change = {}
        const field = fieldOf(base)
        if (patch.value !== undefined && field) {
          if (fact[field] === base[field]) kept.value = patch.value
          else if (mode !== 'pve') problems.push('changed by a trait')
        }
        if (patch.count !== undefined) {
          const count = base.type === 'Damage' ? 'hit_count' : 'apply_count'
          if (fact[count] === base[count]) kept.count = patch.count
          else if (mode !== 'pve') problems.push('changed by a trait')
        }
        if (Object.keys(kept).length) (patches[mode].traited ??= {})[j] = kept
      }
    })

    this.report.split++
    const changed = Object.fromEntries(MODES.filter((m) => Object.keys(patches[m]).length).map((m) => [m, patches[m]]))
    if (Object.keys(changed).length) this.file[kind][record.id] = changed
    if (problems.length) {
      this.report.partial++
      this.file.partial[kind].push(record.id)
      this.report.unmatched.push(`${record.name} (${record.id}): ${[...new Set(problems)].join(', ')}`)
    }
  }
}

const addedValue = (row: Row) => (row.damage
  ? { value: round(row.value / row.count), ...(row.count > 1 && { count: row.count }) }
  : { value: row.value, ...(row.count > 1 && { count: row.count }) })

/** The facts of a relic that aren't the same in the three modes. */
function relicFacts({ params }: Template): RelicFact[] {
  const rows = templates(params.facts ?? '').filter((t) => t.name === 'skill fact').flatMap((t) => readRow(t) ?? [])
  const facts = rows.filter((r) => r.modes.length < 3 && !Number.isNaN(r.value))
    .map(({ label, modes, value, count }): RelicFact => ({ label, modes, value, ...(count > 1 && { count }) }))
  const recharge = Object.entries(readStat(params, 'recharge') ?? {}) as [Mode, number][]
  return [...facts, ...recharge.map(([mode, value]): RelicFact => ({ label: 'recharge', modes: [mode], value }))]
}

/** `records` are the ones that the site saves, because the changes go by the place of each fact. `relics` are the site's too. */
export function buildModes(
  pages: { skills: Page[]; traits: Page[]; relics: Page[] },
  records: Both<{ skills: ApiSkill[]; traits: ApiTrait[] }>,
  relics: Set<number>,
): { file: ModesFile; report: ModesReport } {
  const builder = new Builder({ es: [...records.es.skills, ...records.es.traits], en: [...records.en.skills, ...records.en.traits] })
  for (const kind of ['skills', 'traits'] as const) {
    const byId = new Map<number, Named>(records.en[kind].map((r) => [r.id, r]))
    const boxes = new Map<number, Template>()
    for (const page of pages[kind]) {
      for (const box of templates(page.text)) {
        if (box.name !== `${kind.slice(0, -1)} infobox` || !box.params.split) continue
        for (const id of box.params.id?.match(/\d+/g)?.map(Number) ?? []) if (byId.has(id)) boxes.set(id, box)
      }
    }
    for (const [id, box] of [...boxes].sort(([a], [b]) => a - b)) builder.add(kind, byId.get(id)!, box)
  }
  const { file } = builder
  for (const box of pages.relics.flatMap((page) => templates(page.text))) {
    if (box.name !== 'relic infobox' || !box.params.split) continue
    const facts = relicFacts(box)
    for (const id of box.params.id?.match(/\d+/g) ?? []) if (facts.length && relics.has(Number(id))) file.relics[id] = facts
  }
  file.protos = Object.fromEntries(Object.entries(file.protos).sort(([a], [b]) => (a < b ? -1 : 1)))
  return { file, report: builder.report }
}
