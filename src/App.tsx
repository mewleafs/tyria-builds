import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { GearFile, ProfessionFile } from '../scripts/data/types.ts'
import { Attributes } from './components/Attributes.tsx'
import { fromCode, type BuildCode } from './build-code.ts'
import { Character, CharacterName, Create, Menu, whoIs } from './components/Character.tsx'
import { Clean } from './components/Clean.tsx'
import { Gains } from './components/Gains.tsx'
import { Gear } from './components/Gear.tsx'
import { Environment, Hud, SkillStrip, weaponName, type HudProps } from './components/Hud.tsx'
import { Logo } from './components/Logo.tsx'
import { PvpGear } from './components/PvpGear.tsx'
import { usePhone } from './components/Popover.tsx'
import { Share } from './components/Share.tsx'
import { TooltipProvider, type Live } from './components/Tooltip.tsx'
import { Traits } from './components/Traits.tsx'
import { emptyBuild, fetchJson, fromView, setRace, toProfession, type Build, type Profession, type ProfessionSummary } from './game.ts'
import { activeTraits } from './gear.ts'
import { addressIn, lang, rememberLang, setLang, t, titleFor, type Lang, type Pair, say } from './i18n.ts'
import { inMode } from './live.ts'
import type { Mode, ModesFile, PvpFile } from './modes.ts'
import { now as nowOf, strengthOf, swapTo, type Now } from './now.ts'
import { setMode, withPvp, type AllGear } from './pvp.ts'
import { fromLink, toLink, type Link } from './link.ts'
import { newPlay, restore, type Play } from './state.ts'

interface Index {
  updated: string
  professions: ProfessionSummary[]
}

/** The saved data in one language, with the professions opened so far. */
interface Data {
  lang: Lang
  index: Index
  gear: AllGear
  /** What the skills and traits do in each mode. */
  modes: ModesFile
  professions: Record<string, Profession>
}

/** Without any choice but what it's for. */
const isBlank = (profession: Profession, build: Build) =>
  toLink(profession, build) === toLink(profession, { ...emptyBuild(), race: build.race, mode: build.mode })

type View = 'traits' | 'gear' | 'skills' | 'stats'
const VIEWS: Record<View, Pair> = {
  traits: ['Rasgos', 'Traits'], gear: ['Equipo', 'Gear'], skills: ['Habilidades', 'Skills'], stats: ['Atributos', 'Attributes'],
}

/** The build of the link that opened the page, if it came with one. Without it, the page starts at the first screen. */
const opened = fromLink(location.hash)
const UNDO_LIMIT = 100

interface Step {
  id: string
  build: Build
}

interface Waiting {
  profession: string
  /** What the link or the code says, still to be checked with `restore`. */
  read: (profession: Profession) => unknown
  isWhole?: Link['isWhole']
}

/** What went wrong with a link: nothing could be read, or only a part. */
type Damage = 'all' | 'part'
const isBroken = () => location.hash.length > 1 && !fromLink(location.hash)

