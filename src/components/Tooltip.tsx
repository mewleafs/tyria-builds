import {
  createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import type { Fact } from '../../scripts/data/types.ts'
import { t } from '../i18n.ts'
import type { Source } from '../boons.ts'
import { amountText, namesOf, whyText } from '../gain-text.ts'
import { damage, liveFacts } from '../live.ts'
import type { Chain } from '../now.ts'
import { signetPoints } from '../gear.ts'
import { boon as boonName, BOON_IDS, describeFact, gainText, parseText } from '../words.ts'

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
  /** What gives it, for a boon or special effect. */
  sources?: Source[]
  /** The skills it turns into when pressed, and the way to go to one of them. */
  chain?: Chain & { go?: (to: number) => void }
}

/** What gives a boon. The negative numbers don't clash with the game's. */
export const boonInfo = (boon: string, sources?: Source[]): Info => ({
  id: -1 - BOON_IDS.indexOf(boon),
  name: boonName(boon),
  description: sources ? undefined : t('Esta build no la da, pero la puede dar tu grupo.', "This build doesn't give it, but your group can."),
  sources,
})

/** The details are only a summary: the panel that opens on click has everything. */
const MOST_NAMES = 3
const MOST_SOURCES = 6

/** What the rest of the build does to the details. */
export interface Live {
  traits: Set<number>
  power: number
  /** Weapon strength for this skill's damage, when it can be told. */
  strength: (info: Info) => number | undefined
  traitName: (id: number) => string
}

interface Shown {
  info: Info
  anchor: Element
  /** On a touch screen the details open as a sheet at the bottom, away from the finger. */
  sheet: boolean
}

type Show = (shown: Shown | null) => void
interface Shared {
  show: Show
  /** Changes the details on screen, or closes them, if they are the ones of this element. */
  follow: (anchor: Element | null, info: Info | null) => void
  id: string
  current?: number
  live: Live | null
  /** Names of the skills and traits behind the boon that is being looked at. */
  lit?: Set<string>
  light: (names?: Set<string>) => void
}
const TooltipContext = createContext<Shared>({ show: () => {}, follow: () => {}, id: '', live: null, light: () => {} })

/** While this is on screen, what gives the boon stands out in the rest of the page. */
export function useLight(sources: Source[]) {
  const { light } = useContext(TooltipContext)
  useEffect(() => {
    light(namesOf(sources))
    return () => light()
  }, [light, sources])
}

/** Handlers that show a skill's or trait's details on hover, on keyboard focus and, with `touch`, on touch. */
export function useDetails(touch = true) {
  const { show, follow, id, current, lit } = useContext(TooltipContext)
  return (info: Info | null | undefined) => {
    if (!info) return {}
    return {
      'aria-describedby': current === info.id ? id : undefined,
      'data-lit': (!info.sources && (info.chain?.steps ?? [info]).some((s) => lit?.has(s.name))) || undefined,
      onPointerEnter: (e: PointerEvent) => {
        if (e.pointerType === 'mouse') show({ info, anchor: e.currentTarget, sheet: false })
      },
      onPointerLeave: (e: PointerEvent) => { if (e.pointerType === 'mouse') show(null) },
      onFocus: (e: FocusEvent) => {
        if (e.currentTarget.matches(':focus-visible')) show({ info, anchor: e.currentTarget, sheet: false })
      },
      // A click on another skill blurs this one, and that one already shows its own.
      onBlur: (e: FocusEvent) => follow(e.currentTarget, null),
      onClickCapture: (e: MouseEvent) => {
        if (touch && (e.nativeEvent as globalThis.PointerEvent).pointerType === 'touch') {
          show({ info, anchor: e.currentTarget, sheet: true })
        }
      },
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
  const show = useCallback<Show>((next) => setShown(next), [])
  const follow = useCallback<Shared['follow']>(
    (anchor, info) => setShown((now) => (now?.anchor === anchor && now ? info && { ...now, info } : now)), [],
  )
  const [open, light] = useState<Set<string>>()
  const lit = useMemo(() => (shown?.info.sources ? namesOf(shown.info.sources) : open), [shown, open])
  const value = useMemo(() => ({ show, follow, id, current: shown?.info.id, live, lit, light }), [show, follow, id, shown, live, lit])

  useEffect(() => {
    if (!shown) return
    const close = () => setShown(null)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    const onPress = (e: globalThis.PointerEvent) => {
      if (shown.sheet && !(e.target as Element).closest('.details')) close()
    }
    addEventListener('keydown', onKey)
    addEventListener('pointerdown', onPress)
    if (!shown.sheet) addEventListener('scroll', close, { passive: true })
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('pointerdown', onPress)
      removeEventListener('scroll', close)
    }
  }, [shown])

  return (
    <TooltipContext value={value}>
      {children}
      {/* The box is placed again for each skill; the sheet stays, so that it doesn't slide in at every step. */}
      {shown && createPortal(<Details key={shown.sheet ? 'sheet' : shown.info.id} {...shown} id={id} />, document.body)}
    </TooltipContext>
  )
}

function Details({ info, anchor, sheet, id }: Shown & { id: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<{ left: number; top: number }>()

  useLayoutEffect(() => {
    if (sheet || !ref.current) return
    const target = anchor.getBoundingClientRect()
    const { width, height } = ref.current.getBoundingClientRect()
    const gap = 10
    const page = document.documentElement
    const below = target.bottom + gap + height <= page.clientHeight
    const top = below ? target.bottom + gap : target.top - gap - height
    setPlace({
      left: Math.max(gap, Math.min(target.left, page.clientWidth - width - gap)),
      top: Math.max(gap, top),
    })
  }, [anchor, sheet])

  return (
    <div
      ref={ref}
      id={id}
      role="tooltip"
      className={sheet ? 'details details-sheet' : 'details'}
      style={sheet ? undefined : { ...place, visibility: place ? 'visible' : 'hidden' }}
    >
      <Description info={info} sheet={sheet} />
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
  })
  return (
    <>
      {info.chain && <Steps {...info.chain} sheet={sheet} />}
      <strong>{info.name}</strong>
      {info.gain && <p className="up">{info.gain}</p>}
      {info.description && <p><GameText source={info.description} /></p>}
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
                {source.name}: {source.amounts.map((a, i) => <span key={i} className={a.was || a.by ? 'up' : undefined}>{i > 0 && ', '}{amountText(a)}</span>)}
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
