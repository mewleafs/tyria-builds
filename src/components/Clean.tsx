import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Stat, Upgrade } from '../../scripts/data/types.ts'
import type { Build, Profession } from '../game.ts'
import { ARMOUR, BREATHER, findSlot, isExotic, TRINKETS, weaponPieces, WEIGHTS } from '../gear.ts'
import { say, t } from '../i18n.ts'
import { ATTRIBUTE_ICONS } from '../icons.ts'
import { now as nowOf, type Cell, type Now } from '../now.ts'
import type { AllGear } from '../pvp.ts'
import type { Play } from '../state.ts'
import { petName, weapon } from '../words.ts'
import { Attributes } from './Attributes.tsx'
import { whoIs } from './Character.tsx'
import { exoticText, infusionText, RELIC_AT, shortName, statName } from './Gear.tsx'
import { Plain, weaponName } from './Hud.tsx'
import { Logo } from './Logo.tsx'
import { amuletName } from './PvpGear.tsx'
import { Strip } from './Traits.tsx'

/** How long the pointer has to rest before the way out hides, so that it isn't in the picture. */
const REST_MS = 2000

/** The whole build on one screen and nothing to press, for videos and screenshots. */
export function Clean({ profession, gear, build, now, play, onExit }: {
  profession: Profession
  gear: AllGear
  build: Build
  now: Now
  play: Play
  onExit: () => void
}) {
  const resting = useRest()
  const fit = useFit()
  const main = useRef<HTMLElement>(null)
  // On the view itself: on the button, its outline would be in the picture.
  useEffect(() => main.current!.focus({ preventScroll: true }), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onExit() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onExit])

  const { view } = now
  const who = whoIs(profession, build)
  const seen = (change: Partial<Play>) => nowOf(profession, build, { ...play, form: null, steps: {}, ...change }, gear)
  const bars: Bar[] = [
    ...oneInUse([0, 1].flatMap((set) => {
      const title = weaponName(view.weapons[set])
      return title ? [{ title, cells: seen({ set }).bar, used: play.set === set }] : []
    })),
    ...(profession.legends.length
      ? oneInUse([0, 1].flatMap((legend) => {
        const own = profession.legends.find((l) => l.id === view.legends[legend])
        return own ? [{ title: profession.skills.get(own.swap)!.name, cells: seen({ legend }).slots, used: play.legend === legend }] : []
      }))
      : view.skills.some((id) => id !== null) ? [{ title: t('Curación, utilidad y élite', 'Healing, utility and elite'), cells: seen({}).slots }] : []),
  ]
  const pets = view.pets.flatMap((id) => (id === null ? [] : profession.pets.get(id) ?? []))
  // Every elementalist attunes the same way, so that says nothing about the build.
  const keys = seen({}).keys.filter((k) => k.skill && !k.attunes)

  return (
    <main
      ref={main}
      tabIndex={-1}
      className="clean"
      data-resting={resting || undefined}
      data-fit={fit ? '' : undefined}
      style={{ '--fit': fit, '--bars': bars.length + (pets.length ? 1 : 0) } as CSSProperties}
    >
      <header>
        <img src={profession.icon} alt="" />
        <div>
          <h1>{who.name}</h1>
          <p>{[...who.rest, ...(play.underwater ? [t('Bajo el agua', 'Underwater')] : [])].join(' · ')}</p>
        </div>
        <button type="button" className="button" onClick={onExit}>{t('Salir', 'Exit')} <kbd>Esc</kbd></button>
        <p className="clean-brand"><Logo /><b>TyriaBuilds</b></p>
      </header>
      <div className="clean-main">
        <div className="clean-traits">
          <div className="specs">
            {build.specs.map((spec, line) => (spec ? <Strip key={line} profession={profession} spec={spec} /> : <i key={line} className="spec-blank" />))}
          </div>
          {keys.length > 0 && (
            <ul className="clean-keys" aria-label={t('Habilidades de profesión', 'Profession skills')}>
              {keys.map(({ key, skill, name, from }, i) => (
                <li key={i}>
                  <img src={skill!.icon as string} alt="" />
                  <span>{key && <kbd>{key}</kbd>} {name ?? skill!.name}{from && <small>{from}</small>}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <GearList profession={profession} gear={gear} view={view} />
        <Attributes profession={profession} now={now} stacks={play.boons} brief />
      </div>
      <div className="clean-bars">
        {bars.map(({ title, cells, used }, i) => (
          <section key={i}>
            <h2>{title}{used && <span className="up"> {t('en uso', 'in use')}</span>}</h2>
            <ul className="bar">{cells.map((cell) => (
              <li key={cell.key}>
                <Plain cell={{ key: cell.key, skill: cell.skill }} />
                {cell.chain && (
                  <p className="next">{cell.chain.steps.slice(1).map((s) => <img key={s.id} src={s.icon as string} alt={s.name} title={s.name} />)}</p>
                )}
              </li>
            ))}</ul>
          </section>
        ))}
        {pets.length > 0 && (
          <section>
            <h2>{t('Mascotas', 'Pets')}</h2>
            <ul className="bar">{pets.map((pet) => <li key={pet.id}><Plain cell={{ key: '', skill: pet, name: petName(pet.name) }} /></li>)}</ul>
          </section>
        )}
      </div>
    </main>
  )
}

interface Bar {
  title: string
  cells: Cell[]
  /** The numbers are for this one. */
  used?: boolean
}

/** With only one there is nothing to tell apart. */
const oneInUse = (bars: Bar[]) => (bars.length > 1 ? bars : bars.map((bar) => ({ ...bar, used: false })))

/** What each piece has, in the order of the game's panel. Without what isn't chosen. */
function GearList({ profession, gear, view }: { profession: Profession; gear: AllGear; view: Build }) {
  const statOf = (place: string) => gear.stats.find((s) => s.id === view.gear.stats[place])
  const find = (list: Upgrade[], id: number | null) => list.find((u) => u.id === id)
  const piece = ({ place, slot, name }: (typeof ARMOUR)[number]) => {
    if (!statOf(place)) return null
    const icons = findSlot(gear, slot).icon
    return <Line key={place} icon={icons[WEIGHTS[profession.id]] ?? icons.any} name={say(name)} exotic={isExotic(view, place)} stat={statOf(place)} />
  }
  const { pvp } = view
  const hasWeapons = view.weapons.some(({ main, off }) => main || off)
  const weapons = (sigils: Upgrade[], chosen: Build['gear']['sigils']) => hasWeapons && [0, 1].map((set) => (
    <ul key={set} className="clean-weapons">
      {weaponPieces(profession, view, set).map(({ place, slot, sigils: places }) => (
        <Line key={place} plain={view.mode === 'pvp' || !statOf(place)} icon={findSlot(gear, slot).icon.any} name={weapon(slot)} {...(view.mode === 'pvp' || !statOf(place) ? { text: weapon(slot) } : { stat: statOf(place), exotic: isExotic(view, place) })}>
          {places.flatMap((i) => find(sigils, chosen[set][i]) ?? []).map((sigil, i) => (
            <span key={i} className="clean-sigil"><img src={sigil.icon} alt="" />{shortName(sigil)}</span>
          ))}
        </Line>
      ))}
    </ul>
  ))
  if (view.mode === 'pvp') {
    const amulet = gear.pvp!.amulets.find((a) => a.id === pvp.amulet)
    const [rune, relic] = [find(gear.pvp!.runes, pvp.rune), find(gear.pvp!.relics, pvp.relic)]
    if (!amulet && !rune && !relic && !hasWeapons) return null
    return (
      <section className="sheet clean-gear" aria-label={t('Equipo', 'Gear')}>
        <ul>
          {amulet && <Line icon={amulet.icon} plain name={t('Amuleto', 'Amulet')} text={amuletName(amulet)} />}
          {rune && <Line icon={rune.icon} plain name={t('Runa', 'Rune')} text={shortName(rune)} />}
        </ul>
        <ul>{relic && <Line icon={relic.icon} plain name={t('Reliquia', 'Relic')} text={shortName(relic)} />}</ul>
        {weapons(gear.pvp!.sigils, pvp.sigils)}
      </section>
    )
  }
  const relic = find(gear.relics, view.gear.relic)
  const infusions = infusionText(profession, view)
  const runes = view.gear.runes.flatMap(({ id, count }) => {
    const rune = find(gear.runes, id)
    return rune ? [{ rune, count }] : []
  })
  const worn = [...(view.underwater ? [BREATHER, ...ARMOUR.filter((p) => p.place !== 'Helm')] : ARMOUR), ...TRINKETS].some((p) => statOf(p.place))
  if (!worn && !relic && !infusions && !runes.length && !hasWeapons) return null
  return (
    <section className="sheet clean-gear" aria-label={t('Equipo', 'Gear')}>
      <ul>
        {ARMOUR.map((p) => piece(view.underwater && p.place === 'Helm' ? BREATHER : p))}
        {runes.map(({ rune, count }) => <Line key={rune.id} icon={rune.icon} plain name={t('Runas', 'Runes')} text={`${shortName(rune)} (${count})`} />)}
      </ul>
      <ul>
        {TRINKETS.slice(0, RELIC_AT).map(piece)}
        {relic && <Line icon={relic.icon} plain name={t('Reliquia', 'Relic')} text={shortName(relic)} />}
        {TRINKETS.slice(RELIC_AT).map(piece)}
        {infusions && <Line icon={ATTRIBUTE_ICONS[view.gear.infusions[0].id]} plain name={t('Infusiones', 'Infusions')} text={infusions} />}
      </ul>
      {weapons(gear.sigils, view.gear.sigils)}
    </section>
  )
}

function Line({ icon, name, stat, text, plain, exotic, children }: {
  icon?: string
  /** Under the main text, unless they say the same. */
  name: string
  stat?: Stat
  text?: string
  plain?: boolean
  exotic?: boolean
  children?: ReactNode
}) {
  return (
    <li>
      <img src={icon} alt="" className={plain || exotic ? 'plain' : undefined} />
      <span><b>{text ?? statName(stat!)}</b>{text !== name && <small>{name}{exotic && ` · ${exoticText()}`}</small>}{children}</span>
    </li>
  )
}

/** The size of the picture, and the narrowest window that still shows it whole. */
const PICTURE = { width: 1600, height: 900, from: 1100 }

/** How much to scale the picture so that it fills the window. Nothing where it would be too small to read. */
function useFit() {
  const measure = () => (innerWidth < PICTURE.from ? undefined : Math.min(innerWidth / PICTURE.width, innerHeight / PICTURE.height))
  const [fit, setFit] = useState(measure)
  useEffect(() => {
    const onResize = () => setFit(measure())
    addEventListener('resize', onResize)
    return () => removeEventListener('resize', onResize)
  }, [])
  return fit
}

/** True after a while without moving the mouse. A finger never makes it true. */
function useRest() {
  const [resting, setResting] = useState(false)
  useEffect(() => {
    if (!matchMedia('(hover: hover)').matches) return
    let timer = setTimeout(() => setResting(true), REST_MS)
    const wake = () => {
      setResting(false)
      clearTimeout(timer)
      timer = setTimeout(() => setResting(true), REST_MS)
    }
    const events = ['pointermove', 'pointerdown', 'keydown'] as const
    for (const event of events) addEventListener(event, wake)
    return () => {
      clearTimeout(timer)
      for (const event of events) removeEventListener(event, wake)
    }
  }, [])
  return resting
}
