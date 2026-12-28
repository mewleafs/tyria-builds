import { useEffect, useMemo, useRef, useState } from 'react'
import type { GearFile, ProfessionFile } from '../scripts/data/types.ts'
import { Attributes } from './components/Attributes.tsx'
import { Character, Create } from './components/Character.tsx'
import { Gear } from './components/Gear.tsx'
import { Boons, Environment, Hud, weaponName, type HudProps } from './components/Hud.tsx'
import { Logo } from './components/Logo.tsx'
import { usePhone } from './components/Popover.tsx'
import { TooltipProvider, type Live } from './components/Tooltip.tsx'
import { Traits } from './components/Traits.tsx'
import { emptyBuild, fetchJson, fromView, setRace, toProfession, type Build, type Profession, type ProfessionSummary } from './game.ts'
import { activeTraits } from './gear.ts'
import { now as nowOf, strengthOf, swapTo, type Now } from './now.ts'
import { fromLink, toLink } from './link.ts'
import { newPlay, restore, type Play } from './state.ts'

interface Index {
  updated: string
  professions: ProfessionSummary[]
}

const VIEWS = { traits: 'Rasgos', gear: 'Equipo', skills: 'Habilidades', stats: 'Atributos' }
type View = keyof typeof VIEWS

/** The build of the link that opened the page, if it came with one. Without it, the page starts at the first screen. */
const opened = fromLink(location.hash)
const UNDO_LIMIT = 100

