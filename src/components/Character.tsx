import type { CSSProperties, ReactNode } from 'react'
import type { BuildCode } from '../build-code.ts'
import { saysNeeds, type Needs as BuildNeeds } from '../expansions.ts'
import type { Build, Profession, ProfessionSummary } from '../game.ts'
import { byWeight } from '../gear.ts'
import { t } from '../i18n.ts'
import type { Mode } from '../modes.ts'
import { race as raceName, RACE_IDS } from '../words.ts'
import { Needs, NeedsList } from './Needs.tsx'
import { Down, Options } from './Options.tsx'
import { Popover, useClose, usePhone } from './Popover.tsx'
import { Paste } from './Share.tsx'

/** The game's Spanish says these in English too. */
export const MODES: Record<Mode, string> = { pve: 'PvE', pvp: 'PvP', wvw: 'WvW' }
export const MODE_IDS = Object.keys(MODES) as Mode[]

/** Drawn by Aspectacle for the English wiki, under the GFDL: ArenaNet's data has no pictures of the races. */
const RACE_ICONS: Record<string, string> = {
  Asura: '8/83/Asura', Charr: '3/39/Charr', Human: '9/95/Human', Norn: '7/70/Norn', Sylvari: 'b/b8/Sylvari',
}
const raceIcon = (id: string) => `https://wiki.guildwars2.com/images/${RACE_ICONS[id]}_tango_icon_200px.png`

const races = () => RACE_IDS.map((value) => ({ value, name: raceName(value), icon: raceIcon(value) }))

interface CharacterProps {
  professions: ProfessionSummary[]
  profession: Profession
  build: Build
  needs: BuildNeeds
  onProfession: (id: string) => void
  onRace: (id: string | null) => void
  onMode: (mode: Mode) => void
}

const eliteOf = (profession: Profession, build: Build) =>
  build.specs.map((s) => profession.specializations.get(s?.id ?? 0)).find((s) => s?.elite)

/** The elite specialization names the character, and the line under it says the rest. */
export function whoIs(profession: Profession, build: Build) {
  const elite = eliteOf(profession, build)
  return {
    name: elite?.name ?? profession.name,
    rest: [MODES[build.mode], elite && profession.name, build.race && raceName(build.race)].filter(Boolean) as string[],
  }
}

const keepsText = () => t('Cada profesión guarda su build hasta que cierres o recargues la página.', 'Each profession keeps its build until you close or reload the page.')
const noRaceText = () => t('Los retornados no pueden usar habilidades de raza.', "Revenants can't use racial skills.")

/** Who you are playing: the elite specialization names you, and both choosers are always there. */
export function Character({ professions, profession, build, needs, onProfession, onRace, onMode }: CharacterProps) {
  return (
    <div className="who">
      <img src={profession.icon} alt="" />
      <div>
        <h2 data-title tabIndex={-1}>{whoIs(profession, build).name}</h2>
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
            <p className="hint">{keepsText()}</p>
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
            <p className="hint">{profession.races.length ? t('Opcional', 'Optional') : noRaceText()}</p>
          </Popover>
          <Popover
            label={t('Modo de juego', 'Game mode')}
            width={12}
            trigger={(props) => <button {...props} className="drop"><span className="sr-only">{t('Modo de juego: ', 'Game mode: ')}</span>{MODES[build.mode]}<Down /></button>}
          >
            <Options
              columns={1}
              groups={[{ options: MODE_IDS.map((value) => ({ value, name: MODES[value] })) }]}
              value={build.mode}
              onPick={(id) => onMode(id as Mode)}
            />
          </Popover>
          {saysNeeds(build, needs) && <Needs needs={needs} />}
        </div>
      </div>
    </div>
  )
}

/** On a phone the header only says who it is. What changes it is in the menu. */
export function CharacterName({ profession, build }: Pick<CharacterProps, 'profession' | 'build'>) {
  const { name, rest } = whoIs(profession, build)
  return (
    <div className="who">
      <img src={profession.icon} alt="" />
      <div>
        <h2 data-title tabIndex={-1}>{name}</h2>
        <p>{rest.join(', ')}</p>
      </div>
    </div>
  )
}

/** Everything else that a wide header has, in one sheet for phones. */
export function Menu({ professions, profession, build, needs, onProfession, onRace, onMode, onUndo, onRedo, onNew, onCode, children }: CharacterProps & {
  /** Nothing to undo without it. */
  onUndo?: () => void
  onRedo?: () => void
  onNew: () => void
  onCode: (code: BuildCode) => void
  /** The language switch. */
  children: ReactNode
}) {
  return (
    <Popover label={t('Menú', 'Menu')} trigger={(props) => <button {...props} className="button">{t('Menú', 'Menu')}</button>}>
      <div className="menu">
        <MenuActions onUndo={onUndo} onRedo={onRedo} onNew={onNew} />
        <section>
          <h3>{t('Modo de juego', 'Game mode')}</h3>
          <ModeSwitch mode={build.mode} onMode={onMode} />
        </section>
        <section>
          <h3>{t('Raza', 'Race')}</h3>
          <RaceSwitch race={build.race} onRace={onRace} />
          {!profession.races.length && <p className="hint">{noRaceText()}</p>}
        </section>
        {saysNeeds(build, needs) && (
          <section>
            <h3>{t('Expansiones que necesita', 'Expansions it needs')}</h3>
            <NeedsList needs={needs} />
          </section>
        )}
        <section>
          <h3>{t('Profesión', 'Profession')}</h3>
          <Options
            groups={[{ options: byWeight(professions).map(({ id, name, icon_big }) => ({ value: id, name, icon: icon_big })) }]}
            value={profession.id}
            onPick={(id) => onProfession(id as string)}
          />
          <p className="hint">{keepsText()}</p>
        </section>
        <section>
          <h3>{t('Código del juego', 'Game build code')}</h3>
          <FromCode onCode={onCode} />
        </section>
        <section>
          <h3>{t('Idioma', 'Language')}</h3>
          {children}
        </section>
      </div>
    </Popover>
  )
}

