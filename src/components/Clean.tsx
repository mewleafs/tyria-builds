import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { Upgrade } from '../../scripts/data/types.ts'
import { useLayer } from '../back.ts'
import { longNeeds, saysNeeds, type Needs } from '../expansions.ts'
import type { Build, Profession } from '../game.ts'
import { ARMOUR, BREATHER, coreOf, findSlot, isExotic, TRINKETS, weaponPieces, WEIGHTS } from '../gear.ts'
import { say, t } from '../i18n.ts'
import { ATTRIBUTE_ICONS } from '../icons.ts'
import { now as nowOf, type Cell, type Now } from '../now.ts'
import type { AllGear } from '../pvp.ts'
import type { Play } from '../state.ts'
import { attunedTo, capital, legendName, petName, weapon } from '../words.ts'
import { Attributes } from './Attributes.tsx'
import { whoIs } from './Character.tsx'
import { coreText, exoticText, infusionText, kindName, shortName, statName } from './Gear.tsx'
import { Plain, weaponName } from './Hud.tsx'
import { Logo } from './Logo.tsx'
import { amuletName } from './PvpGear.tsx'
import { Strip } from './Traits.tsx'

/** How long the pointer has to rest before the way out hides, so that it isn't in the picture. */
const REST_MS = 2000

