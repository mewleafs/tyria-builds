import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type RefObject } from 'react'
import type { Stat, Upgrade } from '../../scripts/data/types.ts'
import { viewOf, type Build, type Profession } from '../game.ts'
import {
  addCount, ARMOUR, BREATHER, copyToPart, coreOf, countOf, findSlot, fitting, INFUSION_POINTS, infusionLimit, INFUSIONS, isExotic, isTrinket, parseNourishment, partOf, PLACES,
  replaceCount, runeAt, RUNES, setAllStats, setCore, setCount, setExotic, setInfusions, setNourishment, setRelic, setRunes, setSigil, setStat, statOptions, TRINKETS, weaponPieces,
  WEIGHTS, type Count, type Piece,
} from '../gear.ts'
import { say, t } from '../i18n.ts'
import { ATTRIBUTE_ICONS } from '../icons.ts'
import type { Mode } from '../modes.ts'
import type { AllGear } from '../pvp.ts'
import type { Play } from '../state.ts'
import { relicRows } from '../relics.ts'
import { attribute, ATTRIBUTE_IDS, byName, capital, gainText, joined, listed, statName as nameOfStat, upgradeName, weapon as weaponName } from '../words.ts'
import { MODE_IDS, MODES } from './Character.tsx'
import { WeaponOptions } from './Hud.tsx'
import { Icon, Options, Minus, Plus } from './Options.tsx'
import { moveWithArrows, Sheet, useNarrow } from './Popover.tsx'
import { GameText, useMark } from './Tooltip.tsx'

interface Props {
  profession: Profession
  build: Build
  gear: AllGear
  play: Play
  onChange: (build: Build) => void
  /** Changes the weapons and sigils of land or water. */
  onView: (view: Build) => void
}

/** The game's panel has the relic between the accessories and the amulet. */
const RELIC_AT = 3

type Nourishment = 'food' | 'utility'

/** What the middle is showing. */
type Selection =
  | { kind: 'all' }
  | { kind: 'piece'; piece: Piece }
  | { kind: 'weapon'; underwater: boolean; set: number; place?: string }
  | { kind: 'rune' | 'infusion'; index: number }
  | { kind: 'sigil'; underwater: boolean; set: number; index: number }
  | { kind: 'relic' | 'core' | Nourishment }

export const statName = (stat: Stat) => nameOfStat(stat.name)
export const shortName = (upgrade: Upgrade) => upgradeName(upgrade.name)

/** The attributes of a combination, the strongest first. */
function statText({ attributes }: Stat): string {
  if (attributes.length === ATTRIBUTE_IDS.length) return t('Todos los atributos', 'All attributes')
  const sorted = [...attributes].sort((a, b) => b.multiplier + b.trinketValue / 1000 - a.multiplier - a.trinketValue / 1000)
  return capital(listed(sorted.map((a) => t(attribute(a.attribute).toLowerCase(), attribute(a.attribute)))))
}

export const sigilText = (names: string[]) =>
  (names.length ? `${names.length > 1 ? t('Sellos', 'Sigils') : t('Sello', 'Sigil')}: ${names.join(', ')}` : undefined)

/** "Potencia ×18": what the infusions raise, of those that fit in the gear. */
export const infusionText = (profession: Profession, build: Build) =>
  fitting(build.gear.infusions, infusionLimit(profession, build)).map(({ id, count }) => `${attribute(id)} ×${count}`).join(', ')

export const exoticText = () => t('exótico', 'exotic')

export const setName = (underwater: boolean, set: number) =>
  (underwater ? t(`Set acuático ${set + 1}`, `Aquatic set ${set + 1}`) : t(`Set ${set + 1}`, `Set ${set + 1}`))

