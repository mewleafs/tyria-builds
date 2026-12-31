import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { GearFile, ProfessionFile } from '../scripts/data/types.ts'
import { Attributes } from './components/Attributes.tsx'
import { goTo, useMoves, write } from './back.ts'
import { fromCode, type BuildCode } from './build-code.ts'
import { Character, CharacterName, Create, Menu, NewBuild, whoIs } from './components/Character.tsx'
import { Clean } from './components/Clean.tsx'
import { Gains } from './components/Gains.tsx'
import { Gear } from './components/Gear.tsx'
import { Environment, Hud, SkillStrip, weaponName, type HudProps } from './components/Hud.tsx'
import { Logo } from './components/Logo.tsx'
import { PvpGear } from './components/PvpGear.tsx'
import { usePhone } from './components/Popover.tsx'
import { Share } from './components/Share.tsx'
import { TooltipProvider, useMark, type Live } from './components/Tooltip.tsx'
import { Traits } from './components/Traits.tsx'
import { emptyBuild, fetchJson, fromView, setRace, toProfession, type Build, type Profession, type ProfessionSummary } from './game.ts'
import { needsOf, type NeedsFile } from './expansions.ts'
import { activeTraits } from './gear.ts'
import { addressIn, lang, rememberLang, setLang, t, titleFor, type Lang, type Pair, say } from './i18n.ts'
import { inMode } from './live.ts'
import type { Mode, ModesFile, PvpFile } from './modes.ts'
import { now as nowOf, strengthOf, swapTo, type Now } from './now.ts'
import { setMode, withPvp, type AllGear } from './pvp.ts'
import { fromLink, toLink, type Link, type Part } from './link.ts'
import { toggleSituation } from './situations.ts'
import { newPlay, restore, takenAway, type Play } from './state.ts'
import { litBy } from './ways.ts'
import { listed } from './words.ts'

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
  /** Which expansions things ask for. */
  asked: NeedsFile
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

const remember = (step: Step) => (all: Step[]) => [...all, step].slice(-UNDO_LIMIT)

const takenText = (names: string[]) => t(`Esta build ya no puede llevar ${listed(names)}.`, `This build can’t have ${listed(names)} any more.`)

interface Waiting {
  profession: string
  /** What the link or the code says, still to be checked with `restore`. */
  read: (profession: Profession) => unknown
  link?: Link
}

/** What went wrong with a link: nothing could be read, or something is missing, from these parts if it can be told. */
type Damage = 'all' | Part[]
const PARTS: Record<Part, Pair> = {
  race: ['raza', 'race'], traits: ['rasgos', 'traits'], gear: ['equipo', 'gear'], skills: ['habilidades', 'skills'],
}