/** The whole build on one screen and nothing to press, for videos and screenshots. */
export function Clean({ profession, gear, build, needs, now, play, onExit }: {
  profession: Profession
  gear: AllGear
  build: Build
  needs: Needs
  now: Now
  play: Play
  onExit: () => void
}) {
  useLayer(onExit)
  const resting = useRest()
  const fit = useFit()
  const main = useRef<HTMLElement>(null)
  // On the view itself: on the button, its outline would be in the picture.
  useEffect(() => main.current!.focus({ preventScroll: true }), [])
  // A build with a lot to say, such as many boons on, gets smaller letters before it goes out of the picture.
  useLayoutEffect(() => {
    const picture = main.current!
    const measure = () => {
      const height = () => picture.getBoundingClientRect().height
      picture.removeAttribute('data-dense')
      picture.style.removeProperty('--shrink')
      if (fit === undefined || height() <= innerHeight + 1) return
      picture.setAttribute('data-dense', '')
      // And if that isn't enough, such as with five combinations of attributes, the whole picture shrinks a little.
      for (let shrink = 1, i = 0; i < 3 && height() > innerHeight + 1; i++) {
        shrink *= innerHeight / height()
        picture.style.setProperty('--shrink', String(shrink))
      }
    }
    measure()
    document.fonts.ready.then(measure)
  }, [fit, build, play])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onExit() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onExit])

  const { view } = now
  const who = whoIs(profession, build)
  const seen = (change: Partial<Play>) => nowOf(profession, build, { ...play, form: null, steps: {}, ...change }, gear)
  /** The weapon skills of both sets, and the numbers, are the ones of the open attunement. */
  const element = profession.id === 'Elementalist' ? attunedTo(now.attunements) : undefined
  const bars: Bar[] = [
    ...oneInUse([0, 1].flatMap((set) => {
      const title = weaponName(view.weapons[set])
      return title ? [{ title, cells: seen({ set }).bar, used: play.set === set, element, isWeapons: true }] : []
    })),
    ...(profession.legends.length
      ? oneInUse([0, 1].flatMap((legend) => {
        const own = profession.legends.find((l) => l.id === view.legends[legend])
        return own ? [{ title: legendName(profession.skills.get(own.swap)!.name), cells: seen({ legend }).slots, used: play.legend === legend }] : []
      }))
      : view.skills.some((id) => id !== null) ? [{ title: t('Curación, utilidad y élite', 'Healing, utility and elite'), cells: seen({}).slots }] : []),
  ]
  const pets = view.pets.flatMap((id) => (id === null ? [] : profession.pets.get(id) ?? []))
  // Every elementalist attunes the same way, so that says nothing about the build.
  const keys = seen({}).keys.filter((k) => k.skill && !k.attunes)
  /** With a form open, the numbers are the form's, not the weapons'. */
  const inUse = now.form && keys.find((k) => k.opens === now.form!.id)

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
          <p>{[...who.rest, ...(play.underwater ? [t('Bajo el agua', 'Underwater')] : [])].join(', ')}{saysNeeds(build, needs) && <span>. {longNeeds(needs)}</span>}</p>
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
                  <span>{key && <kbd>{key}</kbd>} {name ?? skill!.name}{keys[i] === inUse && <b className="up"> {t('en uso', 'in use')}</b>}{from && <small>{from}</small>}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <GearList profession={profession} gear={gear} view={view} />
        <Attributes profession={profession} now={now} stacks={play.boons} brief />
      </div>
      <div className="clean-bars">
        {bars.map(({ title, cells, used, element, isWeapons }, i) => (
          <section key={i}>
            <h2>
              {title}
              {used && !(inUse && isWeapons) ? <span className="up"> {element && `${element} `}{t('en uso', 'in use')}</span> : element && <span className="attuned"> {element}</span>}
            </h2>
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
            <ul className="bar">{pets.map((pet) => <li key={pet.id}><Plain cell={{ key: '', skill: pet, name: petName(pet.name), zoom: true }} /></li>)}</ul>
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
  /** The attunement of its skills. */
  element?: string
  isWeapons?: boolean
}

/** With only one there is nothing to tell apart, except the attunement. */
const oneInUse = (bars: Bar[]) => (bars.length > 1 ? bars : bars.map((bar) => ({ ...bar, used: Boolean(bar.element) })))

/**
 * The attributes once, over the pieces that have them: most builds repeat the same ones, and a video needs big letters
 * more than it needs the name of each piece. Without what isn't chosen.
 */
function GearList({ profession, gear, view }: { profession: Profession; gear: AllGear; view: Build }) {
  const find = (list: Upgrade[], id: number | null) => list.find((u) => u.id === id)
  const { pvp } = view
  const isPvp = view.mode === 'pvp'
  const sigils = (list: Upgrade[], chosen: Build['gear']['sigils']) => [0, 1].flatMap((set) => {
    const pieces = weaponPieces(profession, view, set)
    const own = pieces.flatMap((p) => p.sigils).flatMap((i) => find(list, chosen[set][i]) ?? [])
    return own.length ? [<Line key={set} icons={own.map((s) => s.icon)} name={weaponName(view.weapons[set])!} text={own.map(shortName).join(', ')} />] : []
  })
  if (isPvp) {
    const amulet = gear.pvp!.amulets.find((a) => a.id === pvp.amulet)
    const [rune, relic] = [find(gear.pvp!.runes, pvp.rune), find(gear.pvp!.relics, pvp.relic)]
    const own = sigils(gear.pvp!.sigils, pvp.sigils)
    if (!amulet && !rune && !relic && !own.length) return null
    return (
      <section className="sheet clean-gear" aria-label={t('Equipo', 'Gear')}>
        <ul>
          {amulet && <Line icons={[amulet.icon]} name={t('Amuleto', 'Amulet')} text={amuletName(amulet)} />}
          {rune && <Line icons={[rune.icon]} name={t('Runa', 'Rune')} text={shortName(rune)} />}
          {relic && <Line icons={[relic.icon]} name={t('Reliquia', 'Relic')} text={relic.name} />}
          {own}
        </ul>
      </section>
    )
  }
  const pieces = [
    ...ARMOUR.map((p) => (view.underwater && p.place === 'Helm' ? BREATHER : p)).map((p) => ({ ...p, name: say(p.name) })),
    ...TRINKETS.map((p) => ({ ...p, name: say(p.name) })),
    ...[0, 1].flatMap((set) => weaponPieces(profession, view, set).map((p) => ({ ...p, name: weapon(p.slot) }))),
  ].flatMap(({ place, slot, name }) => {
    const stat = gear.stats.find((s) => s.id === view.gear.stats[place])
    const icons = findSlot(gear, slot).icon
    return stat ? [{ place, name, stat, exotic: isExotic(view, place), icon: icons[WEIGHTS[profession.id]] ?? icons.any }] : []
  })
  const groups = [...Map.groupBy(pieces, (p) => `${p.stat.id}${p.exotic}`).values()].sort((a, b) => b.length - a.length)
  const relic = find(gear.relics, view.gear.relic)
  const infusions = infusionText(profession, view)
  const runes = view.gear.runes.flatMap(({ id, count }) => {
    const rune = find(gear.runes, id)
    return rune ? [{ rune, count }] : []
  })
  const own = sigils(gear.sigils, view.gear.sigils)
  const eaten = (['food', 'utility'] as const).flatMap((kind) => {
    const chosen = find(gear[kind], view.gear[kind])
    return chosen ? [<Line key={kind} icons={[chosen.icon]} name={capital(kindName(kind))} text={chosen.name} />] : []
  })
  const core = coreOf(view, gear)
  const hasLines = runes.length > 0 || core || relic || infusions || own.length > 0 || eaten.length > 0
  if (!groups.length && !hasLines) return null
  return (
    <section className="sheet clean-gear" aria-label={t('Equipo', 'Gear')}>
      {groups.map((group) => (
        <div key={group[0].place} className="clean-stat" data-few={group.length < 3 || undefined}>
          <h2>{statName(group[0].stat)}{group[0].exotic && <small>, {exoticText()}</small>}</h2>
          <p>{group.map(({ place, name, icon, exotic }) => <img key={place} src={icon} alt={name} title={name} className={exotic ? 'plain' : undefined} />)}</p>
        </div>
      ))}
      {hasLines && (
        <ul>
          {runes.map(({ rune, count }) => <Line key={rune.id} icons={[rune.icon]} name={t('Runas', 'Runes')} text={`${shortName(rune)} (${count})`} />)}
          {relic && <Line icons={[relic.icon]} name={t('Reliquia', 'Relic')} text={relic.name} />}
          {infusions && <Line icons={[ATTRIBUTE_ICONS[view.gear.infusions[0].id]]} name={t('Infusiones', 'Infusions')} text={infusions} />}
          {own}
          {eaten}
          {core && <Line icons={[core.icon]} name={coreText(core)} text={core.name} />}
        </ul>
      )}
    </section>
  )
}

function Line({ icons, name, text }: { icons: (string | undefined)[]; name: string; text: string }) {
  return (
    <li>
      <span className="clean-icons">{icons.map((icon, i) => <img key={i} src={icon} alt="" />)}</span>
      <span><b>{text}</b><small>{name}</small></span>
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