/** Each piece where the game's equipment panel has it, and what is being changed in the middle. */
export function Gear(props: Props) {
  const { profession, build, gear, play } = props
  const [selection, setSelection] = useState<Selection>({ kind: 'all' })
  const [sheet, setSheet] = useState(false)
  const narrow = useNarrow()
  const select = (next: Selection) => { setSelection(next); setSheet(true) }
  const box = useTop(JSON.stringify(selection))
  const same = (other: Selection) => JSON.stringify(other) === JSON.stringify(selection) && (!narrow || sheet)
  const nameOf = (list: Upgrade[], id: number | null) => list.filter((u) => u.id === id).map(shortName)
  const relic = gear.relics.find((r) => r.id === build.gear.relic)
  const core = gear.cores.find((c) => c.id === build.gear.core)
  const runes = build.gear.runes.flatMap(({ id, count }, index) => Array.from({ length: count }, () => ({ id, index })))
  const runeOn = (i: number) => (
    <Gem
      at={say(ARMOUR[i].name)}
      upgrade={gear.runes.find((r) => r.id === runes[i]?.id)}
      kind="rune"
      on={same({ kind: 'rune', index: runes[i]?.index ?? build.gear.runes.length })}
      onClick={() => select({ kind: 'rune', index: runes[i]?.index ?? build.gear.runes.length })}
    />
  )
  const piece = (p: Piece, gem?: ReactNode, dim?: boolean) => (
    <Item
      key={p.place}
      icon={findSlot(gear, p.slot).icon[WEIGHTS[profession.id]] ?? findSlot(gear, p.slot).icon.any}
      name={say(p.name)}
      stat={gear.stats.find((s) => s.id === build.gear.stats[p.place])}
      exotic={isExotic(build, p.place)}
      on={same({ kind: 'piece', piece: p })}
      dim={dim}
      onClick={() => select({ kind: 'piece', piece: p })}
    >
      {gem}
    </Item>
  )
  const weapons = (underwater: boolean) => {
    const view = viewOf(build, underwater)
    return [0, 1].map((set) => {
      const used = play.underwater === underwater && play.set === set
      const pieces = weaponPieces(profession, view, set)
      return (
        <div key={set} className="gear-set" role="group" aria-label={setName(underwater, set)}>
          <h3>{setName(underwater, set)}{used && <span className="up"> {t('en uso', 'in use')}</span>}</h3>
          {pieces.map(({ place, slot, sigils }) => (
            <Item
              key={place}
              icon={findSlot(gear, slot).icon.any}
              name={weaponName(slot)}
              stat={gear.stats.find((s) => s.id === build.gear.stats[place])}
              exotic={isExotic(build, place)}
              on={same({ kind: 'weapon', underwater, set, place })}
              dim={!used}
              extra={sigilText(sigils.flatMap((index) => nameOf(gear.sigils, view.gear.sigils[set][index])))}
              onClick={() => select({ kind: 'weapon', underwater, set, place })}
            >
              {sigils.map((index) => (
                <Gem
                  key={index}
                  at={`${setName(underwater, set)}, ${weaponName(slot).toLowerCase()}`}
                  upgrade={gear.sigils.find((s) => s.id === view.gear.sigils[set][index])}
                  kind="sigil"
                  on={same({ kind: 'sigil', underwater, set, index })}
                  onClick={() => select({ kind: 'sigil', underwater, set, index })}
                />
              ))}
            </Item>
          ))}
          {!pieces.length && (
            <Item name={t('Elige armas', 'Choose weapons')} on={same({ kind: 'weapon', underwater, set })} onClick={() => select({ kind: 'weapon', underwater, set })} />
          )}
        </div>
      )
    })
  }
  const detail = <Detail {...props} selection={selection} onSelect={setSelection} />

  return (
    <div className="gear" {...useJump(box)}>
      <div className="gear-side">
        <section>
          <h2>{t('Armadura', 'Armor')}</h2>
          {build.gear.runes.length > 0 && (
            <p className="rune-names">{t('Runas', 'Runes')}: {build.gear.runes.flatMap(({ id, count }) => nameOf(gear.runes, id).map((name) => `${name} (${count})`)).join(', ')}</p>
          )}
          {ARMOUR.map((p, i) => piece(p, runeOn(i), play.underwater && p.place === 'Helm'))}
        </section>
        <section>
          <h2>{t('Armas', 'Weapons')}</h2>
          {weapons(false)}
        </section>
      </div>
      {narrow ? (
        <>
          <button type="button" className="button whole" onClick={() => select({ kind: 'all' })}>{t('Cambiar todo el equipo', 'Change all the gear')}</button>
          {sheet && <Sheet label={titleOf(selection)} onClose={() => setSheet(false)}><div className="gear-detail">{detail}</div></Sheet>}
        </>
      ) : (
        <section className="gear-detail" aria-label={titleOf(selection)} onKeyDown={moveWithArrows}>
          <div ref={box}>
            <div className="gear-title">
              <h2>{titleOf(selection)}</h2>
              {selection.kind !== 'all' && (
                <button type="button" className="button" onClick={() => setSelection({ kind: 'all' })}>{t('Todo el equipo', 'All the gear')}</button>
              )}
            </div>
            {detail}
          </div>
        </section>
      )}
      <div className="gear-side">
        <section>
          <h2>{t('Espalda y abalorios', 'Back and trinkets')}</h2>
          {TRINKETS.slice(0, RELIC_AT).map((p) => piece(p))}
          <Item name={relic?.name ?? t('Reliquia', 'Relic')} gives={relic?.name} icon={relic?.icon} plain on={same({ kind: 'relic' })} label={relic && t('Reliquia', 'Relic')} onClick={() => select({ kind: 'relic' })} />
          {TRINKETS.slice(RELIC_AT).map((p) => piece(p))}
          <Item
            name={t('Infusiones', 'Infusions')}
            icon={ATTRIBUTE_ICONS[build.gear.infusions[0]?.id]}
            plain
            label={infusionText(profession, build) || undefined}
            on={same({ kind: 'infusion', index: 0 })}
            onClick={() => select({ kind: 'infusion', index: 0 })}
          />
          {(['food', 'utility'] as const).map((kind) => {
            const chosen = gear[kind].find((x) => x.id === build.gear[kind])
            return (
              <Item
                key={kind}
                name={chosen?.name ?? capital(kindName(kind))}
                gives={chosen?.name}
                icon={chosen?.icon}
                plain
                label={chosen && capital(kindName(kind))}
                on={same({ kind })}
                onClick={() => select({ kind })}
              />
            )
          })}
          <Item
            name={core?.name ?? capital(kindName('core'))}
            icon={core?.icon}
            plain
            label={core && (coreOf(build, gear) ? coreText(core) : onlyPve())}
            on={same({ kind: 'core' })}
            dim={build.mode !== 'pve'}
            onClick={() => select({ kind: 'core' })}
          />
        </section>
        <section>
          <h2>{t('Bajo el agua', 'Underwater')}</h2>
          {piece(BREATHER, undefined, !play.underwater)}
          {weapons(true)}
        </section>
      </div>
    </div>
  )
}