/** They close the menu, which covers what they change. */
function MenuActions({ onUndo, onRedo, onNew }: { onUndo?: () => void; onRedo?: () => void; onNew: () => void }) {
  const close = useClose()
  return (
    <div className="menu-actions">
      <button type="button" className="button" disabled={!onUndo} onClick={() => { onUndo!(); close() }}>{t('Deshacer', 'Undo')}</button>
      <button type="button" className="button" disabled={!onRedo} onClick={() => { onRedo!(); close() }}>{t('Rehacer', 'Redo')}</button>
      <button type="button" className="button" onClick={onNew}>{t('Nueva build', 'New build')}</button>
    </div>
  )
}

/** A code of the game over the build on screen. */
const FromCode = ({ onCode }: { onCode: (code: BuildCode) => void }) => (
  <>
    <Paste onCode={onCode} />
    <p className="hint">{t(
      'Tu equipo se queda como está. Revisa las armas: el código no dice en qué set va cada una.',
      'Your gear stays as it is. Check the weapons: the code doesn’t say which set each one goes in.',
    )}</p>
  </>
)

/** The two ways to begin: with nothing, or with what the game copied. */
export function NewBuild({ onNew, onCode }: { onNew: () => void; onCode: (code: BuildCode) => void }) {
  return (
    <Popover
      label={t('Nueva build', 'New build')}
      width={26}
      trigger={(props) => <button {...props} className="button">{t('Nueva build', 'New build')}<Down /></button>}
    >
      <div className="share">
        <section>
          <h3>{t('Desde cero', 'From nothing')}</h3>
          <button type="button" className="button" onClick={onNew}>{t('Empezar otra build', 'Start another build')}</button>
          <p className="hint">{t('La de ahora se puede recuperar después.', 'You can bring this one back afterwards.')}</p>
        </section>
        <section>
          <h3>{t('Desde un código del juego', 'From a game build code')}</h3>
          <FromCode onCode={onCode} />
        </section>
      </div>
    </Popover>
  )
}

const ModeSwitch = ({ mode, onMode }: { mode: Mode; onMode: (mode: Mode) => void }) => (
  <div className="segments" role="group" aria-label={t('Modo de juego', 'Game mode')}>
    {MODE_IDS.map((id) => (
      <button key={id} type="button" aria-pressed={mode === id} onClick={() => onMode(id)}>{MODES[id]}</button>
    ))}
  </div>
)

/** Picking the chosen one again takes it out. */
const RaceSwitch = ({ race, onRace }: { race: string | null; onRace: (id: string | null) => void }) => (
  <div className="segments" role="group" aria-label={t('Raza', 'Race')}>
    {races().map(({ value, name, icon }) => (
      <button key={value} type="button" aria-pressed={race === value} onClick={() => onRace(race === value ? null : value)}><img src={icon} alt="" />{name}</button>
    ))}
  </div>
)

/** The first visit: who do you want to play? */
export function Create({ professions, saved, mode, race, onCode, onMode, onRace, onProfession }: {
  professions: ProfessionSummary[]
  /** The ones that already have a build, to go on with it. */
  saved: string[]
  mode: Mode
  race: string | null
  onCode: (code: BuildCode) => void
  onMode: (mode: Mode) => void
  onRace: (id: string | null) => void
  onProfession: (id: string) => void
}) {
  const phone = usePhone()
  const code = (
    <>
      <Paste onCode={onCode} />
      <p className="hint">{t('No lleva equipo, ni dice en qué set va cada arma.', 'It holds no gear, nor which set each weapon goes in.')}</p>
    </>
  )
  return (
    <main className="create">
      <div className="create-top">
        <h1 data-title tabIndex={-1}>{t('Crea tu build', 'Create your build')}</h1>
        {phone ? (
          <Popover
            label={t('Código del juego', 'Game build code')}
            trigger={(props) => <button {...props} className="button">{t('Usar un código', 'Use a code')}</button>}
          >
            <div className="create-code">{code}</div>
          </Popover>
        ) : (
          <section className="create-code">
            <h2>{t('¿Tienes un código del juego?', 'Do you have a build code from the game?')}</h2>
            {code}
          </section>
        )}
      </div>
      <div className="create-first">
        <section>
          <h2>{t('Modo de juego', 'Game mode')}</h2>
          <ModeSwitch mode={mode} onMode={onMode} />
        </section>
        <section>
          <h2>{t('Raza', 'Race')} <small>{t('Opcional', 'Optional')}</small></h2>
          <RaceSwitch race={race} onRace={onRace} />
        </section>
      </div>
      <section>
        <h2>{t('Profesión', 'Profession')}</h2>
        <div className="professions">
          {byWeight(professions).map(({ id, name, icon_big, art }) => (
            <button key={id} type="button" data-profession={id} style={{ '--art': `url(${art})` } as CSSProperties} onClick={() => onProfession(id)}>
              <img src={icon_big} alt="" /><span>{name}{saved.includes(id) && <small>{t('Seguir con tu build', 'Go on with your build')}</small>}</span>
            </button>
          ))}
        </div>
      </section>
    </main>
  )
}
