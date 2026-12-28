import { useState, type ReactNode } from 'react'
import type { GearFile } from '../../scripts/data/types.ts'
import type { Build, Profession } from '../game.ts'
import { totals, type Attribute } from '../gear.ts'
import { ATTRIBUTES } from '../words.ts'

const ORDER: Attribute[] = [
  'Power', 'Precision', 'Toughness', 'Vitality', 'CritDamage', 'ConditionDamage', 'ConditionDuration', 'BoonDuration', 'Healing',
]
const number = (n: number) => n.toLocaleString('es', { useGrouping: 'always' } as Intl.NumberFormatOptions)
const percent = (n: number) => `${n.toLocaleString('es', { maximumFractionDigits: 2 })} %`

/** The attributes of the build with the active weapon set. `children` goes next to the title. */
export function Attributes({ profession, build, gear, children }: {
  profession: Profession
  build: Build
  gear: GearFile
  children: ReactNode
}) {
  const [picked, setPicked] = useState(0)
  const filled = build.weapons.map(({ main, off }) => Boolean(main || off))
  // With weapons in a single set, that one is the active one.
  const set = filled[picked] || !filled[1 - picked] ? picked : 1 - picked
  const sum = totals(profession, build, gear, set)
  const rows = [
    ...ORDER.map((a) => [ATTRIBUTES[a], number(sum.attributes[a])]),
    ['Salud', number(sum.health)],
    ['Armadura', number(sum.armor)],
    ['Probabilidad de daño crítico', percent(sum.critChance)],
    ['Daño crítico', percent(sum.critDamage)],
    ['Duración de condición', percent(sum.conditionDuration)],
    ['Duración de bendición', percent(sum.boonDuration)],
    ...sum.durations.map(({ name, value }) => [`Duración de ${name}`, percent(value)]),
  ]
  return (
    <aside aria-labelledby="stats-title">
      <div className="title-row">
        <h2 id="stats-title">Atributos</h2>
        {children}
      </div>
      {filled[0] && filled[1] && (
        <div className="segments" role="group" aria-label="Armas activas">
          {[0, 1].map((i) => (
            <button key={i} type="button" aria-pressed={i === set} onClick={() => setPicked(i)}>Set de armas {i + 1}</button>
          ))}
        </div>
      )}
      <dl>
        {rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
      </dl>
      <p>Nivel 80 con equipo ascendido o legendario, sin infusiones ni comida.</p>
      {sum.situational.length > 0 && (
        <p>
          Sin contar lo que estos rasgos dan solo en ciertas situaciones:{' '}
          {sum.situational.map((id) => profession.traits.get(id)!.name).join(', ')}.
        </p>
      )}
    </aside>
  )
}