/** What scrolls starts from the top for each thing to change. */
export function useTop(about: string) {
  const box = useRef<HTMLDivElement>(null)
  const before = useRef(about)
  useLayoutEffect(() => {
    if (!box.current) return
    box.current.scrollTop = 0
    if (before.current === about) return
    before.current = about
    // On a tablet the numbers go first, and what there is to choose can still be under the skill bar.
    const option = box.current.querySelector('.options button')?.getBoundingClientRect()
    const bar = document.querySelector('.hud')?.getBoundingClientRect().top ?? innerHeight
    if (option && option.bottom > bar) box.current.closest('.sheet')!.scrollIntoView({ block: 'start' })
  }, [about])
  return box
}

/** With the keyboard, a piece leads to its options, at the other end of the page's order, and Escape goes back to it. */
export function useJump(box: RefObject<HTMLDivElement | null>) {
  const from = useRef<HTMLElement>(null)
  return {
    // The first click can scroll the page, so the second one would land on another piece.
    onClickCapture: (e: MouseEvent) => {
      if (e.detail > 1 && (e.target as HTMLElement).closest('.gear-side')) e.stopPropagation()
    },
    onClick: (e: MouseEvent) => {
      const button = (e.target as HTMLElement).closest<HTMLElement>('button')
      if (!button || e.detail) return
      const goes = button.closest('.gear-side')
      if (goes) from.current = button
      setTimeout(() => {
        // The focus of a button that goes away once used, such as "Quitar", goes to the options too.
        if (!goes && button.isConnected && !(button as HTMLButtonElement).disabled) return
        const find = (what: string) => box.current?.querySelector<HTMLElement>(what)
        ;(find('.options [aria-pressed=true]') ?? find('input[type=search]') ?? find('.options button'))?.focus()
      })
    },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Escape' && box.current?.contains(e.target as Node)) from.current?.focus()
    },
  }
}

