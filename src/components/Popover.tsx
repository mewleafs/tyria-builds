import {
  createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore,
  type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent, type ReactNode, type Ref,
} from 'react'
import { createPortal } from 'react-dom'
import { useLayer } from '../back.ts'
import { t } from '../i18n.ts'

const PHONE = matchMedia('(max-width: 55.99rem)')
/** On a phone or a tablet held upright every chooser opens as a sheet, and the screen is split into four views. */
export const usePhone = () => useMatch(PHONE)
const NARROW = matchMedia('(max-width: 59.99rem)')
/** Without room for the gear and its options side by side. */
export const useNarrow = () => useMatch(NARROW)

const useMatch = (query: MediaQueryList) => useSyncExternalStore((changed) => {
  query.addEventListener('change', changed)
  return () => query.removeEventListener('change', changed)
}, () => query.matches)

type TriggerProps = ButtonHTMLAttributes<HTMLButtonElement> & { ref: Ref<HTMLButtonElement> }

const CloseContext = createContext<() => void>(() => {})
/** Closes the chooser that this is in. */
export const useClose = () => useContext(CloseContext)

/** A button with a panel that opens next to it: above or below, wherever there is more room. */
export function Popover({ label, width = 42, trigger, children }: {
  label: string
  /** In rem. */
  width?: number
  trigger: (props: TriggerProps, open: () => void) => ReactNode
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const id = useId()
  return (
    <>
      {trigger({
        ref: anchor,
        type: 'button',
        'aria-haspopup': 'dialog',
        'aria-expanded': open,
        'aria-controls': open ? id : undefined,
        onClick: () => setOpen(!open),
      }, () => setOpen(true))}
      {open && <Panel id={id} label={label} width={width} anchor={anchor} onClose={() => setOpen(false)}>{children}</Panel>}
    </>
  )
}

/** Out of sight until it's measured, but able to take the focus. */
const UNPLACED: CSSProperties = { opacity: 0, animation: 'none' }

/** A sheet from the bottom of the screen that covers the rest until it's closed. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  return <Panel label={label} onClose={onClose} sheet>{children}</Panel>
}

function Panel({ id, label, width, anchor, sheet: always = false, onClose, children }: {
  id?: string
  label: string
  width?: number
  anchor?: { current: HTMLElement | null }
  sheet?: boolean
  onClose: () => void
  children: ReactNode
}) {
  const sheet = usePhone() || always
  const panel = useRef<HTMLDivElement>(null)
  const before = useRef<Element>(null)
  const [place, setPlace] = useState<CSSProperties>()
  const latest = useRef(onClose)
  latest.current = onClose
  useLayer(onClose, sheet)

  useLayoutEffect(() => {
    if (sheet || !anchor?.current) return
    const position = () => {
      const target = anchor.current!.getBoundingClientRect()
      const page = document.documentElement
      const rem = parseFloat(getComputedStyle(page).fontSize)
      const gap = 0.5 * rem, margin = 0.75 * rem
      const wide = Math.min(width! * rem, page.clientWidth - 2 * margin)
      const above = target.top - gap - margin
      const below = innerHeight - target.bottom - gap - margin
      const left = Math.max(margin, Math.min(target.left + target.width / 2 - wide / 2, page.clientWidth - wide - margin))
      setPlace(below >= Math.min(26 * rem, above)
        ? { left, width: wide, top: target.bottom + gap, maxHeight: below }
        : { left, width: wide, bottom: innerHeight - target.top + gap, maxHeight: above })
    }
    position()
    addEventListener('resize', position)
    addEventListener('scroll', position, { passive: true })
    return () => { removeEventListener('resize', position); removeEventListener('scroll', position) }
  }, [sheet, anchor, width])

  // The focus goes in on opening, and back to the button on closing.
  useEffect(() => {
    before.current ??= document.activeElement
    const box = panel.current!
    const touch = matchMedia('(pointer: coarse)').matches
    const first = touch ? null : ['input[type=search]', '.options [aria-pressed=true]', '.options button', 'button']
      .map((selector) => box.querySelector<HTMLElement>(selector)).find(Boolean)
    ;(first ?? box).focus({ preventScroll: true })
    if (!sheet) box.querySelector('.options [aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
    // A moment later, since nothing under a sheet can take the focus until it's gone.
    return () => queueMicrotask(() => {
      const lost = !document.activeElement || document.activeElement === document.body
      if (lost && !box.isConnected) (anchor?.current ?? before.current as HTMLElement | null)?.focus({ preventScroll: true })
    })
  }, [])

  useEffect(() => {
    const root = document.getElementById('root')!
    const onPress = (e: PointerEvent) => {
      const target = e.target as Element
      if (!panel.current?.contains(target) && !anchor?.current?.contains(target) && !target.closest('.details, .veil, .panel-sheet')) latest.current()
    }
    // With one over another, only the one on top closes.
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && [...document.querySelectorAll('.panel')].at(-1) === panel.current) latest.current()
    }
    const wasInert = root.inert
    addEventListener('keydown', onKey)
    if (sheet) root.inert = true
    else addEventListener('pointerdown', onPress)
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('pointerdown', onPress)
      root.inert = wasInert
    }
  }, [sheet])

  return createPortal(
    <CloseContext value={onClose}>
      {sheet && <div className="veil" onClick={onClose} />}
      <div
        ref={panel}
        id={id}
        role="dialog"
        aria-modal={sheet || undefined}
        aria-label={label}
        tabIndex={-1}
        className={sheet ? 'panel panel-sheet' : 'panel'}
        style={sheet ? undefined : place ?? UNPLACED}
        onKeyDown={(e) => { moveWithArrows(e); keepInside(e) }}
      >
        {sheet && (
          <div className="sheet-head">
            <h2>{label}</h2>
            <button type="button" className="button" onClick={onClose}>{t('Cerrar', 'Close')}</button>
          </div>
        )}
        {children}
      </div>
    </CloseContext>,
    document.body,
  )
}

/** Tab goes around what is open, and Escape is the way out. */
function keepInside(e: KeyboardEvent<HTMLElement>) {
  const box = e.currentTarget
  // React also sends here the keys of a sheet opened from this one.
  if (e.key !== 'Tab' || !box.contains(e.target as Node)) return
  const stops = [...box.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), textarea')]
    .filter((el) => el.tabIndex >= 0 && el.checkVisibility())
  if (!stops.length) return e.preventDefault()
  const at = stops.indexOf(document.activeElement as HTMLElement)
  if (e.shiftKey ? at > 0 : at >= 0 && at < stops.length - 1) return
  if (!e.shiftKey && at < 0) return
  e.preventDefault()
  stops.at(e.shiftKey ? -1 : 0)!.focus()
}

const STEPS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }

