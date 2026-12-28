import type { ReactNode } from 'react'
import type { Skill } from '../game.ts'
import { hyphenate } from '../words.ts'
import { useDetails, type Info } from './Tooltip.tsx'

export interface Cell {
  skill: Skill | null
  /** The key that uses it, when it isn't clear from its place in the row. */
  badge?: string
  /** Under the name: the weapon, pet or legend that it comes from. */
  from?: string
  /** What to say under an empty slot. */
  empty?: string
  /** Leaves the place blank instead of drawing an empty slot. */
  blank?: boolean
  /** Makes it a button that opens its options. */
  pick?: { label: string; open: boolean; toggle: () => void }
}

export function SkillRow({ cells }: { cells: Cell[] }) {
  return <ul className="skill-row">{cells.map((cell, i) => <li key={i}>{!cell.blank && <SkillCell {...cell} />}</li>)}</ul>
}

function SkillCell({ skill, badge, from, empty, pick }: Cell) {
  const details = useDetails()
  const content = (
    <>
      {skill ? <img src={skill.icon} alt="" width="60" height="60" /> : <span className="hole">{pick && <Plus />}</span>}
      {badge && <kbd>{badge}</kbd>}
      {(skill || empty) && <span>{hyphenate(skill?.name ?? empty!)}</span>}
      {from && skill && <small>{hyphenate(from)}</small>}
    </>
  )
  if (!pick && !skill) return <span className="skill empty">{content}</span>
  return (
    <button
      type="button"
      className={skill ? 'skill' : 'skill empty'}
      aria-expanded={pick?.open}
      aria-label={pick && (skill ? `${pick.label}: ${skill.name}` : `Elegir ${pick.label.toLowerCase()}`)}
      onClick={pick?.toggle}
      {...details(skill)}
    >
      {content}
    </button>
  )
}

export interface Option {
  value: string | number
  info: Info & { icon?: string }
  from?: string
  chosen: boolean
  /** For pictures with a wide empty margin, as the pets have. */
  zoom?: boolean
}

/** Everything that fits in a slot, one click away. Picking the chosen one takes it out. */
export function Picker({ label, options, onPick }: {
  label: string
  options: Option[]
  onPick: (value: Option['value'] | null) => void
}) {
  const details = useDetails()
  return (
    <div className="picker" role="group" aria-label={`Opciones de ${label.toLowerCase()}`}>
      {options.map(({ value, info, from, chosen, zoom }) => (
        <button key={value} type="button" aria-pressed={chosen} onClick={() => onPick(chosen ? null : value)} {...details(info)}>
          {zoom ? <Zoomed src={info.icon!} size={40} /> : <img src={info.icon} alt="" width="40" height="40" />}
          <span>{info.name}{from && <small>{from}</small>}</span>
        </button>
      ))}
    </div>
  )
}

export const Zoomed = ({ src, size }: { src: string; size: number }) => (
  <span className="zoomed"><img src={src} alt="" width={size} height={size} /></span>
)

/** Buttons side by side where one is always on. */
export function Segments({ label, options, value, onPick }: {
  label: string
  options: [id: string, name: ReactNode][]
  value: string
  onPick: (id: string) => void
}) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {options.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onPick(id)}>{name}</button>
      ))}
    </div>
  )
}

export function Plus() {
  return <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
}