const titleOf = (s: Selection): string => {
  switch (s.kind) {
    case 'all': return t('Todo el equipo', 'All the gear')
    case 'piece': return say(s.piece.name)
    case 'weapon': return s.underwater ? setName(true, s.set) : t(`Set de armas ${s.set + 1}`, `Weapon set ${s.set + 1}`)
    case 'rune': return t('Runas', 'Runes')
    case 'infusion': return t('Infusiones', 'Infusions')
    case 'sigil': return t(`Sello ${s.index + 1} del ${setName(s.underwater, s.set).toLowerCase()}`, `Sigil ${s.index + 1} of ${setName(s.underwater, s.set).toLowerCase()}`)
    case 'relic': case 'core': case 'food': case 'utility': return capital(kindName(s.kind))
  }
}

/** A piece with its combination; the runes and sigils on it are their own buttons. */
export function Item({ icon, name, gives, stat, label, extra, on, dim, plain, exotic, onClick, children }: {
  icon?: string
  name: string
  /** The full name of what can give a boon, such as a relic. */
  gives?: string
  stat?: Stat
  /** A second line for what has no combination. */
  label?: string
  /** The names of its sigils. */
  extra?: string
  on: boolean
  dim?: boolean
  /** Not an ascended piece, so it goes without the pink frame, as one without attributes does. */
  plain?: boolean
  exotic?: boolean
  onClick: () => void
  children?: ReactNode
}) {
  const mark = useMark()
  return (
    <div className="item" data-dim={dim || undefined}>
      <button type="button" aria-pressed={on} onClick={onClick} {...mark({ names: gives ? [gives] : [] })}>
        {icon ? <img src={icon} alt="" className={plain || exotic || !stat ? 'plain' : undefined} /> : <span className="hole"><Plus /></span>}
        <span><b>{name}</b><small>{label ?? (stat ? statName(stat) : icon ? t('Sin atributos', 'No attributes') : t('Sin elegir', 'Not chosen'))}{exotic && `, ${exoticText()}`}</small>{extra && <small>{extra}</small>}</span>
      </button>
      {children}
    </div>
  )
}

/** Their official text only has the PvE numbers. */
/** What the relic does differently in each mode, with the build's own column in sight. */
export function RelicNumbers({ gear, mode, id }: { gear: AllGear; mode: Mode; id: number | null }) {
  const rows = relicRows(id ?? 0, gear.changing?.[id ?? 0] ?? [])
  if (!rows.length) return null
  return (
    <table className="by-mode">
      <caption>{t('Cambia con el modo de juego', 'Changes with the game mode')}</caption>
      <thead><tr><td />{MODE_IDS.map((m) => <th key={m} scope="col" data-on={m === mode || undefined}>{MODES[m]}</th>)}</tr></thead>
      <tbody>
        {rows.map(({ name, by }) => (
          <tr key={name}><th scope="row">{name}</th>{MODE_IDS.map((m) => <td key={m} data-on={m === mode || undefined}>{by[m]}</td>)}</tr>
        ))}
      </tbody>
    </table>
  )
}

/** What the totals leave out of a food or an enhancement. */
export function nourishmentNote({ bonuses = [], onlyWvw }: Upgrade, mode: Mode): string | undefined {
  if (onlyWvw && mode !== 'wvw') return t('Solo da sus bonos en WvW.', 'It only gives its bonuses in WvW.')
  return bonuses.every(parseNourishment) ? undefined
    : t('En los atributos solo cuentan los puntos que da siempre.', 'The attributes only count the points it always gives.')
}

const onlyPve = () => t('Solo cuenta en PvE', 'Only counts in PvE')
/** "+235 Vitalidad". */
export const coreText = ({ attributes = [] }: Upgrade) => gainText(Object.fromEntries(attributes.map((a) => [a.attribute, a.modifier])))

type Kind = 'rune' | 'sigil' | 'relic' | 'core' | Nourishment
export const kindName = (kind: Kind) => ({
  rune: t('runa', 'rune'), sigil: t('sello', 'sigil'), relic: t('reliquia', 'relic'), food: t('comida', 'food'), utility: t('mejora', 'enhancement'),
  core: t('núcleo de robot de jade', 'jade bot core'),
})[kind]

