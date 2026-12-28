import {
  createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode,
} from 'react'
import type { Fact } from '../../scripts/data/types.ts'
import { describeFact, parseText } from '../words.ts'

export interface Info {
  id: number
  name: string
  description?: string
  facts?: Fact[]
}

interface Shown {
  info: Info
  anchor: Element
  /** On a touch screen the details open as a sheet at the bottom, away from the finger. */
  sheet: boolean
}

type Show = (shown: Shown | null) => void
const TooltipContext = createContext<{ show: Show; id: string; current?: number }>({ show: () => {}, id: '' })

/** Handlers that show a skill's or trait's details on hover, on keyboard focus and on touch. */
export function useDetails() {
  const { show, id, current } = useContext(TooltipContext)
  return (info: Info | null | undefined) => {
    if (!info) return {}
    return {
      'aria-describedby': current === info.id ? id : undefined,
      onPointerEnter: (e: PointerEvent) => {
        if (e.pointerType === 'mouse') show({ info, anchor: e.currentTarget, sheet: false })
      },
      onPointerLeave: (e: PointerEvent) => { if (e.pointerType === 'mouse') show(null) },
      onFocus: (e: FocusEvent) => {
        if (e.currentTarget.matches(':focus-visible')) show({ info, anchor: e.currentTarget, sheet: false })
      },
      onBlur: () => show(null),
      onClickCapture: (e: MouseEvent) => {
        if ((e.nativeEvent as globalThis.PointerEvent).pointerType === 'touch') {
          show({ info, anchor: e.currentTarget, sheet: true })
        }
      },
    }
  }
}

export function TooltipProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<Shown | null>(null)
  const id = useId()
  const show = useCallback<Show>((next) => setShown(next), [])
  const value = useMemo(() => ({ show, id, current: shown?.info.id }), [show, id, shown])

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
      {shown && <Details key={shown.info.id} {...shown} id={id} />}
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

  const facts = (info.facts ?? []).flatMap((fact) => {
    const text = describeFact(fact)
    return text ? [{ text, icon: fact.icon as string | undefined }] : []
  })
  return (
    <div
      ref={ref}
      id={id}
      role="tooltip"
      className={sheet ? 'details details-sheet' : 'details'}
      style={sheet ? undefined : { ...place, visibility: place ? 'visible' : 'hidden' }}
    >
      <strong>{info.name}</strong>
      {info.description && <p><GameText source={info.description} /></p>}
      {facts.length > 0 && (
        <ul>
          {facts.map(({ text, icon }, i) => (
            <li key={i}>{icon && <img src={icon} alt="" width="24" height="24" />}{text}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function GameText({ source }: { source: string }) {
  return parseText(source).map(({ text, tone }, i) =>
    tone ? <span key={i} className={`tone-${tone}`}>{text}</span> : text)
}
