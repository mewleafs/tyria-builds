import { useState } from 'react'
import {
  hasSpec, isTwoHanded, legendOptions, setLegend, setRace, setSkill, setWeapon, skillOptions, weaponOptions, weaponSkills,
  type Build, type Profession,
} from '../game.ts'
import { WEAVER } from '../mechanics.ts'
import { ATTUNEMENTS, WEAPONS } from '../words.ts'
import { Mechanics } from './Mechanics.tsx'
import { Picker, Segments, SkillRow } from './SkillRow.tsx'

interface Props {
  profession: Profession
  build: Build
  onChange: (build: Build) => void
}

const SLOT_NAMES = ['Curación', 'Utilidad 1', 'Utilidad 2', 'Utilidad 3', 'Élite']

/** The attunement of each hand. Only weavers can have two different ones. */
type Attunements = [main: string, off: string]

/** The data has "sintonía principal", but no name for the other one. */
const OFF_ATTUNEMENT = 'Sintonía secundaria' // own translation

export function Skills(props: Props) {
  const { profession, build } = props
  const [[main, off], setAttunements] = useState<Attunements>(['Fire', 'Fire'])
  const weaver = hasSpec(build, WEAVER)
  return (
    <div className="skills">
      <Weapons {...props} attunements={[main, weaver ? off : main]} weaver={weaver} onAttune={setAttunements} />
      <div className="skills-side">
        {profession.legends.length ? <Legends {...props} /> : <SlotSkills {...props} />}
        <Mechanics {...props} attunement={main} />
      </div>
    </div>
  )
}

function Weapons({ profession, build, onChange, attunements: [main, off], weaver, onAttune }: Props & {
  attunements: Attunements
  weaver: boolean
  onAttune: (attunements: Attunements) => void
}) {
  const elementalist = profession.id === 'Elementalist'
  const elements = Object.entries(ATTUNEMENTS)
  return (
    <section aria-labelledby="weapons-title">
      <div className="title-row">
        <h2 id="weapons-title">Armas</h2>
        {elementalist && !weaver && (
          <Segments label="Sintonía" options={elements} value={main} onPick={(id) => onAttune([id, id])} />
        )}
      </div>
      {weaver && (
        <div className="attunements">
          <span>Sintonía principal</span>
          <Segments label="Sintonía principal" options={elements} value={main} onPick={(id) => onAttune([id, off])} />
          <span>{OFF_ATTUNEMENT}</span>
          <Segments label={OFF_ATTUNEMENT} options={elements} value={off} onPick={(id) => onAttune([main, id])} />
        </div>
      )}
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
          <SkillRow
            cells={(elementalist ? weaponSkills(profession, set, main, off) : weaponSkills(profession, set)).map((skill) => ({ skill }))}
          />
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

function SlotSkills({ profession, build, onChange }: Props) {
  const [open, setOpen] = useState<number | null>(null)
  const race = profession.races.find((r) => r.id === build.race)
  return (
    <section aria-labelledby="skills-title">
      <div className="title-row">
        <h2 id="skills-title">Habilidades</h2>
        <select
          className="race"
          aria-label="Raza, para sus habilidades propias"
          value={build.race ?? ''}
          onChange={(e) => onChange(setRace(profession, build, e.target.value || null))}
        >
          <option value="">Sin raza</option>
          {profession.races.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </div>
      <SkillRow
        cells={build.skills.map((id, slot) => ({
          skill: id === null ? null : profession.skills.get(id)!,
          empty: SLOT_NAMES[slot].replace(/ \d/, ''),
          pick: { label: SLOT_NAMES[slot], open: open === slot, toggle: () => setOpen(open === slot ? null : slot) },
        }))}
      />
      {open !== null && (
        <Picker
          label={SLOT_NAMES[open]}
          options={skillOptions(profession, build, open).map((skill) => ({
            value: skill.id,
            info: skill,
            from: race?.skills.includes(skill.id) ? race.name : undefined,
            chosen: build.skills[open] === skill.id,
          }))}
          onPick={(id) => {
            onChange(setSkill(build, open, id as number | null))
            setOpen(null)
          }}
        />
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
            <SkillRow cells={skills.map((s) => ({ skill: s === null ? null : profession.skills.get(s)! }))} />
          </div>
        )
      })}
    </section>
  )
}
