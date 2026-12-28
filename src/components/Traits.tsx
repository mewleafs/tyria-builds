import { useState, type CSSProperties, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { setSpec, specOptions, toggleTrait, type Build, type Profession, type SpecLine } from '../game.ts'
import { t } from '../i18n.ts'
import { Options, Down, type Group } from './Options.tsx'
import { moveWithArrows, nearest, Popover } from './Popover.tsx'
import { useDetails } from './Tooltip.tsx'
import { Words } from './Words.tsx'

interface Props {
  profession: Profession
  build: Build
  onChange: (build: Build) => void
}

const lineName = (line: number) => t(['primera', 'segunda', 'tercera'][line], ['first', 'second', 'third'][line])

export function Traits(props: Props) {
  return (
    <div className="specs">
      {props.build.specs.map((spec, line) =>
        spec ? <Painted key={line} {...props} line={line} spec={spec} /> : <EmptyLine key={line} {...props} line={line} />)}
    </div>
  )
}

/** The ones in other lines are here too, dimmed: they move to this one. */
const groupsFor = (profession: Profession, build: Build, line: number): Group[] => {
  const free = specOptions(profession, build, line)
  const lineOf = (id: number) => build.specs.findIndex((s, i) => i !== line && s?.id === id)
  const options = [...profession.specializations.values()].filter((s) => free.includes(s) || (!s.elite && lineOf(s.id) >= 0))
  return [
    { title: t('Básicas', 'Core'), options: options.filter((s) => !s.elite) },
    { title: t('De élite', 'Elite'), options: options.filter((s) => s.elite) },
  ].filter((g) => g.options.length).map((g) => ({
    title: line === 2 ? g.title : undefined,
    options: g.options.map(({ id, name, icon }) => ({
      value: id, name, icon, dim: lineOf(id) >= 0, sub: lineOf(id) >= 0 ? t(`Pasa aquí desde la ${lineName(lineOf(id))} línea`, `Moves here from the ${lineName(lineOf(id))} line`) : undefined,
    })),
  }))
}

/** An empty line: every specialization that fits, one click away. */
function EmptyLine({ profession, build, onChange, line }: Props & { line: number }) {
  return (
    <section className="spec-empty" onKeyDown={moveWithArrows} aria-label={t(`${lineName(line)} especialización`, `${lineName(line)} specialization`)}>
      <h2>{t(`Elige la ${lineName(line)} especialización`, `Choose your ${lineName(line)} specialization`)}</h2>
      <Options
        groups={groupsFor(profession, build, line)}
        value={null}
        onPick={(id) => {
          flushSync(() => onChange(setSpec(profession, build, line, id as number)))
          // The list is gone, so the focus goes on to the first tier.
          if (document.activeElement === document.body) document.querySelectorAll('.specs > *')[line]?.querySelector<HTMLElement>('.majors button')?.focus({ preventScroll: true })
        }}
      />
    </section>
  )
}

/** A chosen line: its painting, with the picked traits joined by a path. */
function Painted({ profession, build, onChange, line, spec }: Props & { line: number; spec: SpecLine }) {
  const data = profession.specializations.get(spec.id)!
  return (
    <section className="spec" aria-label={data.name} style={{ '--art': `url(${data.background})` } as CSSProperties}>
      <Popover
        label={t(`Cambiar ${data.name}`, `Change ${data.name}`)}
        width={line === 2 ? 44 : 34}
        trigger={(props) => (
          <button {...props} className="spec-name" aria-label={t(`${data.name}: cambiar especialización`, `${data.name}: change specialization`)}>
            <b>{data.name}</b>
            <span>{t('Cambiar', 'Change')}<Down /></span>
          </button>
        )}
      >
        <Options
          groups={groupsFor(profession, build, line)}
          value={spec.id}
          onPick={(id) => onChange(setSpec(profession, build, line, id as number))}
          onClear={() => onChange(setSpec(profession, build, line, null))}
        />
      </Popover>
      <Tiers profession={profession} spec={spec} onTrait={(tier, id) => onChange(toggleTrait(build, line, tier, id))} />
    </section>
  )
}

/** The same line, only to look at. */
export function Strip({ profession, spec }: { profession: Profession; spec: SpecLine }) {
  const data = profession.specializations.get(spec.id)!
  return (
    <section className="spec" aria-label={data.name} style={{ '--art': `url(${data.background})` } as CSSProperties}>
      <div className="spec-name"><b>{data.name}</b></div>
      <Tiers profession={profession} spec={spec} />
    </section>
  )
}

/** Where the paths start and end, in their own 24 × 144 units. */
const rowAt = (row: number) => 24 + row * 48
const MIDDLE = rowAt(1)
/** It leaves and arrives level, so that it goes into each trait's frame without a corner. */
const curve = (from: number, to: number) => `M0 ${from}C14 ${from} 10 ${to} 24 ${to}`

/**
 * On a phone, from a chosen trait to the next one, in 24 × 96 units between the first row of icons and the last. It
 * changes rows between the columns, where it crosses no name.
 */
const elbow = (from: number, to: number) => {
  if (from === to) return `M0 ${from}H24`
  const bend = to > from ? 5 : -5
  return `M0 ${from}H9Q12 ${from} 12 ${from + bend}V${to - bend}Q12 ${to} 15 ${to}H24`
}

function Tiers({ profession, spec, onTrait }: { profession: Profession; spec: SpecLine; onTrait?: (tier: number, id: number) => void }) {
  const details = useDetails()
  const data = profession.specializations.get(spec.id)!
  const trait = (id: number) => profession.traits.get(id)!
  /** Where the chosen one of a tier is, from the top. None is -1. */
  const rowOf = (tier: number) => data.major_traits.slice(tier * 3, tier * 3 + 3).findIndex((id) => id === spec.traits[tier])
  // Tab stops once in each tier, at the chosen trait, and the arrows go around the whole line.
  const [focused, setFocused] = useState<number>()
  const move = (e: KeyboardEvent<HTMLElement>) => {
    const from = (e.target as HTMLElement).closest('button')
    // The keys pressed in a details sheet arrive here too.
    if (!from || !e.currentTarget.contains(from)) return
    const next = nearest(from, [...e.currentTarget.closest('.spec')!.querySelectorAll<HTMLElement>('.tier button')], e.key)
    if (e.key.startsWith('Arrow')) e.preventDefault()
    next?.focus()
  }
  return (
    <>
      {[0, 1, 2].map((tier) => {
        const minor = trait(data.minor_traits[tier])
        const majors = data.major_traits.slice(tier * 3, tier * 3 + 3).map(trait)
        const picked = spec.traits[tier]
        const row = rowOf(tier)
        const inTier = [minor, ...majors].map(({ id }) => id)
        const stop = focused !== undefined && inTier.includes(focused) ? focused : row >= 0 ? majors[row].id : majors[0].id
        const tabStop = (id: number) => ({ tabIndex: id === stop ? 0 : -1, 'data-trait': id })
        return (
          <div
            key={tier}
            className="tier"
            onKeyDown={move}
            onFocusCapture={(e) => setFocused(Number((e.target as HTMLElement).dataset.trait) || undefined)}
            onBlurCapture={() => setFocused(undefined)}
          >
            <button type="button" className="minor" {...tabStop(minor.id)} aria-label={t(`${minor.name}, rasgo fijo`, `${minor.name}, minor trait`)} {...details(minor)}>
              <img src={minor.icon} alt="" />
            </button>
            <svg className="path" viewBox="0 0 24 144" preserveAspectRatio="none" aria-hidden="true">
              {row >= 0 && <path d={curve(MIDDLE, rowAt(row))} vectorEffect="non-scaling-stroke" />}
            </svg>
            <div className="majors" role="group" aria-label={t(`Rasgos de nivel ${tier + 1}`, `Tier ${tier + 1} traits`)}>
              {majors.map((major) => (
                <button
                  key={major.id}
                  type="button"
                  {...tabStop(major.id)}
                  aria-pressed={major.id === picked}
                  data-long={major.name.length > 30 || undefined}
                  {...details(onTrait ? { ...major, action: { label: major.id === picked ? t('Quitar de la build', 'Remove from the build') : t('Elegir', 'Choose'), run: () => onTrait(tier, major.id), once: true } } : major)}
                >
                  <img src={major.icon} alt="" />
                  <span><Words>{major.name}</Words></span>
                </button>
              ))}
              {row >= 0 && rowOf(tier + 1) >= 0 && (
                <svg className="step" viewBox="0 0 24 96" preserveAspectRatio="none" aria-hidden="true">
                  <path d={elbow(row * 48, rowOf(tier + 1) * 48)} vectorEffect="non-scaling-stroke" />
                </svg>
              )}
            </div>
            {tier < 2 && (
              <svg className="path" viewBox="0 0 24 144" preserveAspectRatio="none" aria-hidden="true">
                {row >= 0 && <path d={curve(rowAt(row), MIDDLE)} vectorEffect="non-scaling-stroke" />}
              </svg>
            )}
          </div>
        )
      })}
    </>
  )
}