/** The parts where two builds are different. Weapons are in the gear and in the skill bar. */
function partsBetween(a: Build, b: Build): Part[] {
  const differ = (...keys: (keyof Build)[]) => keys.some((key) => JSON.stringify(a[key]) !== JSON.stringify(b[key]))
  const parts: Part[] = []
  if (differ('specs')) parts.push('traits')
  if (differ('gear', 'pvp', 'weapons', 'water')) parts.push('gear')
  if (differ('weapons', 'skills', 'legends', 'pets', 'water', 'morphs', 'familiar', 'versions')) parts.push('skills')
  if (differ('race')) parts.push('race')
  return parts
}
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
  const waiting = useRef<Waiting | undefined>(opened && { profession: opened.profession, read: () => opened.stored, link: opened })
  const [clean, setClean] = useState(false)
  /** The one that "Nueva build" has just emptied, while the first screen can bring it back. */
  const [left, setLeft] = useState<Step | null>(null)
  /** For who can't see what undoing changed. */
  const [said, setSaid] = useState('')
  /** The skills and legends that a change of mode, race or specialization took away, until the next change. */
  const [taken, setTaken] = useState<{ before: Build; after: Build } | null>(null)

  const show = (build: Build, id = chosen!) => {
    setBuilds((all) => ({ ...all, [id]: build }))
    setRaceChoice(build.race)
  }
  /** One that comes from a link. Says if something was missing. */
  const showLinked = (profession: Profession, build: Build, link?: Link) => {
    const whole = !link || link.isWhole(profession, build)
    keepsAddress.current = !whole
    setDamage(whole ? null : link.lost(profession, build))
    show(build, profession.id)
  }
  /** The first screen, for another character. The builds of the rest are still there. */
  const start = (damage: Damage | null = null) => {
    waiting.current = undefined
    setChosen(null)
    setRaceChoice(null)
    // Whoever starts another build is most likely after the same mode.
    setFirstMode(mode)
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
        const [index, own, pvp, modes, asked] = await Promise.all([
          fetchJson<Index>(`${language}/index.json`), fetchJson<GearFile>(`${language}/gear.json`),
          fetchJson<PvpFile>('pvp.json'), fetchJson<ModesFile>('modes.json'), fetchJson<NeedsFile>('needs.json'),
        ])
        return { index, modes, asked, gear: { ...withPvp(own, pvp, language), changing: modes.relics } }
      }
      // Asked for at the same time as the rest, because a link already says which one it is.
      const own = chosen && !old?.professions[chosen] ? fetchJson<ProfessionFile>(`${language}/professions/${chosen}.json`) : undefined
      own?.catch(() => {})
      const { index, gear, modes, asked } = old ?? await load()
      const exists = chosen !== null && index.professions.some((p) => p.id === chosen)
      const professions = { ...old?.professions }
      if (exists) professions[chosen] ??= toProfession((await own)!)
      if (!current) return
      if (language !== lang()) setLang(language)
      setData({ lang: language, index, gear, modes, asked, professions })
      if (chosen && !exists) return start('all')
      if (chosen && waiting.current?.profession === chosen) {
        const { read, link } = waiting.current
        showLinked(professions[chosen], restore(professions[chosen], gear, read(professions[chosen])), link)
        waiting.current = undefined
      }
    }
    setFailed(false)
    get().catch(() => { if (current) setFailed(true) })
    return () => { current = false }
  }, [chosen, attempt, language])

  const { index, gear, modes, asked } = data ?? {}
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

  const needs = useMemo(() => (profession && build && gear && asked ? needsOf(profession, build, gear, asked) : undefined), [profession, build, gear, asked])

  // The address always holds the build on screen, so that reloading or sharing it brings it back.
  useEffect(() => {
    if (!profession || !build || waiting.current || keepsAddress.current) return
    const link = toLink(profession, build)
    if (link !== location.hash) write(link)
  }, [profession, build])

  // It also says the language, on the first screen too.
  useEffect(() => {
    const address = addressIn(language, location)
    if (address !== location.pathname + location.search + location.hash) write(address)
  })

  const title = titleFor(profession && build && whoIs(profession, build).name)
  useEffect(() => { document.title = title }, [title])

  // Back and Forward, or a link pasted into this same tab.
  useMoves(() => {
    setLeft(null)
    const next = fromLink(location.hash)
    if (!next) return start(isBroken() ? 'all' : null)
    const known = data?.professions[next.profession]
    waiting.current = known && gear ? undefined : { profession: next.profession, read: () => next.stored, link: next }
    setClean(false)
    if (known && gear) {
      const linked = restore(known, gear, next.stored)
      const old = builds[known.id]
      // Undoing goes back to the build that was here.
      if (old && !isBlank(known, old) && toLink(known, old) !== toLink(known, linked)) {
        setPast(remember({ id: known.id, build: old }))
        setFuture((all) => all.filter((step) => step.id !== known.id))
      }
      showLinked(known, linked, next)
    }
    setChosen(next.profession)
  })

  // The button that changed the screen is gone, so the focus goes to the new one's title.
  const ready = Boolean(profession || (index && !chosen))
  /** What is on screen goes on working when something else fails to load, such as the other language. */
  const usable = chosen ? Boolean(profession && builds[chosen]) : Boolean(index)
  const shownBefore = useRef(false)
  useEffect(() => {
    if (!ready) return
    if (shownBefore.current && document.activeElement === document.body) document.querySelector<HTMLElement>('[data-title]')?.focus({ preventScroll: true })
    shownBefore.current = true
  }, [chosen, ready])

  // The whole page takes the profession's colour and the water's tint, with the browser's own scrollbar.
  useEffect(() => {
    if (chosen) document.documentElement.dataset.profession = chosen
    else delete document.documentElement.dataset.profession
    document.documentElement.toggleAttribute('data-water', play.underwater)
  }, [chosen, play.underwater])

  const openView = (next: View) => { setView(next); scrollTo(0, 0) }
  const shownView: View = phone || view === 'gear' ? view : 'traits'

  const change = (next: Build) => {
    keepsAddress.current = false
    setDamage(null)
    show(next)
  }
  const setBuild = (next: Build) => {
    setPast(remember({ id: chosen!, build: build! }))
    setFuture((all) => all.filter((step) => step.id !== chosen))
    change(next)
    const names = takenAway(base!, build!, next)
    setTaken(names.length ? { before: build!, after: next } : null)
    if (names.length) setSaid(takenText(names))
  }
  const undoable = past.findLast((step) => step.id === chosen)
  const redoable = future.findLast((step) => step.id === chosen)
  /** Goes to a build of before or after. What changes has to be seen: if it's in another view, that one opens. */
  const jump = (next: Build, done: Pair) => {
    const parts = partsBetween(build!, next)
    // The skill bar is always there, but on a phone it's a view.
    const seen = parts.includes(shownView as Part) || (!phone && parts.includes('skills'))
    const other = parts.find((part) => part in VIEWS)
    if (!clean && !seen && other) openView(other as View)
    const text = `${say(done)}: ${parts.length ? listed(parts.map((part) => say(PARTS[part]))) : t('modo de juego', 'game mode')}`
    // The same text twice in a row wouldn't be read out again.
    setSaid((old) => (old === text ? `${text}\u00A0` : text))
    change(next)
  }
  const undo = () => {
    if (!undoable) return
    setPast((all) => all.filter((step) => step !== undoable))
    setFuture(remember({ id: chosen!, build: build! }))
    jump(undoable.build, ['Deshecho', 'Undone'])
  }
  const redo = () => {
    if (!redoable) return
    setFuture((all) => all.filter((step) => step !== redoable))
    setPast(remember({ id: chosen!, build: build! }))
    jump(redoable.build, ['Rehecho', 'Redone'])
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (!['z', 'y'].includes(key) || !(e.ctrlKey || e.metaKey) || (e.target as Element).matches('input:not([type=range])')) return
      e.preventDefault()
      if (key === 'y' || e.shiftKey) redo()
      else if (chosen) undo()
      else recover()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const notice = taken && base && builds[base.id] === taken.after && (
    <div className="line taken">
      <p>{takenText(takenAway(base, taken.before, taken.after))}</p>
      <button type="button" className="button" onClick={undo}>{t('Deshacer', 'Undo')}</button>
      <button type="button" className="button" onClick={() => setTaken(null)}>{t('Cerrar', 'Close')}</button>
    </div>
  )

  // Each of these is a step for the browser's Back button.
  const goToStart = () => {
    goTo(location.pathname + location.search)
    setLeft(null)
    start()
    scrollTo(0, 0)
  }
  /** Only the build on screen is left behind, and undoing brings it back. */
  const newBuild = () => {
    if (!profession || !build) return goToStart()
    const blank = isBlank(profession, build)
    if (!blank) setPast(remember({ id: profession.id, build }))
    setBuilds(({ [profession.id]: _, ...rest }) => rest)
    goToStart()
    if (!blank) setLeft({ id: profession.id, build })
  }
  /** Undoes "Nueva build" from the first screen. */
  const recover = () => {
    if (!left) return
    pickProfession(left.id)
    show(left.build, left.id)
    setPast((all) => all.toSpliced(all.findLastIndex((step) => step.id === left.id), 1))
  }
  const pickProfession = (id: string) => {
    if (id === chosen) return
    waiting.current = undefined
    keepsAddress.current = false
    setDamage(null)
    setLeft(null)
    // Without another race, one from the first screen comes back with its own.
    if (!chosen && !race && builds[id]) setRaceChoice(builds[id].race)
    // Version 1 and nothing else is an empty build, in case the page is reloaded before the data is here.
    goTo(`#${id}.1`)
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

  const live = useMemo<Live | null>(() => (profession && build && now && gear ? {
    traits: new Set(activeTraits(profession, now.view)),
    power: now.totals.attributes.Power,
    mech: now.mech,
    traitName: (id) => profession.traits.get(id)?.name ?? '',
    strength: (info) => strengthOf(profession, now.view, gear, play.set, info as { slot?: unknown }),
    lit: (sources) => litBy(profession, build, play, shownView, sources),
  } : null), [profession, build, now, gear, play, shownView])

  const character = profession && build && index && needs && {
    professions: index.professions,
    profession,
    build,
    needs,
    onProfession: pickProfession,
    onRace: (id: string | null) => setBuild(setRace(profession, build, id)),
    onMode: (next: Mode) => setBuild(setMode(profession, build, next)),
  }
  const nameOfLeft = ({ id, build }: Step) => (data!.professions[id] ? whoIs(data!.professions[id], build).name : index!.professions.find((p) => p.id === id)!.name)
  const languages = <Languages chosen={language} onChoose={(next) => { rememberLang(next); setLanguage(next) }} />
  const exitClean = useCallback(() => {
    flushSync(() => setClean(false))
    document.querySelector<HTMLElement>('.share-button')?.focus({ preventScroll: true })
  }, [])

  return (
    <TooltipProvider live={live}>
      <Filters />
      {clean && profession && build && now && gear && needs ? (
        <Clean profession={profession} gear={gear} build={build} needs={needs} now={now} play={play} onExit={exitClean} />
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
                    <button type="button" className="button" aria-disabled={!undoable} aria-label={t('Deshacer', 'Undo')} title={t('Deshacer (Ctrl+Z)', 'Undo (Ctrl+Z)')} onClick={undo}><Turn /></button>
                    <button type="button" className="button" aria-disabled={!redoable} aria-label={t('Rehacer', 'Redo')} title={t('Rehacer (Ctrl+Y)', 'Redo (Ctrl+Y)')} onClick={redo}><Turn forward /></button>
                    <NewBuild onNew={newBuild} onCode={openCode} />
                  </>
                )}
                <Share profession={character.profession} build={character.build} onClean={() => { setClean(true); scrollTo(0, 0) }} />
                {phone && <Menu {...character} onUndo={undoable && undo} onRedo={redoable && redo} onNew={newBuild} onCode={openCode}>{languages}</Menu>}
              </div>
            </>
          )}
          {!(phone && character) && languages}
        </header>

        <p className="sr-only" role="status">{said}</p>
        {damage && !failed && <Damaged damage={damage} views={phone ? ['traits', 'gear', 'skills'] : ['traits', 'gear']} view={shownView} onView={openView} onClose={() => setDamage(null)} />}
        {left && !chosen && index && (
          <div className="line" role="status">
            <p>{t(`Dejaste tu build de ${nameOfLeft(left)}.`, `You left your ${nameOfLeft(left)} build.`)}</p>
            <button type="button" className="button" title="Ctrl+Z" onClick={recover}>{t('Recuperar', 'Bring it back')}</button>
          </div>
        )}

        {failed && usable && (
          <div className="line" role="alert">
            <p>{t('No se pudieron cargar los datos.', "The data couldn't be loaded.")}</p>
            <button type="button" className="button" onClick={() => setAttempt(attempt + 1)}>{t('Reintentar', 'Try again')}</button>
          </div>
        )}

        {failed && !usable ? (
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
            onSkills={() => flushSync(() => openView('skills'))}
            notice={notice}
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
          <div className="sheet" role="tabpanel" id="panel" aria-label={say(VIEWS[view])}>
            {view === 'traits'
              ? <Traits profession={profession} build={build} onChange={onBuild} />
              : build.mode === 'pvp' ? <PvpGear profession={profession} build={build} gear={gear} play={play} onChange={onBuild} />
              : <Gear profession={profession} build={build} gear={gear} play={play} onChange={onBuild} onView={onView} />}
          </div>
        )}
        {(!phone || view === 'stats') && (
          <Attributes profession={profession} now={now} stacks={play.boons} tab={phone} onSituation={(key) => onPlay({ ...play, situations: toggleSituation(play.situations, key) })}>
            {phone && <Situation now={now} {...{ profession, build, play, onBuild, onPlay }} />}
          </Attributes>
        )}
      </main>
      {phone && props.notice}
      {phone ? view === 'skills' && <div role="tabpanel" id="panel" aria-label={say(VIEWS.skills)} className="hud-panel"><Hud {...props} notice={undefined} /></div> : <Hud {...props} />}
      {phone && (view === 'traits' || view === 'gear') && <SkillStrip now={now} onOpen={onSkills} />}
    </>
  )
}