export function Gem({ upgrade, kind, at, on, onClick }: {
  upgrade?: Upgrade
  kind: Kind
  /** The name of what it's on, for who can't see it. */
  at: string
  on: boolean
  onClick: () => void
}) {
  const mark = useMark()
  const name = upgrade?.name ?? t(`Elegir ${kindName(kind)}`, `Choose ${kindName(kind)}`)
  return (
    <button type="button" className="gem" aria-pressed={on} aria-label={`${at}, ${kindName(kind)}`} title={name} onClick={onClick} {...mark({ names: upgrade ? [upgrade.name] : [] })}>
      {upgrade ? <img src={upgrade.icon} alt="" /> : <span className="hole"><Plus /></span>}
    </button>
  )
}

function Detail({ selection, ...props }: Props & { selection: Selection; onSelect: (s: Selection) => void }) {
  const { build, gear, onChange, onView } = props
  switch (selection.kind) {
    case 'all': {
      // Only what every piece in use has: with one that is still empty, there is something to choose.
      const inUse = [
        ...ARMOUR, BREATHER, ...TRINKETS,
        ...[false, true].flatMap((underwater) => [0, 1].flatMap((set) => weaponPieces(props.profession, viewOf(build, underwater), set))),
      ]
      const chosen = new Set(inUse.map(({ place }) => build.gear.stats[place]))
      const [only] = chosen
      const { exotic } = build.gear
      const common = chosen.size === 1 ? gear.stats.find((s) => s.id === only) : undefined
      return (
        <>
          <p className="hint">{t(
            'Lo que elijas va a todas las piezas y armas. Después puedes cambiar cada una.',
            'What you choose goes on every piece and weapon. You can change each one afterwards.',
          )}</p>
          {common && <Chosen name={statName(common)}><p>{statText(common)}</p></Chosen>}
          <div className="piece-actions">
            <Rarity exotic={exotic.length === PLACES.length ? true : exotic.length ? null : false} onPick={(to) => onChange(setExotic(build, PLACES, to))} />
          </div>
          <Stats
            key="all"
            stats={gear.stats.filter((s) => s.slots.length === 4)}
            value={chosen.size === 1 ? only : null}
            onPick={(id) => onChange(setAllStats(build, id))}
          />
        </>
      )
    }
    case 'piece':
      return <PieceStats key={selection.piece.place} {...props} place={selection.piece.place} slot={selection.piece.slot} />
    case 'weapon': {
      const { underwater, set, place } = selection
      return <WeaponDetail key={`${underwater}${set}${place}`} {...props} underwater={underwater} set={set} place={place} />
    }
    case 'rune':
      return <Runes key="rune" {...props} index={selection.index} />
    case 'infusion':
      return <Infusions key="infusion" {...props} index={selection.index} />
    case 'sigil': {
      const { set, index } = selection
      const view = viewOf(build, selection.underwater)
      return (
        <Upgrades
          key={JSON.stringify(selection)}
          kind="sigil"
          options={gear.sigils}
          value={view.gear.sigils[set][index]}
          onPick={(id) => onView(setSigil(view, set, index, id))}
        />
      )
    }
    case 'relic':
      return <Upgrades key="relic" kind="relic" options={gear.relics} value={build.gear.relic} note={<RelicNumbers gear={gear} mode={build.mode} id={build.gear.relic} />} onPick={(id) => onChange(setRelic(build, id))} />
    case 'core':
      return <Upgrades key="core" kind="core" options={gear.cores} value={build.gear.core} note={build.mode === 'pve' ? undefined : `${onlyPve()}.`} onPick={(id) => onChange(setCore(build, id))} />
    case 'food':
    case 'utility': {
      const { kind } = selection
      const chosen = gear[kind].find((x) => x.id === build.gear[kind])
      return (
        <Upgrades
          key={kind}
          kind={kind}
          options={gear[kind]}
          value={build.gear[kind]}
          note={chosen && nourishmentNote(chosen, build.mode)}
          onPick={(id) => onChange(setNourishment(build, kind, id))}
        />
      )
    }
  }
}

