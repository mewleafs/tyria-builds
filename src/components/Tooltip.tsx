import {
  createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import type { Fact } from '../../scripts/data/types.ts'
import { t } from '../i18n.ts'
import type { Source } from '../boons.ts'
import { amountText, harmText, whyText } from '../gain-text.ts'
import { damage, liveFacts } from '../live.ts'
import type { Chain, Inflicted } from '../now.ts'
import { signetPoints } from '../gear.ts'
import type { Mech } from '../mech.ts'
import { CRASH_DOWN } from '../mechanics.ts'
import type { Lit, Way } from '../ways.ts'
import { boon as boonName, BOON_IDS, condition as conditionName, CONDITION_IDS, describeFact, gainText, parseText } from '../words.ts'
import { MechAttributes } from './Mech.tsx'
import { Sheet } from './Popover.tsx'

export interface Info {
  id: number
  name: string
  description?: string
  facts?: Fact[]
  traited_facts?: Fact[]
  /** Some of its numbers in the build's mode aren't known. */
  partial?: boolean
  /** What it is adding to the attributes right now. */
  gain?: string
  /** What gives it, for a boon, special effect or condition. */
  sources?: Source[]
  /** The skills it turns into when pressed, and the way to go to one of them. */
  chain?: Chain & { go?: (to: number) => void }
  /** What a click does. A tap opens the details instead, with a button for it. */
  /** With `once`, a double click counts as one, so that it doesn't undo itself. */
  action?: { label: string; run: () => void; once?: boolean }
}

/** A finger can't hover, so a tap only reads. */
export const isTouch = (e: MouseEvent) => (e.nativeEvent as globalThis.PointerEvent).pointerType === 'touch'

/** What gives a boon. The negative numbers don't clash with the game's. */
export const boonInfo = (boon: string, sources?: Source[]): Info => ({
  id: -1 - BOON_IDS.indexOf(boon),
  name: boonName(boon),
  description: sources ? undefined : t('Esta build no la da, pero la puede dar tu grupo.', "This build doesn't give it, but your group can."),
  sources,
})

export const conditionInfo = ({ id, sources, harm }: Inflicted): Info => ({
  id: -50 - CONDITION_IDS.indexOf(id), name: conditionName(id), description: harm && harmText(harm).join('<br>'), sources,
})

/** The details are only a summary: the panel that opens on click has everything. */
const MOST_NAMES = 3
const MOST_SOURCES = 6

/** So that crossing the page doesn't open details on the way. Between neighbours they change at once. */
const HOVER_MS = 150
const NEIGHBOUR_MS = 300

/** What the rest of the build does to the details. */
export interface Live {
  traits: Set<number>
  power: number
  /** Shown in the details of its key. */
  mech?: Mech
  /** Weapon strength for this skill's damage, when it can be told. */
  strength: (info: Info) => number | undefined
  traitName: (id: number) => string
  /** Where what gives a boon is, and the buttons that lead there. */
  lit: (sources: Source[]) => Lit
}

interface Shown {
  info: Info
  anchor: Element
  /** On a touch screen the details open as a sheet at the bottom, away from the finger. */
  sheet: boolean
}

/** With `waits`, only once the pointer stays. */
type Show = (shown: Shown | null, waits?: boolean) => void
interface Shared {
  /** Opens or closes the details, for what doesn't have them of its own. */
  show: Show
  /** Changes the details on screen, or closes them, if they are the ones of this element. */
  follow: (anchor: Element | null, info: Info | null) => void
  id: string
  current?: number
  live: Live | null
  /** What is behind the boon that is being looked at. */
  lit?: Lit
  light: (sources?: Source[]) => void
}
const TooltipContext = createContext<Shared>({ show: () => {}, follow: () => {}, id: '', live: null, light: () => {} })

/** While this is on screen, what gives the boon stands out in the rest of the page. */
export function useLight(sources: Source[]) {
  const { light } = useContext(TooltipContext)
  useEffect(() => {
    light(sources)
    return () => light()
  }, [light, sources])
}

/** For a button that gives the boon that is being looked at, by its names, or that only leads to what does. */
interface Mark {
  names?: string[]
  /** The names that it leads to by itself, such as the other steps of a chain. */
  inside?: string[]
  way?: Way
}

const markOf = (lit: Lit | undefined, { names = [], inside = [], way }: Mark) => {
  const gives = names.some((name) => lit?.names.has(name))
  const leads = !gives && ((way && lit?.ways.has(way)) || inside.some((name) => lit?.names.has(name)))
  return { 'data-lit': gives || undefined, 'data-leads': leads || undefined }
}

/** The same mark, for what has no details. */
export function useMark() {
  const { lit } = useContext(TooltipContext)
  return (mark: Mark) => markOf(lit, mark)
}

/** Opens the details of something as a sheet, for a tap that also changes the page. */
export function useDetailsSheet() {
  const { show } = useContext(TooltipContext)
  return (info: Info, anchor: Element) => show({ info, anchor, sheet: true })
}

/** Everything that the details of something say, for a search: what a chosen trait adds too. */
export function useFactText() {
  const { live } = useContext(TooltipContext)
  return (info: Info) => (live ? liveFacts(info, live.traits) : info.facts ?? []).map((fact) => `${fact.status ?? ''} ${fact.text ?? ''}`).join(' ')
}

/**
 * Handlers that show a skill's or trait's details on hover, on keyboard focus and, with `touch`, on touch. They also mark it
 * for the boon that is being looked at: by its own name, unless it brings others.
 */
export function useDetails(touch = true) {
  const { show, follow, id, current, lit } = useContext(TooltipContext)
  return (info: Info | null | undefined, mark?: Mark) => {
    if (!info) return {}
    return {
      'aria-describedby': current === info.id ? id : undefined,
      ...(!info.sources && markOf(lit, { names: [info.name], inside: info.chain?.steps.map((s) => s.name), ...mark })),
      onPointerEnter: (e: PointerEvent) => {
        if (e.pointerType === 'mouse') show({ info, anchor: e.currentTarget, sheet: false }, true)
      },
      onPointerLeave: (e: PointerEvent) => { if (e.pointerType === 'mouse') show(null) },
      onFocus: (e: FocusEvent) => {
        if (e.currentTarget.matches(':focus-visible')) show({ info, anchor: e.currentTarget, sheet: false })
      },
      // A click on another skill blurs this one, and that one already shows its own.
      onBlur: (e: FocusEvent) => follow(e.currentTarget, null),
      onClickCapture: (e: MouseEvent) => {
        if (touch && isTouch(e)) show({ info, anchor: e.currentTarget, sheet: true })
      },
      ...(info.action && { onClick: (e: MouseEvent) => { if (!isTouch(e) && !(info.action!.once && e.detail > 1)) info.action!.run() } }),
    }
  }
}

/** For what can change under the pointer, such as a skill with a chain: its open details change with it. */
export function useFollow<T extends Element>(info: Info | null | undefined) {
  const { follow } = useContext(TooltipContext)
  const ref = useRef<T>(null)
  useEffect(() => {
    if (info) follow(ref.current, info)
  }, [info?.id])
  return ref
}

export function TooltipProvider({ live, children }: { live: Live | null; children: ReactNode }) {
  const [shown, setShown] = useState<Shown | null>(null)
  const id = useId()
  const timer = useRef(0)
  const closed = useRef(-Infinity)
  /** Where the last click was, until the pointer moves: what a click brings under it wasn't pointed at. */
  const clicked = useRef<{ x: number; y: number }>(null)
  const under = useRef<Shown>(null)
  const show = useCallback<Show>((next, waits) => {
    clearTimeout(timer.current)
    under.current = null
    if (waits && clicked.current) {
      under.current = next
      return
    }
    if (waits && performance.now() - closed.current > NEIGHBOUR_MS) {
      // Not over the chooser that a quick click has just opened.
      timer.current = window.setTimeout(() => { if (next!.anchor.isConnected && next!.anchor.ariaExpanded !== 'true') setShown(next) }, HOVER_MS)
      return
    }
    setShown((now) => {
      if (now && !next) closed.current = performance.now()
      return next
    })
  }, [])
  useEffect(() => {
    const onDown = (e: globalThis.PointerEvent) => { clicked.current = { x: e.clientX, y: e.clientY } }
    const onMove = (e: globalThis.PointerEvent) => {
      if (!clicked.current || (clicked.current.x === e.clientX && clicked.current.y === e.clientY)) return
      clicked.current = null
      const next = under.current
      if (next?.anchor.matches(':hover')) show(next, true)
    }
    addEventListener('pointerdown', onDown, true)
    addEventListener('pointermove', onMove, true)
    return () => {
      removeEventListener('pointerdown', onDown, true)
      removeEventListener('pointermove', onMove, true)
    }
  }, [show])
  const follow = useCallback<Shared['follow']>(
    // The sheet takes the focus away from what opened it, and stays.
    (anchor, info) => setShown((now) => (now?.anchor === anchor && now && (info || !now.sheet) ? info && { ...now, info } : now)), [],
  )
  const [open, light] = useState<Source[]>()
  const looked = shown?.info.sources ?? open
  const lit = useMemo(() => looked && live?.lit(looked), [looked, live])
  const current = shown?.sheet ? undefined : shown?.info.id
  const value = useMemo(() => ({ show, follow, id, current, live, lit, light }), [show, follow, id, current, live, lit])
  const close = useCallback(() => show(null), [show])

  useEffect(() => {
    if (!shown || shown.sheet) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    addEventListener('keydown', onKey)
    addEventListener('scroll', close, { passive: true })
    // What they are about can go away without the pointer leaving it, such as an option that closes its chooser.
    const gone = new MutationObserver(() => { if (!shown.anchor.isConnected) close() })
    gone.observe(document.body, { childList: true, subtree: true })
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('scroll', close)
      gone.disconnect()
    }
  }, [shown])

  return (
    <TooltipContext value={value}>
      {children}
      {/* The box is placed again for each skill; the sheet stays, so that it doesn't slide in at every step. */}
      {shown && (shown.sheet
        ? <DetailsSheet info={shown.info} onClose={close} />
        : createPortal(<Details key={shown.info.id} {...shown} id={id} />, document.body))}
    </TooltipContext>
  )
}

