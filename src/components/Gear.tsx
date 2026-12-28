import { useState, type ReactNode } from 'react'
import type { Stat, Upgrade } from '../../scripts/data/types.ts'
import { viewOf, type Build, type Profession } from '../game.ts'
import {
  addRune, ARMOUR, BREATHER, findSlot, freeRunes, removeRune, replaceRune, setAllStats, setRelic, setRuneCount, setSigil,
  setStat, statOptions, TRINKETS, weaponPieces, WEIGHTS, type Piece,
} from '../gear.ts'
import { say, t } from '../i18n.ts'
import type { Mode } from '../modes.ts'
import type { AllGear } from '../pvp.ts'
import type { Play } from '../state.ts'
import { attribute, ATTRIBUTE_IDS, byName, capital, listed, statName as nameOfStat, sumUp, upgradeName, weapon as weaponName } from '../words.ts'
import { WeaponOptions } from './Hud.tsx'
import { Icon, Options, Minus, Plus } from './Options.tsx'
import { moveWithArrows, Sheet, useNarrow } from './Popover.tsx'
import { GameText } from './Tooltip.tsx'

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
export const RELIC_AT = 3

/** What the middle is showing. */
type Selection =
  | { kind: 'all' }
  | { kind: 'piece'; piece: Piece }
  | { kind: 'weapon'; underwater: boolean; set: number; place?: string }
  | { kind: 'rune'; index: number }
  | { kind: 'sigil'; underwater: boolean; set: number; index: number }
  | { kind: 'relic' }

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

export const setName = (underwater: boolean, set: number) =>
  (underwater ? t(`Set acuático ${set + 1}`, `Aquatic set ${set + 1}`) : t(`Set ${set + 1}`, `Set ${set + 1}`))

