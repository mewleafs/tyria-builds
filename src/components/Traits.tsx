import type { CSSProperties } from 'react'
import { setSpec, specOptions, toggleTrait, type Build, type Profession, type SpecLine } from '../game.ts'
import { Options, Down, type Group } from './Options.tsx'
import { Popover } from './Popover.tsx'
import { useDetails } from './Tooltip.tsx'
import { Words } from './Words.tsx'

interface Props {
  profession: Profession
  build: Build
  onChange: (build: Build) => void
}

const LINES = ['primera', 'segunda', 'tercera']

export function Traits(props: Props) {
  return (
    <div className="specs">
      {props.build.specs.map((spec, line) =>
        spec ? <Painted key={line} {...props} line={line} spec={spec} /> : <EmptyLine key={line} {...props} line={line} />)}
    </div>
  )
}

/** `all` adds the ones in other lines, which change places with this one. */
const groupsFor = (profession: Profession, build: Build, line: number, all?: boolean): Group[] => {
  const free = specOptions(profession, build, line)
  const lineOf = (id: number) => build.specs.findIndex((s, i) => i !== line && s?.id === id)
  const options = [...profession.specializations.values()].filter((s) => free.includes(s) || (all && !s.elite && lineOf(s.id) >= 0))
  return [
    { title: 'Básicas', options: options.filter((s) => !s.elite) },
    { title: 'De élite', options: options.filter((s) => s.elite) },
  ].filter((g) => g.options.length).map((g) => ({
    title: line === 2 ? g.title : undefined,
    options: g.options.map(({ id, name, icon }) => ({
      value: id, name, icon, sub: lineOf(id) >= 0 ? `Pasa aquí desde la ${LINES[lineOf(id)]} línea` : undefined,
    })),
  }))
}

/** An empty line: every specialization that fits, one click away. */
function EmptyLine({ profession, build, onChange, line }: Props & { line: number }) {
  return (
    <section className="spec-empty" aria-label={`${LINES[line]} especialización`}>
      <h2>Elige la {LINES[line]} especialización</h2>
      <Options
        groups={groupsFor(profession, build, line)}
        value={null}
        onPick={(id) => onChange(setSpec(profession, build, line, id as number))}
      />
    </section>
  )
}

/** A chosen line: its painting, with the picked traits joined by a path. */
function Painted({ profession, build, onChange, line, spec }: Props & { line: number; spec: SpecLine }) {
  const details = useDetails()
  const data = profession.specializations.get(spec.id)!
  const trait = (id: number) => profession.traits.get(id)!
  return (
    <section className="spec" aria-label={data.name} style={{ '--art': `url(${data.background})` } as CSSProperties}>
      <Popover
        label={`Cambiar ${data.name}`}
        width={line === 2 ? 44 : 34}
        trigger={(props) => (
          <button {...props} className="spec-name" aria-label={`${data.name}: cambiar especialización`}>
            <b>{data.name}</b>
            <span>Cambiar<Down /></span>
          </button>
        )}
      >
        <Options
          groups={groupsFor(profession, build, line, true)}
          value={spec.id}
          onPick={(id) => onChange(setSpec(profession, build, line, id as number))}
          onClear={() => onChange(setSpec(profession, build, line, null))}
        />
      </Popover>
      {[0, 1, 2].map((tier) => {
        const minor = trait(data.minor_traits[tier])
        const majors = data.major_traits.slice(tier * 3, tier * 3 + 3).map(trait)
        const picked = spec.traits[tier]
        const row = majors.findIndex((m) => m.id === picked)
        return (
          <div key={tier} className="tier">
            <button type="button" className="minor" aria-label={`${minor.name}, rasgo fijo`} {...details(minor)}>
              <img src={minor.icon} alt="" />
            </button>
            <svg className="path" viewBox="0 0 24 144" preserveAspectRatio="none" aria-hidden="true">
              {row >= 0 && <path d={`M0 72L24 ${24 + row * 48}`} vectorEffect="non-scaling-stroke" />}
            </svg>
            <div className="majors" role="group" aria-label={`Rasgos de nivel ${tier + 1}`}>
              {majors.map((major) => (
                <button
                  key={major.id}
                  type="button"
                  aria-pressed={major.id === picked}
                  data-long={major.name.length > 30 || undefined}
                  onClick={() => onChange(toggleTrait(build, line, tier, major.id))}
                  {...details(major)}
                >
                  <img src={major.icon} alt="" />
                  <span><Words>{major.name}</Words></span>
                </button>
              ))}
            </div>
          </div>
        )
      })}
    </section>
  )
}
