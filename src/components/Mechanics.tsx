import { useState } from 'react'
import type { Build, Profession } from '../game.ts'
import {
  choiceOptions, mechanics, petOptions, petSkill, setChoice, setPet, type KeySkill, type SetRow,
} from '../mechanics.ts'
import { hyphenate } from '../words.ts'
import { Picker, Plus, Segments, SkillRow, Zoomed } from './SkillRow.tsx'
import { useDetails } from './Tooltip.tsx'
import '../mechanics.css'

interface Props {
  profession: Profession
  build: Build
  onChange: (build: Build) => void
}

/** The profession's own keys, its pets, and the skill sets that replace the bar. */
export function Mechanics({ profession, build, onChange, attunement }: Props & { attunement: string }) {
  const [open, setOpen] = useState<string | null>(null)
  const [chosenSet, setChosenSet] = useState('')
  const { keys, sets, notes } = mechanics(profession, build, attunement)
  const picking = keys.find((k) => k.choice && k.key === open)
  const set = sets.find((s) => s.id === chosenSet) ?? sets[0]
  const choiceName = ({ choice, key }: KeySkill) => (choice!.kind === 'morph' ? `Protocolo de ${key}` : 'Familiar')

  return (
    <section aria-labelledby="mechanics-title" className="mechanics">
      <div className="title-row"><h2 id="mechanics-title">Mecánica</h2></div>
      {profession.pets.size > 0 && <Pets profession={profession} build={build} onChange={onChange} />}
      <SkillRow
        cells={keys.map((k) => ({
          skill: k.skill,
          badge: k.key,
          from: k.from,
          empty: k.empty,
          pick: k.choice && {
            label: choiceName(k),
            open: open === k.key,
            toggle: () => setOpen(open === k.key ? null : k.key),
          },
        }))}
      />
      {picking && (
        <Picker
          label={choiceName(picking)}
          options={choiceOptions(profession, build, picking.choice!).map(({ skill, ...rest }) => ({ ...rest, info: skill }))}
          onPick={(value) => {
            onChange(setChoice(build, picking.choice!, value))
            setOpen(null)
          }}
        />
      )}
      {set && (
        <div className="skill-set">
          {sets.length > 1
            ? <Segments label="Habilidades que sustituyen a otras" options={sets.map((s) => [s.id, s.name])} value={set.id} onPick={setChosenSet} />
            : <h3>{set.name}</h3>}
          {set.rows.map((row, i) => <Row key={i} {...row} />)}
        </div>
      )}
      {notes.map((note) => <p key={note}>{note}</p>)}
    </section>
  )
}

function Row({ label, keys, skills }: SetRow) {
  return (
    <div role="group" aria-label={label}>
      {label && <h4>{label}</h4>}
      <SkillRow cells={skills.map((skill, i) => ({ skill, blank: !skill, badge: keys?.[i] }))} />
    </div>
  )
}

function Pets({ profession, build, onChange }: Props) {
  const [open, setOpen] = useState<number | null>(null)
  const details = useDetails()
  return (
    <>
      <div className="pets">
        {build.pets.map((id, slot) => {
          const pet = id === null ? undefined : profession.pets.get(id)
          return (
            <button
              key={slot}
              type="button"
              className={pet ? 'pet' : 'pet empty'}
              aria-expanded={open === slot}
              aria-label={pet ? `Mascota ${slot + 1}: ${pet.name}` : `Elegir mascota ${slot + 1}`}
              onClick={() => setOpen(open === slot ? null : slot)}
              {...details(pet)}
            >
              {pet ? <Zoomed src={pet.icon} size={60} /> : <span className="hole"><Plus /></span>}
              <span>{pet ? hyphenate(pet.name) : `Mascota ${slot + 1}`}</span>
            </button>
          )
        })}
      </div>
      {open !== null && (
        <Picker
          label={`Mascota ${open + 1}`}
          options={petOptions(profession, build, open).map((pet) => ({
            value: pet.id, info: pet, from: petSkill(profession, pet).name, chosen: build.pets[open] === pet.id, zoom: true,
          }))}
          onPick={(id) => {
            onChange(setPet(build, open, id as number | null))
            setOpen(null)
          }}
        />
      )}
    </>
  )
}