/** A link that lost something on the way, said once and out of the way of the build. */
function Damaged({ damage, views, view, onView, onClose }: {
  damage: Damage
  /** The ones that there are, and the one on screen. */
  views: View[]
  view: View
  onView: (view: View) => void
  onClose: () => void
}) {
  const parts = damage === 'all' ? [] : damage
  const names = parts.length ? ` (${listed(parts.map((part) => say(PARTS[part])))})` : ''
  const other = views.find((v) => v !== view && parts.includes(v as Part))
  return (
    <div className="line damaged" role="status">
      <p>{damage === 'all'
        ? t('No se pudo leer el enlace. Cópialo entero y vuelve a abrirlo.', 'The link couldn’t be read. Copy all of it and open it again.')
        : !parts.length ? t('El enlace está cortado o tiene algo que ya no existe en el juego. Falta parte de la build, y lo último que se leyó puede estar mal.', 'The link was cut or has something that no longer exists in the game. Part of the build is missing, and the last of what was read may be wrong.')
        : t(`Falta parte de la build${names}: el enlace está cortado o tiene algo que ya no existe en el juego.`, `Part of the build is missing${names}: the link was cut or has something that no longer exists in the game.`)}</p>
      {other && !parts.includes(view as Part) && <button type="button" className="button" onClick={() => onView(other)}>{t(`Ver ${say(PARTS[other as Part])}`, `See ${say(PARTS[other as Part])}`)}</button>}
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
  const mark = useMark()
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
        <button key={v} type="button" role="tab" data-tab={v} aria-controls={v === view ? 'panel' : undefined} aria-selected={v === view} tabIndex={v === view ? 0 : -1} {...(v === 'traits' || v === 'gear' ? mark({ way: `tab:${v}` }) : {})} onClick={() => onView(v)}>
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

/** The arrow that turns back, or forward. */
const Turn = ({ forward }: { forward?: boolean }) => (
  <svg className="turn" viewBox="0 0 24 24" aria-hidden="true"><path transform={forward ? 'matrix(-1 0 0 1 24 0)' : undefined} d="M8 4 4 8l4 4M4 8h10.5a5.5 5.5 0 0 1 0 11H9" /></svg>
)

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