/** Each piece where the game's equipment panel has it, and what is being changed in the middle. */
export function Gear(props: Props) {
  const { profession, build, gear, play } = props
  const [selection, setSelection] = useState<Selection>({ kind: 'all' })
  const [sheet, setSheet] = useState(false)
  const narrow = useNarrow()
  const select = (next: Selection) => { setSelection(next); setSheet(true) }
  const same = (other: Selection) => JSON.stringify(other) === JSON.stringify(selection) && (!narrow || sheet)
  const nameOf = (list: Upgrade[], id: number | null) => list.filter((u) => u.id === id).map(shortName)
  const relic = gear.relics.find((r) => r.id === build.gear.relic)
  const runes = build.gear.runes.flatMap(({ id, count }, index) => Array.from({ length: count }, () => ({ id, index })))
  const runeOn = (i: number) => (
    <Gem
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
              on={same({ kind: 'weapon', underwater, set, place })}
              dim={!used}
              extra={sigilText(sigils.flatMap((index) => nameOf(gear.sigils, view.gear.sigils[set][index])))}
              onClick={() => select({ kind: 'weapon', underwater, set, place })}
            >
              {sigils.map((index) => (
                <Gem
                  key={index}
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
    <div className="gear">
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
          <div>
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
          <Item name={relic?.name ?? t('Reliquia', 'Relic')} icon={relic?.icon} plain on={same({ kind: 'relic' })} label={relic && t('Reliquia', 'Relic')} onClick={() => select({ kind: 'relic' })} />
          {TRINKETS.slice(RELIC_AT).map((p) => piece(p))}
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

const titleOf = (s: Selection): string => {
  switch (s.kind) {
    case 'all': return t('Todo el equipo', 'All the gear')
    case 'piece': return say(s.piece.name)
    case 'weapon': return s.underwater ? setName(true, s.set) : t(`Set de armas ${s.set + 1}`, `Weapon set ${s.set + 1}`)
    case 'rune': return t('Runas', 'Runes')
    case 'sigil': return t(`Sello ${s.index + 1} del ${setName(s.underwater, s.set).toLowerCase()}`, `Sigil ${s.index + 1} of ${setName(s.underwater, s.set).toLowerCase()}`)
    case 'relic': return t('Reliquia', 'Relic')
  }
}

/** A piece with its combination; the runes and sigils on it are their own buttons. */
export function Item({ icon, name, stat, label, extra, on, dim, plain, onClick, children }: {
  icon?: string
  name: string
  stat?: Stat
  /** A second line for what has no combination. */
  label?: string
  /** The names of its sigils. */
  extra?: string
  on: boolean
  dim?: boolean
  /** Not an ascended piece, so it goes without the pink frame. */
  plain?: boolean
  onClick: () => void
  children?: ReactNode
}) {
  return (
    <div className="item" data-dim={dim || undefined}>
      <button type="button" aria-pressed={on} onClick={onClick}>
        {icon ? <img src={icon} alt="" className={plain ? 'plain' : undefined} /> : <span className="hole"><Plus /></span>}
        <span><b>{name}</b><small>{label ?? (stat ? statName(stat) : icon ? t('Sin atributos', 'No attributes') : t('Sin elegir', 'Not chosen'))}</small>{extra && <small>{extra}</small>}</span>
      </button>
      {children}
    </div>
  )
}

/** Their official text only has the PvE numbers. */
export const relicNote = (gear: AllGear, mode: Mode, id: number | null) => (mode !== 'pve' && gear.changing?.has(id ?? 0)
  ? t('El texto es el de PvE: en este modo cambia algún número.', 'This is the PvE text: some number is different in this mode.')
  : undefined)

type Kind = 'rune' | 'sigil' | 'relic'
const kindName = (kind: Kind) =>
  ({ rune: t('runa', 'rune'), sigil: t('sello', 'sigil'), relic: t('reliquia', 'relic') })[kind]

export function Gem({ upgrade, kind, on, onClick }: { upgrade?: Upgrade; kind: Kind; on: boolean; onClick: () => void }) {
  const name = upgrade ? `${capital(kindName(kind))}: ${upgrade.name}` : t(`Elegir ${kindName(kind)}`, `Choose ${kindName(kind)}`)
  return (
    <button type="button" className="gem" aria-pressed={on} aria-label={name} title={name} onClick={onClick}>
      {upgrade ? <img src={upgrade.icon} alt="" /> : <span className="hole"><Plus /></span>}
    </button>
  )
}

function Detail({ selection, ...props }: Props & { selection: Selection; onSelect: (s: Selection) => void }) {
  const { profession, build, gear, onChange, onView } = props
  switch (selection.kind) {
    case 'all': {
      const chosen = new Set(Object.values(build.gear.stats))
      const [only] = chosen
      return (
        <Stats
          key="all"
          hint={t(
            'La combinación que elijas va a todas las piezas y armas. Después puedes cambiar cada una.',
            'The combination you choose goes on every piece and weapon. You can change each one afterwards.',
          )}
          stats={gear.stats.filter((s) => s.slots.length === 4)}
          value={chosen.size === 1 ? only : null}
          onPick={(id) => onChange(setAllStats(build, id))}
        />
      )
    }
    case 'piece':
      return <PieceStats key={selection.piece.place} {...props} place={selection.piece.place} slot={selection.piece.slot} />
    case 'weapon': {
      const view = viewOf(build, selection.underwater)
      const pieces = weaponPieces(profession, view, selection.set)
      const piece = pieces.find((p) => p.place === selection.place) ?? pieces[0]
      return (
        <>
          <WeaponOptions profession={profession} gear={gear} view={view} set={selection.set} onView={onView} />
          {piece && (
            <>
              <h3>{t('Atributos', 'Attributes')}: {weaponName(piece.slot).toLowerCase()}</h3>
              <PieceStats key={piece.place} {...props} place={piece.place} slot={piece.slot} />
            </>
          )}
        </>
      )
    }
    case 'rune':
      return <Runes key="rune" {...props} index={selection.index} />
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
      return <Upgrades key="relic" kind="relic" options={gear.relics} value={build.gear.relic} note={relicNote(gear, build.mode, build.gear.relic)} onPick={(id) => onChange(setRelic(build, id))} />
  }
}

function PieceStats({ build, gear, onChange, place, slot }: Props & { place: string; slot: string }) {
  return (
    <Stats
      stats={statOptions(gear, slot)}
      value={build.gear.stats[place] ?? null}
      onPick={(id) => onChange(setStat(build, place, id))}
      onClear={() => onChange(setStat(build, place, null))}
    />
  )
}

function Stats({ stats, value, hint, onPick, onClear }: {
  stats: Stat[]
  value: number | null
  hint?: string
  onPick: (id: number) => void
  onClear?: () => void
}) {
  return (
    <>
      {hint && <p className="hint">{hint}</p>}
      <Options
        search={t('Buscar por nombre o atributo', 'Search by name or attribute')}
        columns={2}
        groups={[{ options: [...stats].sort(byName(statName)).map((s) => ({ value: s.id, name: statName(s), sub: statText(s) })) }]}
        value={value}
        onPick={(id) => onPick(id as number)}
        onClear={onClear}
      />
    </>
  )
}

const upgradeText = ({ bonuses, description }: Upgrade) => (bonuses ? sumUp(bonuses).join(' · ') : description ?? '').replace(/<[^>]+>/g, ' ')

/** A list of runes, sigils or relics to search by name or effect, with what is chosen on top. */
export function Upgrades({ kind, single = kind !== 'rune', options, value, note, onPick }: {
  kind: Kind
  /** The only one there is, so its details go on top. */
  single?: boolean
  options: Upgrade[]
  value: number | null
  /** About the chosen one. */
  note?: string
  onPick: (id: number | null) => void
}) {
  const chosen = options.find((o) => o.id === value)
  return (
    <>
      {chosen && single && (
        <div className="chosen">
          <Icon src={chosen.icon!} />
          <div><b>{chosen.name}</b>{chosen.bonuses
            ? <p>{sumUp(chosen.bonuses).join(' · ')}</p>
            : <p><GameText source={chosen.description ?? ''} /></p>}{note && <p className="hint">{note}</p>}</div>
        </div>
      )}
      <Options
        stay={!single}
        search={t(`Buscar ${kindName(kind)} por nombre o efecto`, `Search ${kindName(kind)}s by name or effect`)}
        columns={2}
        groups={[{ options: [...options].sort(byName(shortName)).map((o) => ({ value: o.id, name: shortName(o), icon: o.icon, sub: upgradeText(o) })) }]}
        value={value}
        onPick={(id) => onPick(id as number)}
        onClear={single ? () => onPick(null) : undefined}
      />
    </>
  )
}

/** Up to six runes in all, of one kind or several. The later bonuses of each need more of them. */
function Runes({ build, gear, onChange, onSelect, index }: Props & { index: number; onSelect: (s: Selection) => void }) {
  const { runes } = build.gear
  const free = freeRunes(build)
  const current = runes[index]
  const target = current ?? (free ? null : runes[0])
  const pick = (id: number) => {
    if (target) return onChange(replaceRune(build, target.id, id))
    onChange(addRune(build, id))
    onSelect({ kind: 'rune', index: runes.length })
  }
  return (
    <>
      <div className="runes">
        {runes.map(({ id, count }, i) => {
          const rune = gear.runes.find((r) => r.id === id)!
          return (
            <div key={id} className="rune" data-on={target?.id === id}>
              <button type="button" aria-pressed={target?.id === id} onClick={() => onSelect({ kind: 'rune', index: i })}>
                <Icon src={rune.icon!} /><b>{rune.name}</b>
              </button>
              <div className="stepper" role="group" aria-label={t(`Cantidad de ${rune.name}`, `Number of ${rune.name}`)}>
                <button type="button" aria-label={t('Una menos', 'One less')} disabled={count === 1} onClick={() => onChange(setRuneCount(build, id, count - 1))}><Minus /></button>
                <output>{t(`${count} de 6`, `${count} of 6`)}</output>
                <button type="button" aria-label={t('Una más', 'One more')} disabled={!free} onClick={() => onChange(setRuneCount(build, id, count + 1))}><Plus /></button>
              </div>
              <button type="button" className="button" onClick={() => { onChange(removeRune(build, id)); onSelect({ kind: 'rune', index: 0 }) }}>
                {t('Quitar', 'Remove')}<span className="sr-only"> {rune.name}</span>
              </button>
              <ol>{rune.bonuses?.map((text, n) => <li key={n} data-missing={n >= count || undefined}>{text}</li>)}</ol>
            </div>
          )
        })}
      </div>
      {free > 0 && runes.length > 0 && (target
        ? <button type="button" className="button" onClick={() => onSelect({ kind: 'rune', index: runes.length })}>{t(`Añadir otra runa (${free} ${free === 1 ? 'hueco' : 'huecos'})`, `Add another rune (${free} ${free === 1 ? 'slot' : 'slots'})`)}</button>
        : <p className="hint">{t(
          `Elige otra runa para ${free === 1 ? 'el hueco que queda' : `los ${free} huecos que quedan`}.`,
          `Choose another rune for the ${free === 1 ? 'slot that is left' : `${free} slots that are left`}.`,
        )}</p>)}
      <Upgrades
        kind="rune"
        options={gear.runes.filter((r) => r.id === target?.id || !runes.some((x) => x.id === r.id))}
        value={target?.id ?? null}
        onPick={(id) => { if (id !== null) pick(id) }}
      />
    </>
  )
}