export function App() {
  const [index, setIndex] = useState<Index>()
  const [gear, setGear] = useState<GearFile>()
  const [chosen, setChosen] = useState(opened?.profession ?? null)
  const [race, setRaceChoice] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<Record<string, Profession>>({})
  const [builds, setBuilds] = useState<Record<string, Build>>({})
  const [past, setPast] = useState<{ id: string; build: Build }[]>([])
  const [play, setPlay] = useState<Play>(newPlay)
  const [view, setView] = useState<View>('traits')
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const phone = usePhone()
  /** A build from a link that still waits for its profession's data. */
  const waiting = useRef(opened)

  const show = (build: Build, id = chosen!) => {
    setBuilds((all) => ({ ...all, [id]: build }))
    setRaceChoice(build.race)
  }
  /** The first screen, for a new character. */
  const start = () => {
    waiting.current = undefined
    setChosen(null)
    setRaceChoice(null)
    setBuilds({})
    setPast([])
    setPlay(newPlay())
    setView('traits')
  }

  useEffect(() => {
    let current = true
    const get = async () => {
      const [{ professions }, items] = await Promise.all([
        index ?? fetchJson<Index>('index.json').then((i) => { setIndex(i); return i }),
        gear ?? fetchJson<GearFile>('gear.json').then((g) => { setGear(g); return g }),
      ])
      if (!chosen) return
      if (!professions.some((p) => p.id === chosen)) return start()
      if (loaded[chosen]) return
      const profession = toProfession(await fetchJson<ProfessionFile>(`professions/${chosen}.json`))
      if (!current) return
      if (waiting.current?.profession === chosen) {
        show(restore(profession, items, waiting.current.stored))
        waiting.current = undefined
      }
      setLoaded((all) => ({ ...all, [chosen]: profession }))
    }
    setFailed(false)
    get().catch(() => { if (current) setFailed(true) })
    return () => { current = false }
  }, [chosen, attempt])

  const profession = chosen ? loaded[chosen] : undefined
  // The race belongs to the character, so it stays when the profession changes.
  const build = useMemo(
    () => (profession ? setRace(profession, builds[profession.id] ?? emptyBuild(), race) : undefined),
    [profession, builds, race],
  )
  const now = useMemo(() => (profession && build && gear ? nowOf(profession, build, play, gear) : undefined), [profession, build, play, gear])

  // The address always holds the build on screen, so that reloading or sharing it brings it back.
  useEffect(() => {
    if (!build || waiting.current) return
    const link = toLink(chosen!, build)
    if (link !== location.hash) history.replaceState(null, '', link)
  }, [chosen, build])

  // Back and Forward, or a link pasted into this same tab.
  useEffect(() => {
    const onMove = () => {
      const next = fromLink(location.hash)
      if (!next) return start()
      const known = loaded[next.profession]
      waiting.current = known && gear ? undefined : next
      if (known && gear) show(restore(known, gear, next.stored), next.profession)
      setChosen(next.profession)
    }
    addEventListener('popstate', onMove)
    return () => removeEventListener('popstate', onMove)
  })

  // The whole page takes the profession's colour and the water's tint, with the browser's own scrollbar.
  useEffect(() => {
    if (chosen) document.documentElement.dataset.profession = chosen
    else delete document.documentElement.dataset.profession
    document.documentElement.toggleAttribute('data-water', play.underwater)
  }, [chosen, play.underwater])

  const setBuild = (next: Build) => {
    setPast((all) => [...all, { id: chosen!, build: build! }].slice(-UNDO_LIMIT))
    setBuilds((all) => ({ ...all, [chosen!]: next }))
    setRaceChoice(next.race)
  }
  const undoable = past.filter((p) => p.id === chosen)
  const undo = () => {
    const last = undoable.at(-1)
    if (!last) return
    setPast((all) => all.filter((p) => p !== last))
    setBuilds((all) => ({ ...all, [last.id]: last.build }))
    setRaceChoice(last.build.race)
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || (e.target as Element).matches('input[type=search]')) return
      e.preventDefault()
      undo()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  // Each of these is a step for the browser's Back button.
  const startAgain = () => {
    history.pushState(null, '', location.pathname + location.search)
    start()
    scrollTo(0, 0)
  }
  const pickProfession = (id: string) => {
    if (id === chosen) return
    waiting.current = undefined
    history.pushState(null, '', `#${id}`)
    scrollTo(0, 0)
    setChosen(id)
    setPlay((p) => ({ ...newPlay(), underwater: p.underwater, boons: p.boons }))
  }

  const live = useMemo<Live | null>(() => (profession && now && gear ? {
    traits: new Set(activeTraits(profession, now.view)),
    power: now.totals.attributes.Power,
    strength: (info) => strengthOf(gear, info as { slot?: unknown }),
  } : null), [profession, now, gear])

  const shownView: View = phone || view === 'gear' ? view : 'traits'

  return (
    <TooltipProvider live={live}>
      <Filters />
      <div className="app" data-view={shownView}>
        <header className="top">
          <a className="brand" href="./" onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); if (chosen) startAgain() }}>
            <Logo />
            <div>
              {profession ? <h1>TyriaBuilds</h1> : <b>TyriaBuilds</b>}
              <p>Fansite no oficial de Guild&nbsp;Wars&nbsp;2</p>
            </div>
          </a>
          {profession && build && index && (
            <>
              <Character
                professions={index.professions}
                profession={profession}
                build={build}
                onProfession={pickProfession}
                onRace={(id) => setBuild(setRace(profession, build, id))}
              />
              <Views phone={phone} view={shownView} onView={setView} />
              <div className="actions">
                <button type="button" className="button" disabled={!undoable.length} onClick={undo}>Deshacer</button>
                <button type="button" className="button" onClick={startAgain}>Nueva build</button>
              </div>
            </>
          )}
        </header>

        {failed ? (
          <main className="notice" role="alert">
            <p>No se pudieron cargar los datos. Revisa tu conexión y vuelve a intentarlo.</p>
            <button type="button" className="button" onClick={() => setAttempt(attempt + 1)}>Reintentar</button>
          </main>
        ) : !chosen && index ? (
          <Create professions={index.professions} race={race} onRace={setRaceChoice} onProfession={pickProfession} />
        ) : profession && build && now && gear ? (
          <Editor
            key={profession.id}
            view={shownView}
            phone={phone}
            profession={profession} gear={gear} build={build} now={now} play={play}
            onBuild={setBuild}
            onView={(next) => setBuild(fromView(build, next))}
            onPlay={setPlay}
          />
        ) : <main className="loading" role="status"><span className="sr-only">Cargando…</span><i /><i /><i /></main>}
      </div>

      <footer className="legal">
        <p>
          TyriaBuilds es un fansite no oficial, sin afiliación con ArenaNet ni NCSOFT.
          {index && ` Datos del juego: ${new Date(`${index.updated}T12:00`).toLocaleDateString('es', { dateStyle: 'long' })}.`}
        </p>
        <p lang="en">
          © ArenaNet LLC. All rights reserved. NCSOFT, ArenaNet, Guild Wars, Guild Wars 2, GW2, Heart of Thorns, Path of
          Fire, End of Dragons, Secrets of the Obscure, Janthir Wilds, Visions of Eternity, and all associated logos,
          designs, and composite marks are trademarks or registered trademarks of NCSOFT Corporation. All other
          trademarks are the property of their respective owners.
        </p>
      </footer>
    </TooltipProvider>
  )
}

