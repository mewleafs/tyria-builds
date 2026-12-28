import { useRef, useState, type ReactNode } from 'react'
import type { GearFile, Stat, Upgrade } from '../../scripts/data/types.ts'
import type { Build, Profession } from '../game.ts'
import {
  addRune, ARMOUR, freeRunes, removeRune, replaceRune, setAllStats, setRelic, setRuneCount, setSigil, setStat,
  statOptions, TRINKETS, weaponPieces, type Piece,
} from '../gear.ts'
import { ATTRIBUTES, WEAPONS } from '../words.ts'
import { GameText } from './Tooltip.tsx'
import '../gear.css'

interface Props {
  profession: Profession
  build: Build
  gear: GearFile
  onChange: (build: Build) => void
}

/** "de berserker" → "Berserker", so that lists can be sorted and searched by the word that matters. */
const statName = ({ name }: Stat) => capital(name.replace(/^de /i, ''))
const capital = (text: string) => text[0].toUpperCase() + text.slice(1)
const byName = <T,>(name: (item: T) => string) => (a: T, b: T) => name(a).localeCompare(name(b), 'es')
const list = new Intl.ListFormat('es')

/** The attributes of a combination, the strongest first. */
function statText({ attributes }: Stat): string {
  if (attributes.length === Object.keys(ATTRIBUTES).length) return 'Todos los atributos'
  const sorted = [...attributes].sort((a, b) => b.multiplier + b.trinketValue / 1000 - a.multiplier - a.trinketValue / 1000)
  return capital(list.format(sorted.map((a) => ATTRIBUTES[a.attribute].toLowerCase())))
}

