import type { CSSProperties } from 'react'
import type { Build, Profession, ProfessionSummary } from '../game.ts'
import { byWeight } from '../gear.ts'
import { RACES } from '../words.ts'
import { Down, Options } from './Options.tsx'
import { Popover } from './Popover.tsx'

const races = Object.entries(RACES).map(([value, name]) => ({ value, name }))

/** Who you are playing: the elite specialization names you, and both choosers are always there. */
export function Character({ professions, profession, build, onProfession, onRace }: {
  professions: ProfessionSummary[]
  profession: Profession
  build: Build
  onProfession: (id: string) => void
  onRace: (id: string | null) => void
}) {
  const elite = build.specs.map((s) => profession.specializations.get(s?.id ?? 0)).find((s) => s?.elite)
  return (
    <div className="who">
      <img src={profession.icon} alt="" />
      <div>
        <h2>{elite?.name ?? profession.name}</h2>
        <div>
          <Popover
            label="Profesión"
            width={36}
            trigger={(props) => <button {...props} className="drop"><span className="sr-only">Profesión: </span>{profession.name}<Down /></button>}
          >
            <Options
              groups={[{ options: byWeight(professions).map(({ id, name, icon_big }) => ({ value: id, name, icon: icon_big })) }]}
              value={profession.id}
              onPick={(id) => onProfession(id as string)}
            />
            <p className="hint">Cada profesión guarda su propia build.</p>
          </Popover>
          <Popover
            label="Raza"
            width={22}
            trigger={(props) => (
              <button {...props} className="drop">
                {build.race ? <><span className="sr-only">Raza: </span>{RACES[build.race]}</> : 'Elige raza'}<Down />
              </button>
            )}
          >
            <Options columns={2} groups={[{ options: races }]} value={build.race} onPick={(id) => onRace(id as string)} onClear={() => onRace(null)} />
            <p className="hint">{profession.races.length ? 'Opcional' : 'Los retornados no pueden usar habilidades de raza.'}</p>
          </Popover>
        </div>
      </div>
    </div>
  )
}

/** The first visit: who do you want to play? */
export function Create({ professions, race, onRace, onProfession }: {
  professions: ProfessionSummary[]
  race: string | null
  onRace: (id: string | null) => void
  onProfession: (id: string) => void
}) {
  return (
    <main className="create">
      <h1>Crea tu build</h1>
      <section>
        <h2>Raza</h2>
        <p>Opcional</p>
        <div className="segments" role="group" aria-label="Raza">
          {races.map(({ value, name }) => (
            <button key={value} type="button" aria-pressed={race === value} onClick={() => onRace(race === value ? null : value)}>{name}</button>
          ))}
        </div>
      </section>
      <section>
        <h2>Profesión</h2>
        <div className="professions">
          {byWeight(professions).map(({ id, name, icon_big, art }) => (
            <button key={id} type="button" data-profession={id} style={{ '--art': `url(${art})` } as CSSProperties} onClick={() => onProfession(id)}>
              <img src={icon_big} alt="" />{name}
            </button>
          ))}
        </div>
      </section>
    </main>
  )
}
