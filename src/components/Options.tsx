import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { t } from '../i18n.ts'
import { usePhone, useClose } from './Popover.tsx'
import { Description, GameText, useDetails, useFactText, type Info } from './Tooltip.tsx'

export interface Option {
  value: string | number
  name: string
  icon?: string
  /** For pictures with a wide empty margin, as the pets have. */
  zoom?: boolean
  /** It's in use somewhere else. */
  dim?: boolean
  /** A second line that is always there. */
  sub?: string
  /** What to show in the tooltip. */
  info?: Info
}

export interface Group {
  title?: string
  options: Option[]
  /** In place of the options, when there are none. */
  hint?: ReactNode
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/**
 * Everything that fits in a place, in groups. In a popover it closes after picking, unless `stay`:
 * then picking the chosen one again takes it out.
 */
export function Options({ groups, value, search, stay, columns, onPick, onClear }: {
  groups: Group[]
  value: string | number | null
  /** Adds a search box with this placeholder. */
  search?: string
  stay?: boolean
  columns?: number
  onPick: (value: string | number) => void
  onClear?: () => void
}) {
  const [text, setText] = useState('')
  const close = useClose()
  const phone = usePhone()
  const factText = useFactText()
  const stays = useStill()
  /** Tab stops once in each list, at the chosen option or the first, and the arrows go around. */
  const [focused, setFocused] = useState<Option['value']>()
  // Without a mouse this is where to read what is already chosen.
  const chosen = phone ? groups.flatMap((g) => g.options).find((o) => o.value === value)?.info : undefined
  const words = plain(text).split(/\s+/)
  const fits = ({ name, sub, info }: Option) => {
    const all = plain(`${name} ${sub ?? ''} ${info?.description ?? ''} ${info ? factText(info) : ''}`)
    return words.every((w) => all.includes(w))
  }
  const shown = groups
    .map((g) => ({ ...g, options: text ? g.options.filter(fits) : g.options }))
    .filter((g) => g.options.length || (g.hint && !text))
  const done = (act: () => void) => { act(); if (!stay) { close(); ignoreSecondClick() } }
  const clearable = onClear && value !== null && !stay
  const current = groups.flatMap((g) => g.options).find((o) => o.value === value)?.name ?? ''
  const values = shown.flatMap((g) => g.options).map((o) => o.value)
  const stop = [focused, value].find((v) => v !== undefined && v !== null && values.includes(v)) ?? values[0]

  return (
    <>
      {chosen?.facts && <div className="chosen-details"><Description info={chosen} /></div>}
      {(search || clearable) && (
        <div className="options-head">
          {search && (
            <input type="search" placeholder={search} aria-label={search} value={text} onChange={(e) => setText(e.target.value)} />
          )}
          {clearable && <button type="button" className="button" onClick={() => done(onClear)}>{t(`Quitar ${current}`, `Remove ${current}`).trim()}</button>}
        </div>
      )}
      <div className="options-list" style={columns ? { '--columns': columns } as React.CSSProperties : undefined}>
        {shown.map(({ title, options, hint }, i) => (
          <div key={title ?? i} role={title && 'group'} aria-label={title}>
            {title && <h3>{title}</h3>}
            {options.length ? (
              <div className="options">
                {options.map((option) => (
                  <Choice
                    key={option.value}
                    option={option}
                    chosen={option.value === value}
                    stop={option.value === stop}
                    onFocus={() => setFocused(option.value)}
                    onPick={(button) => done(() => {
                      stays(button)
                      if (option.value !== value) onPick(option.value)
                      else if (stay) onClear?.()
                    })}
                  />
                ))}
              </div>
            ) : <p className="hint">{hint}</p>}
          </div>
        ))}
        {!shown.length && <p className="hint">{t(`Nada coincide con «${text}».`, `Nothing matches “${text}”.`)}</p>}
      </div>
    </>
  )
}

/** A double click on an option that closes its chooser doesn't reach what is behind it. */
function ignoreSecondClick() {
  const ignore = (e: globalThis.MouseEvent) => { if (e.detail > 1) { e.stopPropagation(); e.preventDefault() } }
  addEventListener('click', ignore, true)
  setTimeout(() => removeEventListener('click', ignore, true), 600)
}

/** What a choice adds over a list doesn't move the list from under the pointer: what scrolls it takes the difference. */
function useStill() {
  const before = useRef<{ button: HTMLElement; top: number }>(null)
  useLayoutEffect(() => {
    if (!before.current) return
    const { button, top } = before.current
    before.current = null
    if (!button.isConnected) return
    const moved = button.getBoundingClientRect().top - top
    let box = button.parentElement
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement
    if (moved) (box ?? document.scrollingElement!).scrollTop += moved
  })
  return (button: HTMLElement) => { before.current = { button, top: button.getBoundingClientRect().top } }
}

function Choice({ option: { name, icon, zoom, dim, sub, info }, chosen, stop, onFocus, onPick }: {
  option: Option
  chosen: boolean
  stop: boolean
  onFocus: () => void
  onPick: (button: HTMLElement) => void
}) {
  const details = useDetails(false)
  const phone = usePhone()
  // Without a mouse there is no tooltip to read before choosing.
  const description = phone && !sub && info?.description
  return (
    <button
      type="button" aria-pressed={chosen} tabIndex={stop ? 0 : -1} data-dim={dim || undefined}
      onClick={(e) => onPick(e.currentTarget)} onFocusCapture={onFocus} {...(phone ? {} : details(info))}
    >
      {icon && <Icon src={icon} zoom={zoom} />}
      <span>
        <b>{name}</b>
        {sub && <small>{sub}</small>}
        {description && <small className="clamp"><GameText source={description} /></small>}
      </span>
    </button>
  )
}

export const Icon = ({ src, zoom }: { src: string; zoom?: boolean }) => (
  <span className={zoom ? 'icon zoomed' : 'icon'}><img src={src} alt="" loading="lazy" /></span>
)

export const Plus = () => <svg className="plus" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
export const Minus = () => <svg className="plus" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
export const Down = () => <svg className="down" viewBox="0 0 12 8" aria-hidden="true"><path d="M1.5 1.5 6 6l4.5-4.5" /></svg>
