import type { CSSProperties } from 'react'
import { setSpec, specOptions, toggleTrait, type Build, type Profession, type SpecLine } from '../game.ts'
import { hyphenate } from '../words.ts'
import { useDetails } from './Tooltip.tsx'

interface Props {
  profession: Profession
  build: Build
  onChange: (build: Build) => void
}

export function Specializations(props: Props) {
  return (
    <section aria-labelledby="specs-title">
      <h2 id="specs-title">Especializaciones de {props.profession.name.toLowerCase()}</h2>
      <div className="specs">
        {props.build.specs.map((spec, line) =>
          spec ? <Painted key={line} {...props} line={line} spec={spec} /> : <Chooser key={line} {...props} line={line} />)}
      </div>
    </section>
  )
}

/** An empty line: every specialization that fits, one click away. */
function Chooser({ profession, build, onChange, line }: Props & { line: number }) {
  const options = specOptions(profession, build, line)
  const groups = [
    { title: line === 2 ? 'Básicas' : `Elige la ${line === 0 ? 'primera' : 'segunda'}`, specs: options.filter((s) => !s.elite) },
    { title: 'De élite', specs: options.filter((s) => s.elite) },
  ]
  return (
    <div className="spec-chooser">
      {groups.filter((g) => g.specs.length).map(({ title, specs }) => (
        <div key={title} className="spec-group" role="group" aria-label={title}>
          <h3>{title}</h3>
          <div className="spec-options">
            {specs.map((spec) => (
              <button key={spec.id} type="button" onClick={() => onChange(setSpec(profession, build, line, spec.id))}>
                <img src={spec.icon} alt="" width="52" height="52" />
                {spec.name}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/** A chosen line: its painting, with the picked traits joined by a path. */
function Painted({ profession, build, onChange, line, spec }: Props & { line: number; spec: SpecLine }) {
  const details = useDetails()
  const data = profession.specializations.get(spec.id)!
  const trait = (id: number) => profession.traits.get(id)!
  const tiers = [0, 1, 2].map((tier) => ({
    minor: trait(data.minor_traits[tier]),
    majors: data.major_traits.slice(tier * 3, tier * 3 + 3).map(trait),
    picked: spec.traits[tier],
  }))

  return (
    <article className="spec" aria-label={data.name} style={{ '--art': `url(${data.background})` } as CSSProperties}>
      <div className="spec-name">
        <h3>{data.name}</h3>
        <button type="button" className="quiet" onClick={() => onChange(setSpec(profession, build, line, null))}>
          Cambiar
          <span className="sr-only"> {data.name}</span>
        </button>
      </div>
      <div className="tiers">
        {tiers.map(({ minor, majors, picked }, tier) => {
          const row = majors.findIndex((m) => m.id === picked)
          return (
            <div key={tier} className="tier" data-row={row < 0 ? undefined : row}>
              <button type="button" className="minor" aria-label={`${minor.name}, rasgo fijo`} {...details(minor)}>
                <img src={minor.icon} alt="" width="40" height="40" />
              </button>
              <Path row={row} />
              <div className="majors" role="group" aria-label={`Rasgos de nivel ${tier + 1}`}>
                {majors.map((major) => (
                  <button
                    key={major.id}
                    type="button"
                    className="major"
                    aria-pressed={major.id === picked}
                    onClick={() => onChange(toggleTrait(build, line, tier, major.id))}
                    {...details(major)}
                  >
                    <img src={major.icon} alt="" width="42" height="42" />
                    <span>{hyphenate(major.name)}</span>
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </article>
  )
}

/** The line from the fixed trait to the picked one. */
function Path({ row }: { row: number }) {
  return (
    <svg className="path" viewBox="0 0 24 150" preserveAspectRatio="none" aria-hidden="true">
      {row >= 0 && <path d={`M0 75L24 ${25 + row * 50}`} vectorEffect="non-scaling-stroke" />}
    </svg>
  )
}
