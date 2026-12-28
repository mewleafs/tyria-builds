import { useState } from 'react'
import {
  isTwoHanded, legendOptions, setLegend, setSkill, setWeapon, skillOptions, weaponOptions, weaponSkills,
  type Build, type Profession, type Skill,
} from '../game.ts'
import { ATTUNEMENTS, hyphenate, WEAPONS } from '../words.ts'
import { useDetails } from './Tooltip.tsx'

interface Props {
  profession: Profession
  build: Build
  onChange: (build: Build) => void
}

const SLOT_NAMES = ['Curación', 'Utilidad 1', 'Utilidad 2', 'Utilidad 3', 'Élite']

export function Skills(props: Props) {
  return (
    <div className="skills">
      <Weapons {...props} />
      {props.profession.legends.length ? <Legends {...props} /> : <SlotSkills {...props} />}
    </div>
  )
}

function Weapons({ profession, build, onChange }: Props) {
  const [attunement, setAttunement] = useState('Fire')
  const elementalist = profession.id === 'Elementalist'
  return (
    <section aria-labelledby="weapons-title">
      <div className="title-row">
        <h2 id="weapons-title">Armas</h2>
        {elementalist && (
          <div className="segments" role="group" aria-label="Sintonía">
            {Object.entries(ATTUNEMENTS).map(([id, name]) => (
              <button key={id} type="button" aria-pressed={id === attunement} onClick={() => setAttunement(id)}>{name}</button>
            ))}
          </div>
        )}
      </div>
      {build.weapons.map((set, i) => (
        <div key={i} className="weapon-set" role="group" aria-label={`Set de armas ${i + 1}`}>
          <div className="weapon-selects">
            <WeaponSelect
              label={`Mano principal, set ${i + 1}`}
              empty="Mano principal"
              options={weaponOptions(profession, 'main')}
              value={set.main}
              onChange={(id) => onChange(setWeapon(profession, build, i, 'main', id))}
            />
            <WeaponSelect
              label={`Mano secundaria, set ${i + 1}`}
              empty={isTwoHanded(profession, set.main) ? 'A dos manos' : 'Mano secundaria'}
              options={weaponOptions(profession, 'off')}
              value={set.off}
              disabled={isTwoHanded(profession, set.main)}
              onChange={(id) => onChange(setWeapon(profession, build, i, 'off', id))}
            />
          </div>
          <SkillRow skills={weaponSkills(profession, set, elementalist ? attunement : undefined)} />
        </div>
      ))}
    </section>
  )
}

function WeaponSelect({ label, empty, options, value, disabled, onChange }: {
  label: string
  empty: string
  options: string[]
  value: string | null
  disabled?: boolean
  onChange: (id: string | null) => void
}) {
  const sorted = [...options].sort((a, b) => WEAPONS[a].localeCompare(WEAPONS[b], 'es'))
  return (
    <select aria-label={label} value={value ?? ''} disabled={disabled} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">{empty}</option>
      {sorted.map((id) => <option key={id} value={id}>{WEAPONS[id]}</option>)}
    </select>
  )
}

/** Skills that can be read but not picked here. */
function SkillRow({ skills }: { skills: (Skill | null)[] }) {
  const details = useDetails()
  return (
    <ul className="skill-row">
      {skills.map((skill, i) => (
        <li key={i}>
          {skill ? (
            <button type="button" className="skill" {...details(skill)}>
              <img src={skill.icon} alt="" width="60" height="60" />
              <span>{hyphenate(skill.name)}</span>
            </button>
          ) : <span className="skill empty"><span className="hole" /></span>}
        </li>
      ))}
    </ul>
  )
}

function SlotSkills({ profession, build, onChange }: Props) {
  const [open, setOpen] = useState<number | null>(null)
  const details = useDetails()
  const pick = (slot: number, id: number | null) => {
    onChange(setSkill(build, slot, id))
    setOpen(null)
  }
  return (
    <section aria-labelledby="skills-title">
      <div className="title-row"><h2 id="skills-title">Habilidades</h2></div>
      <ul className="skill-row">
        {build.skills.map((id, slot) => {
          const skill = id === null ? undefined : profession.skills.get(id)
          return (
            <li key={slot}>
              <button
                type="button"
                className={skill ? 'skill' : 'skill empty'}
                aria-expanded={open === slot}
                aria-label={skill ? `${SLOT_NAMES[slot]}: ${skill.name}` : `Elegir ${SLOT_NAMES[slot].toLowerCase()}`}
                onClick={() => setOpen(open === slot ? null : slot)}
                {...details(skill)}
              >
                {skill ? <img src={skill.icon} alt="" width="60" height="60" /> : <span className="hole"><Plus /></span>}
                <span>{skill ? hyphenate(skill.name) : SLOT_NAMES[slot].replace(/ \d/, '')}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {open !== null && (
        <div className="picker" role="group" aria-label={`Opciones de ${SLOT_NAMES[open].toLowerCase()}`}>
          {skillOptions(profession, build, open).map((skill) => (
            <button
              key={skill.id}
              type="button"
              aria-pressed={build.skills[open] === skill.id}
              onClick={() => pick(open, build.skills[open] === skill.id ? null : skill.id)}
              {...details(skill)}
            >
              <img src={skill.icon} alt="" width="40" height="40" />
              {skill.name}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

function Legends({ profession, build, onChange }: Props) {
  return (
    <section aria-labelledby="skills-title">
      <div className="title-row"><h2 id="skills-title">Leyendas</h2></div>
      {build.legends.map((id, slot) => {
        const legend = profession.legends.find((l) => l.id === id)
        const skills = legend ? [legend.heal, ...legend.utilities, legend.elite] : [null, null, null, null, null]
        return (
          <div key={slot} className="weapon-set" role="group" aria-label={`Leyenda ${slot + 1}`}>
            <div className="weapon-selects">
              <select
                aria-label={`Leyenda ${slot + 1}`}
                value={id ?? ''}
                onChange={(e) => onChange(setLegend(build, slot, e.target.value || null))}
              >
                <option value="">Elige una leyenda</option>
                {legendOptions(profession, build, slot).map((l) => (
                  <option key={l.id} value={l.id}>{profession.skills.get(l.swap)!.name}</option>
                ))}
              </select>
            </div>
            <SkillRow skills={skills.map((s) => (s === null ? null : profession.skills.get(s)!))} />
          </div>
        )
      })}
    </section>
  )
}

function Plus() {
  return <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
}