export function Gear(props: Props) {
  const { profession, build, gear, onChange } = props
  const chosen = new Set(Object.values(build.gear.stats))
  const used = gear.stats.filter((s) => chosen.has(s.id))
  const [changing, setChanging] = useState(false)
  const open = changing || !used.length
  const everywhere = gear.stats.filter((s) => s.slots.length === 4).sort(byName(statName))

  return (
    <section aria-labelledby="gear-title" className="gear">
      <div className="title-row">
        <h2 id="gear-title">Equipo</h2>
        {used.length > 0 && (
          <button type="button" className="quiet" aria-expanded={open} onClick={() => setChanging(!open)}>
            {open ? 'Cerrar' : 'Cambiar todo el equipo'}
          </button>
        )}
      </div>
      {open && (
        <div className="stat-chooser">
          <h3 id="all-stats">Elige una combinación para todo el equipo</h3>
          <div className="picker" role="group" aria-labelledby="all-stats">
            {everywhere.map((stat) => (
              <button
                key={stat.id}
                type="button"
                aria-pressed={used.length === 1 && used[0] === stat}
                onClick={() => { onChange(setAllStats(build, stat.id)); setChanging(false) }}
              >
                <span><b>{statName(stat)}</b><small>{statText(stat)}</small></span>
              </button>
            ))}
          </div>
        </div>
      )}
      {!open && (
        <ul className="stats-used">
          {used.map((stat) => <li key={stat.id}><b>{statName(stat)}:</b> {statText(stat).toLowerCase()}</li>)}
        </ul>
      )}

      <div className="gear-columns">
        <div>
          <h3>Armadura</h3>
          <Rows {...props} pieces={ARMOUR} />
          <Runes {...props} />
        </div>
        <div>
          <h3>Espaldar y abalorios</h3>
          <Rows {...props} pieces={TRINKETS} />
          <h3>Reliquia</h3>
          <UpgradeSlot
            kind="reliquia"
            options={gear.relics}
            value={build.gear.relic}
            onPick={(id) => onChange(setRelic(build, id))}
          />
        </div>
        <div>
          <h3>Armas y sellos</h3>
          {build.weapons.map((_, set) => {
            const weapons = weaponPieces(profession, build, set)
            return (
              <div key={set} className="gear-set" role="group" aria-label={`Set de armas ${set + 1}`}>
                {!weapons.length && <p className="hint">Set {set + 1}: elige antes sus armas, en la sección Armas.</p>}
                {weapons.map(({ place, slot, sigils }) => (
                  <div key={place}>
                    <Rows {...props} pieces={[{ place, slot, name: WEAPONS[slot] }]} label={`, set ${set + 1}`} />
                    {sigils.map((index) => (
                      <UpgradeSlot
                        key={index}
                        kind="sello"
                        options={gear.sigils}
                        value={build.gear.sigils[set][index]}
                        onPick={(id) => onChange(setSigil(build, set, index, id))}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/** One line per piece, with its combination. */
function Rows({ build, gear, onChange, pieces, label = '' }: Props & { pieces: Piece[]; label?: string }) {
  return (
    <ul className="pieces">
      {pieces.map(({ place, slot, name }) => (
        <li key={place}>
          <label>
            <span>{name}<span className="sr-only">{label}</span></span>
            <select
              value={build.gear.stats[place] ?? ''}
              onChange={(e) => onChange(setStat(build, place, e.target.value ? Number(e.target.value) : null))}
            >
              <option value="">Sin elegir</option>
              {statOptions(gear, slot).sort(byName(statName)).map((s) => <option key={s.id} value={s.id}>{statName(s)}</option>)}
            </select>
          </label>
        </li>
      ))}
    </ul>
  )
}

function Runes({ build, gear, onChange }: Props) {
  const { runes } = build.gear
  const free = freeRunes(build)
  const options = (own?: number) => gear.runes.filter((r) => r.id === own || !runes.some((x) => x.id === r.id))
  return (
    <>
      <h3>Runas</h3>
      {runes.map(({ id, count }, i) => (
        <UpgradeSlot
          key={i}
          kind="runa"
          options={options(id)}
          value={id}
          count={count}
          onPick={(next) => onChange(next === null ? removeRune(build, id) : replaceRune(build, id, next))}
        >
          <select
            className="count"
            aria-label={`Cantidad de ${gear.runes.find((r) => r.id === id)!.name}`}
            value={count}
            onChange={(e) => onChange(setRuneCount(build, id, Number(e.target.value)))}
          >
            {Array.from({ length: count + free }, (_, n) => <option key={n} value={n + 1}>×{n + 1}</option>)}
          </select>
        </UpgradeSlot>
      ))}
      {free > 0 && (
        <UpgradeSlot
          key={`new-${runes.length}`}
          kind="runa"
          empty={runes.length ? `Elegir otra runa para ${free === 1 ? 'el hueco que queda' : `los ${free} huecos que quedan`}` : undefined}
          options={options()}
          value={null}
          onPick={(id) => { if (id !== null) onChange(addRune(build, id)) }}
        />
      )}
    </>
  )
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const upgradeText = ({ bonuses, description }: Upgrade) => bonuses?.join(' · ') ?? description ?? ''

/** A rune, sigil or relic: what is chosen, with its text, and a list to search by name or effect. */
function UpgradeSlot({ kind, options, value, count, empty, onPick, children }: {
  kind: 'runa' | 'sello' | 'reliquia'
  options: Upgrade[]
  value: number | null
  /** How many runes of this kind there are: the later bonuses need more. */
  count?: number
  empty?: string
  onPick: (id: number | null) => void
  children?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const head = useRef<HTMLButtonElement>(null)
  const chosen = options.find((o) => o.id === value)
  const words = plain(search).split(/\s+/)
  const found = options
    .filter((o) => { const text = plain(`${o.name} ${upgradeText(o)}`); return words.every((w) => text.includes(w)) })
    .sort(byName((o) => o.name))
  const close = () => {
    setOpen(false)
    setSearch('')
    head.current?.focus() // The list with the focus is about to go.
  }
  const pick = (id: number | null) => { onPick(id); close() }

  return (
    <div className="upgrade">
      <div className="upgrade-head">
        <button ref={head} type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {chosen ? <img src={chosen.icon} alt="" width="40" height="40" /> : <span className="hole"><Plus /></span>}
          <span>{chosen?.name ?? empty ?? `Elegir ${kind}`}</span>
        </button>
        {children}
      </div>
      {chosen?.bonuses && (
        <ol className="bonuses">
          {chosen.bonuses.map((text, i) => <li key={i} className={i < count! ? undefined : 'missing'}>{text}</li>)}
        </ol>
      )}
      {chosen?.description && <p className="upgrade-text"><GameText source={chosen.description} /></p>}
      {open && (
        <div className="upgrade-chooser">
          <div className="upgrade-search">
            <input
              type="search"
              autoFocus
              placeholder="Buscar por nombre o efecto"
              aria-label={`Buscar ${kind} por nombre o efecto`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape' && !search) close() }}
            />
            {chosen && <button type="button" className="quiet" onClick={() => pick(null)}>Quitar</button>}
          </div>
          <div className="picker" role="group" aria-label={`Opciones de ${kind}`}>
            {found.map((option) => (
              <button key={option.id} type="button" aria-pressed={option.id === value} onClick={() => pick(option.id)}>
                <img src={option.icon} alt="" width="40" height="40" loading="lazy" />
                <span><b>{option.name}</b><small><GameText source={upgradeText(option)} /></small></span>
              </button>
            ))}
            {!found.length && <p>No hay ninguna {kind === 'sello' ? 'opción' : kind} con ese texto.</p>}
          </div>
        </div>
      )}
    </div>
  )
}

function Plus() {
  return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
}