export function App() {
  const [data, setData] = useState<Data>()
  /** The language asked for. The page stays in the old one until its data is here. */
  const [language, setLanguage] = useState(lang)
  const [chosen, setChosen] = useState(opened?.profession ?? null)
  const [race, setRaceChoice] = useState<string | null>(null)
  /** The one chosen on the first screen, for new builds. */
  const [firstMode, setFirstMode] = useState<Mode>('pve')
  const [builds, setBuilds] = useState<Record<string, Build>>({})
  const [past, setPast] = useState<Step[]>([])
  const [future, setFuture] = useState<Step[]>([])
  const [damage, setDamage] = useState<Damage | null>(isBroken() ? 'all' : null)
  /** A damaged link stays in the address until the first change, for whoever wants to look at it. */
  const keepsAddress = useRef(false)
  const [chosenPlay, setPlay] = useState<Play>(newPlay)
  const [view, setView] = useState<View>('traits')
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const phone = usePhone()
  /** A build from a link that still waits for its profession's data. */
  const waiting = useRef<Waiting | undefined>(opened && { profession: opened.profession, read: () => opened.stored, isWhole: opened.isWhole })
  const [clean, setClean] = useState(false)

  const show = (build: Build, id = chosen!) => {
    setBuilds((all) => ({ ...all, [id]: build }))
    setRaceChoice(build.race)
  }
  /** One that comes from a link. Says if something was missing. */
  const showLinked = (profession: Profession, build: Build, isWhole?: Link['isWhole']) => {
    const whole = !isWhole || isWhole(profession, build)
    keepsAddress.current = !whole
    setDamage(whole ? null : 'part')
    show(build, profession.id)
  }
  /** The first screen, for another character. The builds of the rest are still there. */
  const start = (damage: Damage | null = null) => {
    waiting.current = undefined
    setChosen(null)
    setRaceChoice(null)
    setFirstMode('pve')
    setPlay(newPlay())
    setView('traits')
    setClean(false)
    setDamage(damage)
  }

  useEffect(() => {
    let current = true
    const get = async () => {
      const old = data?.lang === language ? data : undefined
      const load = async () => {
        const [index, own, pvp, modes] = await Promise.all([
          fetchJson<Index>(`${language}/index.json`), fetchJson<GearFile>(`${language}/gear.json`),
          fetchJson<PvpFile>('pvp.json'), fetchJson<ModesFile>('modes.json'),
        ])
        return { index, modes, gear: { ...withPvp(own, pvp, language), changing: new Set(Object.keys(modes.relics).map(Number)) } }
      }
      const { index, gear, modes } = old ?? await load()
      const exists = chosen !== null && index.professions.some((p) => p.id === chosen)
      const professions = { ...old?.professions }
      if (exists) professions[chosen] ??= toProfession(await fetchJson<ProfessionFile>(`${language}/professions/${chosen}.json`))
      if (!current) return
      if (language !== lang()) setLang(language)
      setData({ lang: language, index, gear, modes, professions })
      if (chosen && !exists) return start('all')
      if (chosen && waiting.current?.profession === chosen) {
        const { read, isWhole } = waiting.current
        showLinked(professions[chosen], restore(professions[chosen], gear, read(professions[chosen])), isWhole)
        waiting.current = undefined
      }
    }
    setFailed(false)
    get().catch(() => { if (current) setFailed(true) })
    return () => { current = false }
  }, [chosen, attempt, language])

  const { index, gear, modes } = data ?? {}
  const base = chosen ? data?.professions[chosen] : undefined
  const mode = (chosen && builds[chosen]?.mode) || firstMode
  const profession = useMemo(() => base && modes && inMode(base, mode, modes), [base, mode, modes])
  // The race belongs to the character, so it stays when the profession changes.
  const build = useMemo(
    () => (profession ? setRace(profession, builds[profession.id] ?? { ...emptyBuild(), mode }, race) : undefined),
    [profession, builds, race, mode],
  )
  /** PvP maps have no underwater combat. */
  const play = useMemo(() => (mode === 'pvp' ? { ...chosenPlay, underwater: false } : chosenPlay), [chosenPlay, mode])
  const now = useMemo(() => (profession && build && gear ? nowOf(profession, build, play, gear) : undefined), [profession, build, play, gear])

  // The address always holds the build on screen, so that reloading or sharing it brings it back.
  useEffect(() => {
    if (!profession || !build || waiting.current || keepsAddress.current) return
    const link = toLink(profession, build)
    if (link !== location.hash) history.replaceState(null, '', link)
  }, [profession, build])

  // It also says the language, on the first screen too.
  useEffect(() => {
    const address = addressIn(language, location)
    if (address !== location.pathname + location.search + location.hash) history.replaceState(null, '', address)
  })

  const title = titleFor(profession && build && whoIs(profession, build).name)
  useEffect(() => { document.title = title }, [title])

  // Back and Forward, or a link pasted into this same tab.
  useEffect(() => {
    const onMove = () => {
      const next = fromLink(location.hash)
      if (!next) return start(isBroken() ? 'all' : null)
      const known = data?.professions[next.profession]
      waiting.current = known && gear ? undefined : { profession: next.profession, read: () => next.stored, isWhole: next.isWhole }
      setClean(false)
      if (known && gear) showLinked(known, restore(known, gear, next.stored), next.isWhole)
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

  const remember = (step: Step) => (all: Step[]) => [...all, step].slice(-UNDO_LIMIT)
  const change = (next: Build) => {
    keepsAddress.current = false
    setDamage(null)
    show(next)
  }
  const setBuild = (next: Build) => {
    setPast(remember({ id: chosen!, build: build! }))
    setFuture((all) => all.filter((step) => step.id !== chosen))
    change(next)
  }
  const undoable = past.findLast((step) => step.id === chosen)
  const redoable = future.findLast((step) => step.id === chosen)
  const undo = () => {
    if (!undoable) return
    setPast((all) => all.filter((step) => step !== undoable))
    setFuture(remember({ id: chosen!, build: build! }))
    change(undoable.build)
  }
  const redo = () => {
    if (!redoable) return
    setFuture((all) => all.filter((step) => step !== redoable))
    setPast(remember({ id: chosen!, build: build! }))
    change(redoable.build)
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (!['z', 'y'].includes(key) || !(e.ctrlKey || e.metaKey) || (e.target as Element).matches('input:not([type=range])')) return
      e.preventDefault()
      if (key === 'y' || e.shiftKey) redo()
      else undo()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  // Each of these is a step for the browser's Back button.
  const goToStart = () => {
    history.pushState(null, '', location.pathname + location.search)
    start()
    scrollTo(0, 0)
  }
  /** Only the build on screen is left behind, and undoing brings it back. */
  const newBuild = () => {
    if (!profession || !build) return goToStart()
    if (!isBlank(profession, build)) setPast(remember({ id: profession.id, build }))
    setBuilds(({ [profession.id]: _, ...rest }) => rest)
    goToStart()
  }
  const pickProfession = (id: string) => {
    if (id === chosen) return
    waiting.current = undefined
    keepsAddress.current = false
    setDamage(null)
    // Without another race, one from the first screen comes back with its own.
    if (!chosen && !race && builds[id]) setRaceChoice(builds[id].race)
    history.pushState(null, '', `#${id}`)
    scrollTo(0, 0)
    setChosen(id)
    // A new build is for the mode you were in. One that was already there keeps its own.
    setBuilds((all) => (all[id] ? all : { ...all, [id]: { ...emptyBuild(), mode } }))
    setPlay((p) => ({ ...newPlay(), underwater: p.underwater, boons: p.boons }))
  }

  /** A code for another profession goes to that one's build, and Back returns to this one. */
  const openCode = (code: BuildCode) => {
    const id = index?.professions.find((p) => p.code === code.profession)?.id
    if (!id || !gear) return
    if (id === chosen) return setBuild(restore(profession!, gear, fromCode(profession!, code, build!)))
    const old = builds[id]
    if (old) setPast(remember({ id, build: old }))
    const read = (p: Profession) => fromCode(p, code, { ...(old ?? { ...emptyBuild(), mode }), race: race ?? (chosen ? null : old?.race ?? null) })
    const known = data?.professions[id]
    pickProfession(id)
    if (known) show(restore(known, gear, read(known)), id)
    else waiting.current = { profession: id, read }
  }

  const live = useMemo<Live | null>(() => (profession && now && gear ? {
    traits: new Set(activeTraits(profession, now.view)),
    power: now.totals.attributes.Power,
    traitName: (id) => profession.traits.get(id)?.name ?? '',
    strength: (info) => strengthOf(profession, now.view, gear, play.set, info as { slot?: unknown }),
  } : null), [profession, now, gear, play.set])

  const character = profession && build && index && {
    professions: index.professions,
    profession,
    build,
    onProfession: pickProfession,
    onRace: (id: string | null) => setBuild(setRace(profession, build, id)),
    onMode: (next: Mode) => setBuild(setMode(profession, build, next)),
  }
  const languages = <Languages chosen={language} onChoose={(next) => { rememberLang(next); setLanguage(next) }} />
  const exitClean = useCallback(() => {
    flushSync(() => setClean(false))
    document.querySelector<HTMLElement>('.share-button')?.focus({ preventScroll: true })
  }, [])
  const openView = (next: View) => { setView(next); scrollTo(0, 0) }

  const shownView: View = phone || view === 'gear' ? view : 'traits'

  return (
    <TooltipProvider live={live}>
      <Filters />
      {clean && profession && build && now && gear ? (
        <Clean profession={profession} gear={gear} build={build} now={now} play={play} onExit={exitClean} />
      ) : (
      <div className="app" data-view={shownView}>
        {character && !phone && (
          <button type="button" className="button skip" onClick={() => document.querySelector<HTMLElement>('.hud')?.focus()}>
            {t('Ir a la barra de habilidades', 'Skip to the skill bar')}
          </button>
        )}
        <header className="top">
          <a className="brand" href="./" onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); if (chosen) goToStart() }}>
            <Logo />
            <div>
              {profession ? <h1>TyriaBuilds</h1> : <b>TyriaBuilds</b>}
              <p>{t('Fansite no oficial de Guild\u00A0Wars\u00A02', 'Unofficial Guild\u00A0Wars\u00A02 fansite')}</p>
            </div>
          </a>
          {character && (
            <>
              {phone ? <CharacterName {...character} /> : <Character {...character} />}
              <Views phone={phone} view={shownView} onView={openView} />
              <div className="actions">
                {!phone && (
                  <>
                    <button type="button" className="button" disabled={!undoable} title={t('Ctrl+Z. Rehacer: Ctrl+Y', 'Ctrl+Z. Redo: Ctrl+Y')} onClick={undo}>{t('Deshacer', 'Undo')}</button>
                    <button type="button" className="button" onClick={newBuild}>{t('Nueva build', 'New build')}</button>
                  </>
                )}
                <Share profession={character.profession} build={character.build} onCode={openCode} onClean={() => { setClean(true); scrollTo(0, 0) }} />
                {phone && <Menu {...character} onUndo={undoable && undo} onRedo={redoable && redo} onNew={newBuild}>{languages}</Menu>}
              </div>
            </>
          )}
          {!(phone && character) && languages}
        </header>

        {damage && !failed && <Damaged damage={damage} onClose={() => setDamage(null)} />}

        {failed ? (
          <main className="notice" role="alert">
            <p>{t('No se pudieron cargar los datos. Revisa tu conexión y vuelve a intentarlo.', "The data couldn't be loaded. Check your connection and try again.")}</p>
            <button type="button" className="button" onClick={() => setAttempt(attempt + 1)}>{t('Reintentar', 'Try again')}</button>
          </main>
        ) : !chosen && index ? (
          <Create
            professions={index.professions} saved={Object.keys(builds).filter((id) => data!.professions[id] && !isBlank(data!.professions[id], builds[id]))} mode={firstMode} race={race}
            onCode={openCode} onMode={setFirstMode} onRace={setRaceChoice} onProfession={pickProfession}
          />
        ) : profession && build && now && gear ? (
          <Editor
            key={profession.id}
            view={shownView}
            phone={phone}
            profession={profession} gear={gear} build={build} now={now} play={play}
            onBuild={setBuild}
            onView={(next) => setBuild(fromView(build, next))}
            onPlay={setPlay}
            onSkills={() => openView('skills')}
          />
        ) : <main className="loading" role="status"><span className="sr-only">{t('Cargando…', 'Loading…')}</span><i /><i /><i /></main>}
      </div>
      )}

      <footer className="legal">
        <Credits />
        <p>
          {t(
            'TyriaBuilds es un fansite no oficial, sin afiliación con ArenaNet ni NCSOFT.',
            'TyriaBuilds is an unofficial fansite, not affiliated with ArenaNet or NCSOFT.',
          )}
          {' '}{t('Números de PvP y WvW', 'PvP and WvW numbers')}: <a href="https://wiki.guildwars2.com/" target="_blank" rel="noopener">Guild Wars 2 Wiki</a>.
          {' '}{t('Iconos de razas', 'Race icons')}: <a href="https://wiki.guildwars2.com/wiki/User:Aspectacle" target="_blank" rel="noopener">Aspectacle</a> (<a href="https://www.gnu.org/licenses/fdl-1.3.html" target="_blank" rel="noopener license">GFDL</a>).
          {index && ` ${t('Datos del juego', 'Game data')}: ${new Date(`${index.updated}T12:00`).toLocaleDateString(lang(), { dateStyle: 'long' })}.`}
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

function Editor({ view, phone, onSkills, ...props }: HudProps & { view: View; phone: boolean; onSkills: () => void }) {
  const { profession, gear, build, now, play, onBuild, onView, onPlay } = props
  return (
    <>
      <main className="window">
        {(view === 'traits' || view === 'gear') && (
          <div className="sheet" role="tabpanel" aria-label={say(VIEWS[view])}>
            {view === 'traits'
              ? <Traits profession={profession} build={build} onChange={onBuild} />
              : build.mode === 'pvp' ? <PvpGear profession={profession} build={build} gear={gear} play={play} onChange={onBuild} />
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
      {phone && (view === 'traits' || view === 'gear') && <SkillStrip now={now} onOpen={onSkills} />}
    </>
  )
}

/** A link that lost something on the way, said once and out of the way of the build. */
function Damaged({ damage, onClose }: { damage: Damage; onClose: () => void }) {
  return (
    <div className="damaged" role="status">
      <p>{damage === 'part'
        ? t('Falta parte de la build: el enlace está cortado o tiene algo que ya no existe en el juego.', 'Part of the build is missing: the link was cut or has something that no longer exists in the game.')
        : t('No se pudo leer el enlace. Cópialo entero y vuelve a abrirlo.', 'The link couldn’t be read. Copy all of it and open it again.')}</p>
      <button type="button" className="button" onClick={onClose}>{t('Cerrar', 'Close')}</button>
    </div>
  )
}

const SOCIALS = {
  YouTube: 'https://youtube.com/@mewleafs',
  Twitch: 'https://twitch.tv/mewleafs',
  X: 'https://x.com/mewleafs',
  Instagram: 'https://instagram.com/mewleafs',
  Discord: 'https://discord.gg/WdSypQ3vn2',
}
const EMAIL = 'mewleaf1@gmail.com'

function Credits() {
  return (
    <div className="credits">
      <p>{t('Creado por', 'Created by')} <b>mewleafs</b></p>
      <ul>
        {Object.entries(SOCIALS).map(([name, url]) => <li key={name}><a href={url} target="_blank" rel="noopener me">{name}</a></li>)}
        <li><a href={`mailto:${EMAIL}`}>{EMAIL}</a></li>
      </ul>
      <p>
        {t('Si tienes sugerencias o encuentras un error,', 'If you have feedback or find a bug,')}
        {' '}<a href={`mailto:${EMAIL}`}>{t('escríbeme', 'contact me')}</a>.
      </p>
    </div>
  )
}

/** On a phone the bar is in another view, so what changes the attributes is also here. */
function Situation({ now, play, onPlay, ...rest }: Omit<HudProps, 'gear' | 'onView'> & { now: Now }) {
  return (
    <div className="situation">
      <div className="segments" role="group" aria-label={t('Set de armas en uso', 'Weapon set in use')}>
        {now.view.weapons.map((set, i) => (
          <button key={i} type="button" aria-pressed={play.set === i} onClick={() => onPlay(swapTo(play, i, now.form))}>
            {i + 1}: {weaponName(set) ?? t('sin armas', 'no weapons')}
          </button>
        ))}
      </div>
      <Environment play={play} onPlay={onPlay} {...rest} />
      <Gains profession={rest.profession} now={now} play={play} onPlay={onPlay} />
    </div>
  )
}

function Views({ phone, view, onView }: { phone: boolean; view: View; onView: (view: View) => void }) {
  const shown = (Object.keys(VIEWS) as View[]).filter((v) => phone || v === 'traits' || v === 'gear')
  return (
    <div
      className="views"
      role="tablist"
      aria-label={t('Partes de la build', 'Parts of the build')}
      onKeyDown={(e) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
        if (!step) return
        const next = shown[(shown.indexOf(view) + step + shown.length) % shown.length]
        onView(next)
        e.currentTarget.querySelector<HTMLElement>(`[data-tab=${next}]`)?.focus()
      }}
    >
      {shown.map((v) => (
        <button key={v} type="button" role="tab" data-tab={v} aria-selected={v === view} tabIndex={v === view ? 0 : -1} onClick={() => onView(v)}>
          {say(VIEWS[v])}
        </button>
      ))}
    </div>
  )
}

const LANGUAGES: Record<Lang, string> = { es: 'Español', en: 'English' }

/** Each language says its own name, for whoever can't read the other. */
function Languages({ chosen, onChoose }: { chosen: Lang; onChoose: (language: Lang) => void }) {
  return (
    <div className="segments languages" role="group" aria-label={t('Idioma', 'Language')}>
      {(Object.keys(LANGUAGES) as Lang[]).map((id) => (
        <button key={id} type="button" lang={id} title={LANGUAGES[id]} aria-label={LANGUAGES[id]} aria-pressed={id === chosen} onClick={() => onChoose(id)}>
          {id.toUpperCase()}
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