/** The attributes of a weapon that is already chosen, or the weapons to choose from, with the attributes under them. */
function WeaponDetail({ underwater, set, place, ...props }: Props & { underwater: boolean; set: number; place?: string }) {
  const { profession, build, gear, onView } = props
  const view = viewOf(build, underwater)
  const pieces = weaponPieces(profession, view, set)
  const chosen = pieces.find((p) => p.place === place)
  const piece = chosen ?? pieces[0]
  const [choosing, setChoosing] = useState(!chosen)
  const list = useRef<HTMLDivElement>(null)
  const asked = useRef(false)
  // The button that opened the list is gone, so the focus goes to what it was about.
  useEffect(() => { if (choosing && asked.current) list.current?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus() }, [choosing])
  const showsList = choosing || !piece
  return (
    <>
      {showsList && <div ref={list}><WeaponOptions profession={profession} gear={gear} view={view} set={set} onView={onView} /></div>}
      {piece && (
        <>
          <div className="weapon-head">
            <h3>{t('Atributos', 'Attributes')}: {weaponName(piece.slot).toLowerCase()}</h3>
            {!showsList && <button type="button" className="button" onClick={() => { asked.current = true; setChoosing(true) }}>{t('Cambiar arma', 'Change weapon')}</button>}
          </div>
          <PieceStats key={piece.place} {...props} place={piece.place} slot={piece.slot} set={set} underwater={underwater} />
        </>
      )}
    </>
  )
}

/** Nothing is pressed when the pieces are of both. */
function Rarity({ exotic, onPick }: { exotic: boolean | null; onPick: (exotic: boolean) => void }) {
  return (
    <div className="segments" role="group" aria-label={t('Rareza', 'Rarity')}>
      <button type="button" aria-pressed={exotic === false} onClick={() => onPick(false)}>{t('Ascendido', 'Ascended')}</button>
      <button type="button" aria-pressed={exotic === true} onClick={() => onPick(true)}>{t('Exótico', 'Exotic')}</button>
    </div>
  )
}

/** Puts what this piece has on the rest of its part, as in the game. */
function CopyToPart({ build, onChange, place, set, underwater }: Pick<Props, 'build' | 'onChange'> & { place: string; set?: number; underwater?: boolean }) {
  const next = copyToPart(build, place, { set, underwater })
  const part = partOf(place)
  const rune = part === 'armour' && runeAt(build, ARMOUR.findIndex((p) => p.place === place)) !== undefined
  const sigils = part === 'weapons' && (underwater ? build.water.sigils : build.gear.sigils)[set ?? 0].some((id) => id !== null)
  const label = {
    armour: rune ? t('Copiar rareza, atributos y runa a toda la armadura', 'Copy rarity, attributes and rune to all armor') : t('Copiar rareza y atributos a toda la armadura', 'Copy rarity and attributes to all armor'),
    trinkets: t('Copiar rareza y atributos a la espalda y todos los abalorios', 'Copy rarity and attributes to the back and all trinkets'),
    weapons: sigils ? t('Copiar rareza, atributos y sellos a todas las armas', 'Copy rarity, attributes and sigils to all weapons') : t('Copiar rareza y atributos a todas las armas', 'Copy rarity and attributes to all weapons'),
  }[part]
  return (
    <button type="button" className="button" disabled={JSON.stringify(next) === JSON.stringify(build)} onClick={() => onChange(next)}>{label}</button>
  )
}

function PieceStats({ build, gear, onChange, place, slot, set, underwater }: Props & { place: string; slot: string; set?: number; underwater?: boolean }) {
  const stat = gear.stats.find((s) => s.id === build.gear.stats[place])
  return (
    <>
      {stat && <Chosen name={statName(stat)}><p>{statText(stat)}</p></Chosen>}
      <div className="piece-actions">
        <Rarity exotic={isExotic(build, place)} onPick={(to) => onChange(setExotic(build, [place], to))} />
        <CopyToPart build={build} onChange={onChange} place={place} set={set} underwater={underwater} />
      </div>
      {isExotic(build, place) && isTrinket(findSlot(gear, slot)) && (
        <p className="hint">{t(
          'Los abalorios y espaldas exóticos cuentan con la joya exótica de los mismos atributos, si existe.',
          'Exotic trinkets and back items count with the exotic jewel of the same attributes, if there is one.',
        )}</p>
      )}
      <Stats
        stats={statOptions(gear, slot)}
        value={build.gear.stats[place] ?? null}
        onPick={(id) => onChange(setStat(build, place, id))}
        onClear={() => onChange(setStat(build, place, null))}
      />
    </>
  )
}

