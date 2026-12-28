import type { CSSProperties } from 'react'
import type { BuildCode } from '../build-code.ts'
import type { Build, Profession, ProfessionSummary } from '../game.ts'
import { byWeight } from '../gear.ts'
import { say, t, type Pair } from '../i18n.ts'
import type { Mode } from '../modes.ts'
import { race as raceName, RACE_IDS } from '../words.ts'
import { Down, Options } from './Options.tsx'
import { Popover } from './Popover.tsx'
import { Paste } from './Share.tsx'

/** The game's Spanish says these in English too. */
export const MODES: Record<Mode, string> = { pve: 'PvE', pvp: 'PvP', wvw: 'WvW' }

const MODE_TEXTS: Record<Mode, Pair> = {
  pve: ['Mundo abierto, mazmorras, fractales y asaltos', 'Open world, dungeons, fractals and raids'],
  pvp: ['Sus propios números y su propio equipo', 'Its own numbers and its own gear'],
  wvw: ['Sus propios números, con tu equipo', 'Its own numbers, with your gear'],
}
const MODE_IDS = Object.keys(MODES) as Mode[]

/** Drawn by Aspectacle for the English wiki, under the GFDL: ArenaNet's data has no pictures of the races. */
const RACE_ICONS: Record<string, string> = {
  Asura: '8/83/Asura', Charr: '3/39/Charr', Human: '9/95/Human', Norn: '7/70/Norn', Sylvari: 'b/b8/Sylvari',
}
const raceIcon = (id: string) => `https://wiki.guildwars2.com/images/${RACE_ICONS[id]}_tango_icon_200px.png`

const races = () => RACE_IDS.map((value) => ({ value, name: raceName(value), icon: raceIcon(value) }))

/** Who you are playing: the elite specialization names you, and both choosers are always there. */
export function Character({ professions, profession, build, onProfession, onRace, onMode }: {
  professions: ProfessionSummary[]
  profession: Profession
  build: Build
  onProfession: (id: string) => void
  onRace: (id: string | null) => void
  onMode: (mode: Mode) => void
}) {
  const elite = build.specs.map((s) => profession.specializations.get(s?.id ?? 0)).find((s) => s?.elite)
  return (
    <div className="who">
      <img src={profession.icon} alt="" />
      <div>
        <h2>{elite?.name ?? profession.name}</h2>
        <div>
          <Popover
            label={t('Profesión', 'Profession')}
            width={36}
            trigger={(props) => <button {...props} className="drop"><span className="sr-only">{t('Profesión: ', 'Profession: ')}</span>{profession.name}<Down /></button>}
          >
            <Options
              groups={[{ options: byWeight(professions).map(({ id, name, icon_big }) => ({ value: id, name, icon: icon_big })) }]}
              value={profession.id}
              onPick={(id) => onProfession(id as string)}
            />
            <p className="hint">{t('Cada profesión guarda su propia build.', 'Each profession keeps its own build.')}</p>
          </Popover>
          <Popover
            label={t('Raza', 'Race')}
            width={22}
            trigger={(props) => (
              <button {...props} className="drop">
                {build.race ? <><span className="sr-only">{t('Raza: ', 'Race: ')}</span>{raceName(build.race)}</> : t('Elige raza', 'Choose race')}<Down />
              </button>
            )}
          >
            <Options columns={2} groups={[{ options: races() }]} value={build.race} onPick={(id) => onRace(id as string)} onClear={() => onRace(null)} />
            <p className="hint">{profession.races.length ? t('Opcional', 'Optional') : t('Los retornados no pueden usar habilidades de raza.', "Revenants can't use racial skills.")}</p>
          </Popover>
          <Popover
            label={t('Modo de juego', 'Game mode')}
            width={22}
            trigger={(props) => <button {...props} className="drop"><span className="sr-only">{t('Modo de juego: ', 'Game mode: ')}</span>{MODES[build.mode]}<Down /></button>}
          >
            <Options
              columns={1}
              groups={[{ options: MODE_IDS.map((value) => ({ value, name: MODES[value], sub: say(MODE_TEXTS[value]) })) }]}
              value={build.mode}
              onPick={(id) => onMode(id as Mode)}
            />
          </Popover>
        </div>
      </div>
    </div>
  )
}

/** The first visit: who do you want to play? */
export function Create({ professions, mode, race, onCode, onMode, onRace, onProfession }: {
  professions: ProfessionSummary[]
  mode: Mode
  race: string | null
  onCode: (code: BuildCode) => void
  onMode: (mode: Mode) => void
  onRace: (id: string | null) => void
  onProfession: (id: string) => void
}) {
  return (
    <main className="create">
      <h1>{t('Crea tu build', 'Create your build')}</h1>
      <div className="create-first">
        <section>
          <h2>{t('Modo de juego', 'Game mode')}</h2>
          <p>{say(MODE_TEXTS[mode])}</p>
          <div className="segments" role="group" aria-label={t('Modo de juego', 'Game mode')}>
            {MODE_IDS.map((id) => (
              <button key={id} type="button" aria-pressed={mode === id} onClick={() => onMode(id)}>{MODES[id]}</button>
            ))}
          </div>
        </section>
        <section>
          <h2>{t('Raza', 'Race')}</h2>
          <p>{t('Opcional', 'Optional')}</p>
          <div className="segments" role="group" aria-label={t('Raza', 'Race')}>
            {races().map(({ value, name, icon }) => (
              <button key={value} type="button" aria-pressed={race === value} onClick={() => onRace(race === value ? null : value)}><img src={icon} alt="" />{name}</button>
            ))}
          </div>
        </section>
      </div>
      <section>
        <h2>{t('Profesión', 'Profession')}</h2>
        <div className="professions">
          {byWeight(professions).map(({ id, name, icon_big, art }) => (
            <button key={id} type="button" data-profession={id} style={{ '--art': `url(${art})` } as CSSProperties} onClick={() => onProfession(id)}>
              <img src={icon_big} alt="" />{name}
            </button>
          ))}
        </div>
      </section>
      <section className="create-code">
        <h2>{t('¿Tienes un código del juego?', 'Do you have a build code from the game?')}</h2>
        <Paste onCode={onCode} />
      </section>
    </main>
  )
}