function Editor({ view, phone, ...props }: HudProps & { view: View; phone: boolean }) {
  const { profession, gear, build, now, play, onBuild, onView, onPlay } = props
  return (
    <>
      <main className="window">
        {(view === 'traits' || view === 'gear') && (
          <div className="sheet" role="tabpanel" aria-label={VIEWS[view]}>
            {view === 'traits'
              ? <Traits profession={profession} build={build} onChange={onBuild} />
              : <Gear profession={profession} build={build} gear={gear} play={play} onChange={onBuild} onView={onView} />}
          </div>
        )}
        {(!phone || view === 'stats') && (
          <Attributes profession={profession} now={now} stacks={play.boons}>
            {phone && <Situation now={now} {...{ profession, build, play, onBuild, onPlay }} />}
          </Attributes>
        )}
      </main>
      {(!phone || view === 'skills') && <Hud {...props} />}
    </>
  )
}

/** On a phone the bar is in another view, so what changes the attributes is also here. */
function Situation({ now, play, onPlay, ...rest }: Omit<HudProps, 'gear' | 'onView'> & { now: Now }) {
  return (
    <div className="situation">
      <div className="segments" role="group" aria-label="Set de armas en uso">
        {now.view.weapons.map((set, i) => (
          <button key={i} type="button" aria-pressed={play.set === i} onClick={() => onPlay(swapTo(play, i))}>
            {i + 1}: {weaponName(set) ?? 'sin armas'}
          </button>
        ))}
      </div>
      <Environment play={play} onPlay={onPlay} {...rest} />
      <Boons now={now} play={play} onPlay={onPlay} />
    </div>
  )
}

function Views({ phone, view, onView }: { phone: boolean; view: View; onView: (view: View) => void }) {
  const shown = (Object.keys(VIEWS) as View[]).filter((v) => phone || v === 'traits' || v === 'gear')
  return (
    <div
      className="views"
      role="tablist"
      aria-label="Partes de la build"
      onKeyDown={(e) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
        if (!step) return
        const next = shown[(shown.indexOf(view) + step + shown.length) % shown.length]
        onView(next)
        e.currentTarget.querySelector<HTMLElement>(`[data-tab=${next}]`)?.focus()
      }}
    >
      {shown.map((v) => (
        <button key={v} type="button" role="tab" data-tab={v} aria-selected={v === view} tabIndex={v === view ? 0 : -1} onClick={() => { onView(v); scrollTo(0, 0) }}>
          {VIEWS[v]}
        </button>
      ))}
    </div>
  )
}

/** The rough painted edges: noise that pushes the straight ones around. */
function Filters() {
  return (
    <svg className="filters" colorInterpolationFilters="sRGB" width="0" height="0" aria-hidden="true">
      <filter id="edge" x="-2%" y="-5%" width="104%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency=".035 .06" numOctaves="3" seed="4" />
        <feDisplacementMap in="SourceGraphic" scale="7" />
      </filter>
      <filter id="brush" x="-10%" y="-20%" width="120%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency=".012 .19" numOctaves="3" seed="9" />
        <feDisplacementMap in="SourceGraphic" scale="22" />
      </filter>
    </svg>
  )
}