function Stats({ stats, value, onPick, onClear }: {
  stats: Stat[]
  value: number | null
  onPick: (id: number) => void
  onClear?: () => void
}) {
  return (
    <Options
      search={t('Buscar por nombre o atributo', 'Search by name or attribute')}
      columns={2}
      groups={[{ options: [...stats].sort(byName(statName)).map((s) => ({ value: s.id, name: statName(s), sub: statText(s) })) }]}
      value={value}
      onPick={(id) => onPick(id as number)}
      onClear={onClear}
    />
  )
}

const upgradeText = ({ bonuses, description }: Upgrade) => (bonuses ? joined(bonuses) : description ?? '').replace(/<[^>]+>/g, ' ')

/** What a place has now, over what it could have. */
export const Chosen = ({ icon, name, children }: { icon?: string; name: string; children: ReactNode }) => (
  <div className="chosen">{icon && <Icon src={icon} />}<div><b>{name}</b>{children}</div></div>
)

/** A list of runes, sigils, relics or food to search by name or effect, with what is chosen on top. */
export function Upgrades({ kind, single = kind !== 'rune', options, value, note, onPick }: {
  kind: Kind
  /** The only one there is, so its details go on top. */
  single?: boolean
  options: Upgrade[]
  value: number | null
  /** About the chosen one. */
  note?: ReactNode
  onPick: (id: number | null) => void
}) {
  const chosen = options.find((o) => o.id === value)
  const groups = [
    { title: t('Ascendida', 'Ascended'), options: options.filter((o) => o.group === 'ascended') },
    { title: kind === 'food' ? t('Otras', 'Others') : undefined, options: options.filter((o) => !o.group) },
    { title: t('Contra un tipo de enemigo', 'Against one type of enemy'), options: options.filter((o) => o.group === 'against') },
  ].filter((g) => g.options.length)
  return (
    <>
      {chosen && single && (
        <Chosen icon={chosen.icon} name={chosen.name}>
          <p>{chosen.bonuses ? joined(chosen.bonuses) : <GameText source={chosen.description ?? ''} />}</p>
          {typeof note === 'string' ? <p className="hint">{note}</p> : note}
        </Chosen>
      )}
      <Options
        stay={!single}
        search={kind === 'core' ? undefined : t(`Buscar ${kindName(kind)} por nombre o efecto`, `Search ${kindName(kind)}s by name or effect`)}
        columns={2}
        groups={groups.map(({ title, options }) => ({
          title, options: (kind === 'core' ? options : options.sort(byName(shortName))).map((o) => ({ value: o.id, name: shortName(o), icon: o.icon, sub: upgradeText(o) })),
        }))}
        value={value}
        onPick={(id) => onPick(id as number)}
        onClear={single ? () => onPick(null) : undefined}
      />
    </>
  )
}

/** What goes by how many there are of each, up to a limit in all: runes and infusions. */
function Counted<Id extends number | string>({ list, limit, index, info, add, choose, onList, onIndex, children }: {
  list: Count<Id>[]
  limit: number
  /** The one being changed. After the last one, a new one. */
  index: number
  info: (id: Id, count: number) => { name: string; icon: string; details: ReactNode }
  add: (free: number) => string
  choose: (free: number) => string
  onList: (list: Count<Id>[]) => void
  onIndex: (index: number) => void
  /** The list to choose from. */
  children: (target: Id | null, pick: (id: Id) => void) => ReactNode
}) {
  const free = limit - countOf(list)
  const target = list[index] ?? (free ? null : list[0])
  const pick = (id: Id) => {
    if (target) return onList(replaceCount(list, target.id, id))
    onList(addCount(list, id, limit))
    onIndex(list.length)
  }
  return (
    <>
      <div className="runes">
        {list.map(({ id, count }, i) => {
          const { name, icon, details } = info(id, count)
          return (
            <div key={id} className="rune" data-on={target?.id === id}>
              <button type="button" aria-pressed={target?.id === id} onClick={() => onIndex(i)}>
                <Icon src={icon} /><b>{name}</b>
              </button>
              <div className="stepper" role="group" aria-label={t(`Cantidad de ${name}`, `Number of ${name}`)}>
                <button type="button" aria-label={t('Una menos', 'One less')} disabled={count === 1} onClick={() => onList(setCount(list, id, count - 1, limit))}><Minus /></button>
                <output>{t(`${count} de ${limit}`, `${count} of ${limit}`)}</output>
                <button type="button" aria-label={t('Una más', 'One more')} disabled={!free} onClick={() => onList(setCount(list, id, count + 1, limit))}><Plus /></button>
              </div>
              <button type="button" className="button" onClick={() => { onList(list.filter((x) => x.id !== id)); onIndex(0) }}>
                {t('Quitar', 'Remove')}<span className="sr-only"> {name}</span>
              </button>
              {details}
            </div>
          )
        })}
      </div>
      {free > 0 && list.length > 0 && (target
        ? <button type="button" className="button" onClick={() => onIndex(list.length)}>{add(free)}</button>
        : <p className="hint">{choose(free)}</p>)}
      {children(target?.id ?? null, pick)}
    </>
  )
}