/** For a finger: the details over the page, and what the tap would have done as a button. */
function DetailsSheet({ info, onClose }: { info: Info; onClose: () => void }) {
  const { steps, at, go } = info.chain ?? {}
  const next = steps && (at! + 1) % steps.length
  return (
    <Sheet label={info.name} onClose={onClose}>
      <div className="details-sheet"><Description info={info} sheet /></div>
      {info.action && (
        <div className="sheet-foot">
          <button type="button" className="button" onClick={() => { info.action!.run(); onClose() }}>{info.action.label}</button>
        </div>
      )}
      {go && (
        <div className="sheet-foot">
          <button type="button" className="button" onClick={() => go(next!)}>
            {next ? t(`Pasar a ${steps![next].name}`, `Go on to ${steps![next].name}`) : t(`Volver a ${steps![0].name}`, `Back to ${steps![0].name}`)}
          </button>
        </div>
      )}
    </Sheet>
  )
}

/** In pixels. With less beside a chooser, the details go over it. */
const NARROWEST = 260

function Details({ info, anchor, id }: Omit<Shown, 'sheet'> & { id: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<{ left: number; top: number; maxWidth?: number }>()

  useLayoutEffect(() => {
    if (!ref.current) return
    const target = anchor.getBoundingClientRect()
    const gap = 10
    const { clientWidth, clientHeight } = document.documentElement
    // An option's go beside its chooser, where they cover no other option.
    const chooser = anchor.closest('.panel')?.getBoundingClientRect()
    if (chooser) {
      const right = clientWidth - chooser.right - 2 * gap
      const left = chooser.left - 2 * gap
      const room = Math.floor(Math.max(right, left))
      if (room >= NARROWEST) {
        ref.current.style.maxWidth = `min(24rem, ${room}px)`
        const { width, height } = ref.current.getBoundingClientRect()
        const beside = right >= Math.min(width, left) ? chooser.right + gap : chooser.left - gap - width
        return setPlace({ left: beside, top: Math.max(gap, Math.min(target.top, clientHeight - height - gap)), maxWidth: width })
      }
    }
    const { width, height } = ref.current.getBoundingClientRect()
    const above = target.top - gap - height
    const below = target.bottom + gap
    const fitsBelow = below + height <= clientHeight
    // Over the skill bar, so that a boon leaves the skills that give it in sight.
    const top = fitsBelow && !(anchor.closest('.hud') && above >= gap) ? below : above
    if (top < gap) {
      // Too tall for either side: next to it, so that it doesn't cover what it explains.
      const right = target.right + gap
      const left = right + width + gap <= clientWidth ? right : target.left - gap - width
      if (left >= gap) return setPlace({ left, top: Math.max(gap, Math.min(target.top, clientHeight - height - gap)) })
    }
    setPlace({
      left: Math.max(gap, Math.min(target.left, clientWidth - width - gap)),
      top: Math.max(gap, top),
    })
  }, [anchor])

  return (
    <div
      ref={ref}
      id={id}
      role="tooltip"
      className="details"
      style={{ ...place, visibility: place ? 'visible' : 'hidden' }}
    >
      <Description info={info} />
    </div>
  )
}

/** The text of a skill or trait with its facts; green ones are what the build changes. */
export function Description({ info, sheet }: { info: Info; sheet?: boolean }) {
  const { live } = useContext(TooltipContext)
  const passive = live && signetPoints(info.id, live.traits)
  const strength = live?.strength(info)
  const facts = (live ? liveFacts(info, live.traits) : info.facts ?? []).flatMap((fact) => {
    const real = fact.type === 'Damage' && strength ? damage(fact, live!.power, strength) : undefined
    // For a signet's passive the data only repeats the signet's name.
    const text = passive && fact.status === info.name ? `${t('Pasivo', 'Passive')}: ${gainText(passive)}` : describeFact(fact, real)
    return text ? [{ text, icon: fact.icon as string | undefined, by: 'by' in fact ? live!.traitName(fact.by as number) : undefined }] : []
  // Some records have the same line twice.
  }).filter(({ text, by }, i, all) => all.findIndex((f) => f.text === text && f.by === by) === i)
  return (
    <>
      {info.chain && <Steps {...info.chain} sheet={sheet} />}
      {!sheet && <strong>{info.name}</strong>}
      {info.gain && <p className="up">{info.gain}</p>}
      {info.description && <p><GameText source={info.description} /></p>}
      {info.id === CRASH_DOWN && live?.mech && <MechAttributes mech={live.mech} traitName={live.traitName} />}
      {facts.length > 0 && (
        <ul>
          {facts.map(({ text, icon, by }, i) => (
            <li key={i} className={by ? 'up' : undefined}>
              {icon && <img src={icon} alt="" width="24" height="24" />}
              <span>{text}{by && <small>{t('por', 'from')} {by}</small>}</span>
            </li>
          ))}
        </ul>
      )}
      {info.sources && (
        <ul>
          {info.sources.slice(0, info.sources.length > MOST_SOURCES + 1 ? MOST_SOURCES : undefined).map((source) => (
            <li key={source.id}>
              {source.icon && <img src={source.icon} alt="" width="24" height="24" />}
              <span>
                {source.name}{source.place && <span className="place"> ({source.place})</span>}: {source.amounts.map((a, i) => <span key={i} className={a.was || a.by ? 'up' : undefined}>{i > 0 && ', '}{amountText(a)}</span>)}
                {whyText(source) && <small>{whyText(source, MOST_NAMES)}</small>}
              </span>
            </li>
          ))}
          {info.sources.length > MOST_SOURCES + 1 && (
            <li>{t(`Y ${info.sources.length - MOST_SOURCES} más`, `And ${info.sources.length - MOST_SOURCES} more`)}</li>
          )}
        </ul>
      )}
      {info.partial && <p className="hint">{t('Algunos de estos números pueden ser los de PvE.', 'Some of these numbers may be the PvE ones.')}</p>}
    </>
  )
}

/** The whole chain, with the current step lit. On a touch screen, where a tap opens the details, they are also what changes it. */
function Steps({ steps, at, go, sheet }: NonNullable<Info['chain']> & { sheet?: boolean }) {
  return (
    <div className="chain">
      {steps.map((skill, i) => {
        const icon = <img src={skill.icon as string} alt={skill.name} />
        return sheet && go
          ? <button key={skill.id} type="button" aria-pressed={i === at} onClick={() => go(i)}>{icon}</button>
          : <span key={skill.id} aria-current={i === at || undefined}>{icon}</span>
      })}
    </div>
  )
}

export function GameText({ source }: { source: string }) {
  return parseText(source).map(({ text, tone }, i) =>
    tone ? <span key={i} className={`tone-${tone}`}>{text}</span> : text)
}