/** The nearest one in the direction of the arrow key. */
export function nearest(from: HTMLElement, options: HTMLElement[], key: string): HTMLElement | undefined {
  const step = STEPS[key]
  if (!step) return
  const centre = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }
  const [x, y] = centre(from)
  const [dx, dy] = step
  const distance = (el: HTMLElement) => {
    const [ox, oy] = centre(el)
    const ahead = (ox - x) * dx + (oy - y) * dy
    const aside = Math.abs((ox - x) * dy) + Math.abs((oy - y) * dx)
    return ahead > 4 ? ahead + aside * 3 : Infinity
  }
  const [best] = options.map((el) => [distance(el), el] as const).sort(([a], [b]) => a - b)
  return best && best[0] < Infinity ? best[1] : undefined
}

/** Arrow keys go to the nearest option in that direction, whatever the number of columns. */
export function moveWithArrows(e: KeyboardEvent<HTMLElement>) {
  const step = STEPS[e.key]
  const from = e.target as HTMLElement
  const typing = from.matches('input')
  if (!step || (typing && e.key !== 'ArrowDown') || from.matches('input[type=range]')) return
  const options = [...e.currentTarget.querySelectorAll<HTMLElement>('.options button:not(:disabled)')]
  if (!options.length || !(typing || options.includes(from))) return
  e.preventDefault()
  if (typing) return options[0].focus()
  const next = nearest(from, options, e.key)
  if (next) next.focus()
  else if (e.key === 'ArrowUp') e.currentTarget.querySelector<HTMLElement>('input[type=search]')?.focus()
}