type CountedProps = Props & { index: number; onSelect: (s: Selection) => void }

/** The later bonuses of each rune need more of them. */
function Runes({ build, gear, onChange, onSelect, index }: CountedProps) {
  const { runes } = build.gear
  return (
    <Counted
      list={runes}
      limit={RUNES}
      index={index}
      info={(id, count) => {
        const rune = gear.runes.find((r) => r.id === id)!
        return {
          name: rune.name,
          icon: rune.icon!,
          details: <ol>{rune.bonuses?.map((text, n) => <li key={n} data-missing={n >= count || undefined}>{text}</li>)}</ol>,
        }
      }}
      add={(free) => t(`Añadir otra runa (${free} ${free === 1 ? 'hueco' : 'huecos'})`, `Add another rune (${free} ${free === 1 ? 'slot' : 'slots'})`)}
      choose={(free) => t(
        `Elige otra runa para ${free === 1 ? 'el hueco que queda' : `los ${free} huecos que quedan`}.`,
        `Choose another rune for the ${free === 1 ? 'slot that is left' : `${free} slots that are left`}.`,
      )}
      onList={(list) => onChange(setRunes(build, list))}
      onIndex={(i) => onSelect({ kind: 'rune', index: i })}
    >
      {(target, pick) => (
        <Upgrades
          kind="rune"
          options={gear.runes.filter((r) => r.id === target || !runes.some((x) => x.id === r.id))}
          value={target}
          onPick={(id) => { if (id !== null) pick(id) }}
        />
      )}
    </Counted>
  )
}

function Infusions({ profession, build, onChange, onSelect, index }: CountedProps) {
  const limit = infusionLimit(profession, build)
  const list = fitting(build.gear.infusions, limit)
  if (!limit) return <p className="hint">{t('Las piezas exóticas no llevan infusiones.', "Exotic pieces don't take infusions.")}</p>
  return (
    <>
      <Counted
        list={list}
        limit={limit}
        index={index}
        info={(id, count) => ({ name: attribute(id), icon: ATTRIBUTE_ICONS[id], details: <p>{gainText({ [id]: count * INFUSION_POINTS })}</p> })}
        add={(free) => t(`Añadir otro atributo (${free} ${free === 1 ? 'hueco' : 'huecos'})`, `Add another attribute (${free} ${free === 1 ? 'slot' : 'slots'})`)}
        choose={(free) => t(
          `Elige otro atributo para ${free === 1 ? 'el hueco que queda' : `los ${free} huecos que quedan`}.`,
          `Choose another attribute for the ${free === 1 ? 'slot that is left' : `${free} slots that are left`}.`,
        )}
        onList={(next) => onChange(setInfusions(build, next))}
        onIndex={(i) => onSelect({ kind: 'infusion', index: i })}
      >
        {(target, pick) => (
          <Options
            stay
            columns={2}
            groups={[{
              options: INFUSIONS.filter((a) => a === target || !list.some((x) => x.id === a))
                .map((a) => ({ value: a, name: attribute(a), icon: ATTRIBUTE_ICONS[a], sub: t(`+${INFUSION_POINTS} cada una`, `+${INFUSION_POINTS} each`) })),
            }]}
            value={target}
            onPick={(id) => pick(id as string)}
          />
        )}
      </Counted>
    </>
  )
}
