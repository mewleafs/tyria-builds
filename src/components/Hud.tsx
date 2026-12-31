import type { MouseEvent, ReactNode } from 'react'
import {
  isTwoHanded, legendOptions, setLegend, setSkill, setVersion, setWeapon, skillOptions, weaponOptions, type Build, type Profession, type Skill, type WeaponSet,
} from '../game.ts'
import { DOWNED, downedName } from '../downed.ts'
import { findSlot } from '../gear.ts'
import { t } from '../i18n.ts'
import { choiceOptions, petOptions, petSkill, setChoice, setPet } from '../mechanics.ts'
import { attune, inForm, isDry, stepTo, swapTo, takeUnderwater, toggleForm, type Cell, type KeyCell, type Now } from '../now.ts'
import type { AllGear } from '../pvp.ts'
import type { Play } from '../state.ts'
import { byName, legendName, petName, points, race as raceName, weapon as nameOfWeapon } from '../words.ts'
import { Gains } from './Gains.tsx'
import { Down, Icon, Options, Plus, type Group } from './Options.tsx'
import { Popover, usePhone } from './Popover.tsx'
import { attuneName, isOnlyDoor, type Way } from '../ways.ts'
import { isTouch, useDetails, useDetailsSheet, useFollow, useMark, type Info } from './Tooltip.tsx'
import { Words } from './Words.tsx'

export interface HudProps {
  profession: Profession
  gear: AllGear
  build: Build
  now: Now
  play: Play
  onBuild: (build: Build) => void
  /** Changes the choices of land or water, whichever is showing. */
  onView: (view: Build) => void
  onPlay: (play: Play) => void
  /** What the last change took away, over the bar. */
  notice?: ReactNode
}

export function Hud(props: HudProps) {
  const { profession, now } = props
  return (
    <section className="hud" data-downed={now.form?.id === DOWNED || undefined} tabIndex={-1} aria-label={t('Barra de habilidades', 'Skill bar')}>
      {props.notice}
      <div className="hud-weapons">
        {[0, 1].map((set) => <WeaponPlate key={set} {...props} set={set} />)}
        <FormPlate {...props} />
      </div>
      <div className="hud-left">
        {/* A key that is a word, such as "Esquiva", needs its name below. */}
        <ul className="keys" data-change={now.keysChange || undefined} data-few={(now.keys.length < 4 && now.keys.every((k) => k.key.length < 3)) || undefined}>
          {now.keys.map((k, i) => (k.reserved ? <li key={i} aria-hidden="true" /> : <li key={i}><Key {...props} cell={k} /></li>))}
        </ul>
        <ul className="bar">{now.bar.map((cell) => <li key={cell.key}>{cell.versions ? <Version {...props} cell={cell} versions={cell.versions} /> : <Plain cell={cell} {...props} />}</li>)}</ul>
      </div>
      <div className="orb"><b>{points(now.totals.health)}</b><span>{t('Salud', 'Health')}</span></div>
      <div className="hud-right">
        <Gains {...props} />
        <ul className="bar">{now.slots.map((cell, i) => <li key={cell.key}><Slot {...props} cell={cell} slot={i} /></li>)}</ul>
      </div>
      <div className="hud-side">
        {profession.legends.length > 0 && [0, 1].map((slot) => <LegendPlate key={slot} {...props} slot={slot} />)}
        {profession.pets.size > 0 && [0, 1].map((slot) => <PetPlate key={slot} {...props} slot={slot} />)}
        <div className="where">
          <Environment {...props} />
          <Downed {...props} />
        </div>
      </div>
    </section>
  )
}

/**
 * Skills 1 to 0 in one row, always in sight on a phone while the rest of the build is open. A tap opens the whole bar, with
 * the details of that skill over it.
 */
export function SkillStrip({ now: { bar, slots }, onOpen }: { now: Now; onOpen: () => void }) {
  const showDetails = useDetailsSheet()
  /** This row goes away with the view, so the focus goes to the same skill in the bar, and comes back there from its details. */
  const open = (e: MouseEvent, at: number, info: Info | null) => {
    onOpen()
    const button = document.querySelectorAll<HTMLElement>('.hud .bar > li')[at]?.querySelector<HTMLElement>('button')
    ;(button ?? document.querySelector<HTMLElement>('.hud button'))?.focus({ preventScroll: true })
    if (button && info && isTouch(e)) showDetails(info, button)
  }
  return (
    <div className="skill-strip" role="group" aria-label={t('Habilidades', 'Skills')}>
      {[bar, slots].map((cells, half) => (
        <div key={half}>{cells.map(({ key, skill, chain, empty }, i) => (
          <button key={key} type="button" aria-label={skill?.name ?? empty ?? t(`Habilidad ${key}`, `Skill ${key}`)} onClick={(e) => open(e, half * 5 + i, skill && chain ? { ...skill, chain } : skill)}>
            {skill ? <img src={skill.icon as string} alt="" /> : <i className="hole" />}
          </button>
        ))}</div>
      ))}
    </div>
  )
}

/** Something that comes in twos, like weapon sets: one click uses it; another, or the arrow, changes what it is. */
function Plate({ active, way, gives, inForm, label, name, badge, icons, onUse, choose, children, width }: {
  active: boolean
  way: Way
  /** A name that can be what gives a boon by itself. */
  gives?: string
  /** The first click only leaves the form. */
  inForm?: boolean
  label: string
  /** Null while there is nothing chosen. */
  name: string | null
  badge: string
  icons: ReactNode
  onUse: () => void
  choose: string
  children: ReactNode
  width?: number
}) {
  const mark = useMark()
  return (
    <Popover
      label={label}
      width={width}
      trigger={(props, open) => (
        <div className="plate" data-active={active} {...mark({ names: gives ? [gives] : [], way })}>
          <button
            type="button"
            className="plate-use"
            aria-pressed={active}
            aria-label={name ? `${label}: ${name}` : `${label}: ${choose}`}
            onClick={() => { onUse(); if (!name || (active && !inForm)) open() }}
          >
            <em>{badge}</em>
            <span>{name ? <Words>{name}</Words> : choose}</span>
            {icons}
          </button>
          <button {...props} className="plate-change" aria-label={t(`Cambiar ${label.toLowerCase()}`, `Change ${label.toLowerCase()}`)}><Down /></button>
        </div>
      )}
    >
      {children}
    </Popover>
  )
}

export const weaponName = ({ main, off }: WeaponSet) =>
  [main, off].filter((w) => w !== null).map((w, i) => (i ? nameOfWeapon(w).toLowerCase() : nameOfWeapon(w))).join(t(' y ', ' and ')) || null

function WeaponPlate({ profession, gear, now: { view, form }, play, onView, onPlay, set }: HudProps & { set: number }) {
  const weapons = view.weapons[set]
  return (
    <Plate
      active={play.set === set}
      way={`set:${set}`}
      inForm={form !== null && !form.slots}
      label={t(`Set de armas ${set + 1}`, `Weapon set ${set + 1}`)}
      name={weaponName(weapons)}
      choose={t('Elige armas', 'Choose weapons')}
      badge={String(set + 1)}
      icons={<span className="plate-icons">{[weapons.main, weapons.off].map((w, i) => w && <img key={i} src={findSlot(gear, w).icon.any} alt="" />)}</span>}
      onUse={() => onPlay(swapTo(play, set, form))}
      width={view.underwater ? 24 : 40}
    >
      <WeaponOptions profession={profession} gear={gear} view={view} set={set} onView={onView} />
    </Plate>
  )
}

/** Both hands at once, because one limits the other. */
export function WeaponOptions({ profession, gear, view, set, onView }: {
  profession: Profession
  gear: AllGear
  view: Build
  set: number
  onView: (view: Build) => void
}) {
  const { main, off } = view.weapons[set]
  const pick = (hand: 'main' | 'off', id: string | null) => onView(setWeapon(profession, view, set, hand, id))
  const options = (hand: 'main' | 'off', two?: boolean) => weaponOptions(profession, hand, view.underwater)
    .filter((id) => two === undefined || isTwoHanded(profession, id) === two)
    .map((id) => ({ value: id, name: nameOfWeapon(id), icon: findSlot(gear, id).icon.any }))
    .sort(byName((o) => o.name))
  const hands: { hand: 'main' | 'off'; value: string | null; group: Group }[] = view.underwater
    ? [{ hand: 'main', value: main, group: { title: t('Arma acuática', 'Aquatic weapon'), options: options('main') } }]
    : [
      { hand: 'main', value: main, group: { title: t('Mano principal', 'Main hand'), options: options('main', false) } },
      { hand: 'off', value: off, group: { title: t('Mano secundaria', 'Off hand'), options: options('off') } },
      { hand: 'main', value: main, group: { title: t('A dos manos', 'Two-handed'), options: options('main', true) } },
    ]
  return (
    <div className="weapon-options">
      {hands.filter(({ group }) => group.options.length).map(({ hand, value, group }) => (
        <Options
          key={group.title} stay columns={1} groups={[group]} value={value}
          onPick={(id) => pick(hand, id as string)} onClear={() => pick(hand, null)}
        />
      ))}
      {/* Always there, so that the first pick doesn't move the rest under the pointer. */}
      <button
        type="button"
        className="button"
        disabled={!main && !off}
        onClick={() => onView(setWeapon(profession, setWeapon(profession, view, set, 'main', null), set, 'off', null))}
      >
        {t('Quitar armas', 'Remove weapons')}
      </button>
    </div>
  )
}

/**
 * What has taken the place of some skills, with the way back. A switch needs none: its own key is lit and goes back.
 * Its room stays empty until then, so that a click doesn't move the bar.
 */
function FormPlate({ now: { form, forms }, play, onPlay }: HudProps) {
  const mark = useMark()
  // Its own button is the way out of being downed.
  if (!form || form.slots || (form.id === DOWNED && form.bars === 1)) return forms ? <div className="plate form" role="status" /> : null
  return (
    <div className="plate form" data-active="true" role="status">
      <span><Words>{form.name}</Words></span>
      {form.bars > 1 && (
        <button type="button" className="button" {...mark({ way: 'bar' })} onClick={() => onPlay(inForm(play, `${form.id}/${(form.bar + 1) % form.bars}`))}>
          {t(`Barra ${form.bar + 1} de ${form.bars}`, `Bar ${form.bar + 1} of ${form.bars}`)}
        </button>
      )}
      <button type="button" className="button" onClick={() => onPlay(inForm(play, null))}>{t('Salir', 'Exit')}</button>
    </div>
  )
}

/** The build without what the other places have, so that a chooser also offers it. */
const alone = <T,>(list: readonly T[], slot: number) => list.map((value, i) => (i === slot ? value : null))
const movesFrom = (place: string) => t(`Pasa aquí desde ${place}`, `Moves here from ${place}`)

function LegendPlate({ profession, now: { view, form }, play, onView, onPlay, slot }: HudProps & { slot: number }) {
  const swap = (id: string) => profession.skills.get(profession.legends.find((l) => l.id === id)!.swap)!
  const id = view.legends[slot]
  const other = view.legends[1 - slot]
  const options = legendOptions(profession, { ...view, legends: alone(view.legends, slot) as Build['legends'] }, slot).map((l) => {
    const skills = [l.heal, ...l.utilities, l.elite].flatMap((s) => profession.skills.get(s)?.name ?? []).join(', ')
    const taken = l.id === other
    return {
      value: l.id, name: legendName(swap(l.id).name), icon: swap(l.id).icon as string, info: swap(l.id), dim: taken,
      sub: taken ? `${movesFrom(t(`la leyenda ${2 - slot}`, `legend ${2 - slot}`))}. ${skills}` : skills,
    }
  })
  return (
    <Plate
      active={play.legend === slot}
      way={`legend:${slot}`}
      gives={id ? swap(id).name : undefined}
      inForm={Boolean(form)}
      label={t(`Leyenda ${slot + 1}`, `Legend ${slot + 1}`)}
      name={id && legendName(swap(id).name)}
      choose={t('Elige leyenda', 'Choose legend')}
      badge={String(slot + 1)}
      icons={id && <span className="plate-icons"><img src={swap(id).icon as string} alt="" /></span>}
      onUse={() => onPlay({ ...inForm(play, null), legend: slot })}
      width={44}
    >
      <Options
        columns={2}
        groups={[{ options }]}
        value={id}
        onPick={(next) => onView(setLegend(view, slot, next as string))}
        onClear={() => onView(setLegend(view, slot, null))}
      />
    </Plate>
  )
}

function PetPlate({ profession, now: { view }, play, onView, onPlay, slot }: HudProps & { slot: number }) {
  const id = view.pets[slot]
  const pet = id === null ? undefined : profession.pets.get(id)
  return (
    <Plate
      active={play.pet === slot}
      way={`pet:${slot}`}
      label={t(`Mascota ${slot + 1}`, `Pet ${slot + 1}`)}
      name={pet ? petName(pet.name) : null}
      choose={t('Elige mascota', 'Choose pet')}
      badge={String(slot + 1)}
      icons={pet && <span className="plate-icons"><Icon src={pet.icon} zoom /></span>}
      onUse={() => onPlay({ ...play, pet: slot })}
      width={48}
    >
      <Options
        search={t('Buscar mascota o habilidad', 'Search pets or skills')}
        groups={[{
          options: petOptions(profession, { ...view, pets: alone(view.pets, slot) as Build['pets'] }, slot).map((p) => {
            const taken = p.id === view.pets[1 - slot]
            return {
              value: p.id, name: petName(p.name), icon: p.icon, zoom: true, info: p, dim: taken,
              sub: taken ? movesFrom(t(`la mascota ${2 - slot}`, `pet ${2 - slot}`)) : petSkill(profession, p, view.underwater).name,
            }
          }),
        }]}
        value={id}
        onPick={(next) => onView(setPet(view, slot, next as number))}
        onClear={() => onView(setPet(view, slot, null))}
      />
    </Plate>
  )
}

/** Shows what a downed character has, and goes back. */
function Downed({ now: { form }, play, onPlay }: HudProps) {
  return (
    <button type="button" className="button downed" aria-pressed={form?.id === DOWNED} onClick={() => onPlay(toggleForm(play, DOWNED))}>{downedName()}</button>
  )
}

export function Environment({ profession, build, play, onBuild, onPlay }: Pick<HudProps, 'profession' | 'build' | 'play' | 'onBuild' | 'onPlay'>) {
  const go = (underwater: boolean) => onPlay({ ...inForm(play, play.form?.startsWith(DOWNED) ? DOWNED : null), underwater })
  if (build.mode === 'pvp') return null // Its maps have no underwater combat.
  const canCopy = play.underwater && isDry(build) && !isDry(takeUnderwater(profession, build))
  return (
    <>
      <div className="segments" role="group" aria-label={t('Entorno', 'Environment')}>
        <button type="button" aria-pressed={!play.underwater} onClick={() => go(false)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 19 9 8l4 6 3-4 5 9z" /></svg>{t('Tierra', 'Land')}
        </button>
        <button type="button" aria-pressed={play.underwater} onClick={() => go(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9c3-3 6 3 9 0s6 3 9 0M3 16c3-3 6 3 9 0s6 3 9 0" /></svg>{t('Agua', 'Water')}
        </button>
      </div>
      {canCopy && (
        <button
          type="button" className="button"
          onClick={(e) => {
            // It goes away once used.
            e.currentTarget.parentElement!.querySelector<HTMLElement>('.segments [aria-pressed=true]')?.focus({ preventScroll: true })
            onBuild(takeUnderwater(profession, build))
          }}
        >
          {t('Copiar habilidades de tierra', 'Copy skills from land')}
        </button>
      )}
    </>
  )
}

// Skills

/** `change` for what opens a chooser: a plus while it's empty, then an arrow. */
function Face({ cell: { key, skill, empty, name, zoom, chain }, change }: { cell: KeyCell; change?: boolean }) {
  return (
    <>
      {skill ? zoom ? <i className="icon zoomed"><img src={skill.icon as string} alt="" /></i> : <img src={skill.icon as string} alt="" /> : <span className="hole">{change && <Plus />}</span>}
      {skill && change && <i className="mark"><Down /></i>}
      {chain && (
        <i className="steps" aria-hidden="true">{chain.steps.map((s, i) => <b key={s.id} data-on={i === chain.at || undefined} />)}</i>
      )}
      {key && <kbd>{key}</kbd>}
      <span><Words>{name ?? skill?.name ?? empty ?? ''}</Words></span>
    </>
  )
}

type Playing = Partial<Pick<HudProps, 'play' | 'onPlay'>>

/**
 * For the button that uses a skill: its details, and the next step of its chain on each click. A tap on a touch screen
 * opens the details instead, and the steps are there.
 */
function useSteps({ skill, chain }: Cell, { play, onPlay }: Playing) {
  const details = useDetails()
  const go = chain && play && onPlay ? (to?: number) => onPlay(stepTo(play, chain, to)) : undefined
  const info: Info | null = skill && chain ? { ...skill, chain: { ...chain, go } } : skill
  const ref = useFollow<HTMLButtonElement>(info)
  const onClick = go && ((e: MouseEvent) => { if (!isTouch(e)) go() })
  return { ref, onClick, ...details(info) }
}

const stepText = (chain: Cell['chain']) => chain && t(`Paso ${chain.at + 1} de ${chain.steps.length}`, `Step ${chain.at + 1} of ${chain.steps.length}`)

/** A skill that comes with something else, such as a weapon: to read about it and go through its chain. */
export function Plain({ cell, play, onPlay }: { cell: KeyCell } & Playing) {
  const steps = useSteps(cell, { play, onPlay })
  if (!cell.skill) return <span className="skill empty"><Face cell={cell} /></span>
  return (
    <button type="button" className={steps.onClick ? 'skill does' : 'skill'} {...steps}>
      <Face cell={cell} />
      {cell.chain && <span className="sr-only">{stepText(cell.chain)}</span>}
    </button>
  )
}

/** A weapon skill with another version to pick. */
function Version({ build, onBuild, cell, versions }: HudProps & { cell: Cell; versions: Skill[] }) {
  const details = useDetails(false)
  const label = t(`Habilidad ${cell.key}`, `Skill ${cell.key}`)
  return (
    <Popover
      label={label}
      width={34}
      trigger={(p) => (
        <button {...p} className="skill can-change" aria-label={`${label}: ${cell.skill!.name}. ${t('Cambiar', 'Change')}`} {...details(cell.skill)}>
          <Face cell={cell} change />
        </button>
      )}
    >
      <Options
        groups={[{ options: versions.map((s) => ({ value: s.id, name: s.name, icon: s.icon as string, info: s })) }]}
        value={cell.skill!.id}
        onPick={(id) => onBuild(setVersion(build, versions, id as number))}
      />
    </Popover>
  )
}

/** The small button over a chosen skill, whose own click changes it for another. */
function Use({ cell, play, onPlay }: { cell: Cell } & Pick<HudProps, 'play' | 'onPlay'>) {
  return (
    <button type="button" className="use" {...useSteps(cell, { play, onPlay })}>
      {t('Usar', 'Use')}<span className="sr-only"> {cell.skill!.name}. {stepText(cell.chain)}</span>
    </button>
  )
}

function Key(props: HudProps & { cell: KeyCell }) {
  const { profession, build, now, play, onBuild, onPlay, cell } = props
  // A tap on a choice opens its chooser, which already has the details.
  const details = useDetails(!cell.choice)
  const mark = useMark()
  const { choice, opens, attunes, list, skill } = cell
  if (list) {
    return (
      <Popover label={cell.name!} width={34} trigger={(p) => <button {...p} className="skill" {...mark({ way: `list:${cell.name!}` })}><Face cell={cell} /></button>}>
        {list.map(({ label, skills }, i) => (
          <div key={i} className="read-only">
            {label && <h3>{label}</h3>}
            <ul className="bar">{skills.map((s) => <li key={s!.id}><Plain cell={{ key: '', skill: s }} /></li>)}</ul>
          </div>
        ))}
      </Popover>
    )
  }
  if (choice) {
    const options = choiceOptions(profession, build, choice)
    return (
      <Popover
        label={choice.kind === 'morph' ? t(`Protocolo de ${cell.key}`, `${cell.key} protocol`) : t('Familiar', 'Familiar')}
        width={34}
        trigger={(p) => <button {...p} className={skill ? 'skill can-change' : 'skill empty'} {...details(skill)}><Face cell={cell} change /></button>}
      >
        <Options
          groups={[{ options: options.map((o) => ({ value: o.value, name: o.skill.name, icon: o.skill.icon as string, sub: o.from, info: o.skill })) }]}
          value={options.find((o) => o.chosen)?.value ?? null}
          onPick={(value) => onBuild(setChoice(build, choice, value))}
          onClear={() => onBuild(setChoice(build, choice, null))}
        />
      </Popover>
    )
  }
  const act = attunes ? () => onPlay(attune(play, attunes)) : opens ? () => onPlay(toggleForm(play, opens)) : undefined
  if (!act) return <Plain cell={cell} play={play} onPlay={onPlay} />
  const on = attunes ? now.attunements.includes(attunes) : now.form?.id === opens
  const info: Info | null = skill && { ...skill, action: { label: opens && on ? t('Salir', 'Exit') : t('Usar', 'Use'), run: act } }
  const hand = attunes && now.attunements[0] !== now.attunements[1] && on
    ? attunes === now.attunements[0] ? t('principal', 'main') : t('secundaria', 'off') : undefined
  return (
    <button type="button" className="skill does" aria-pressed={on} data-hand={hand} onClick={act} {...details(info, {
      names: isOnlyDoor(cell) || !skill ? [] : [skill.name, ...(attunes ? [attuneName(profession, attunes)] : [])],
      way: attunes ? `attune:${attunes}` : `form:${opens!}`,
    })}>
      <Face cell={cell} />
      {hand && <small>{hand}</small>}
    </button>
  )
}

const slotName = (slot: number) =>
  (slot === 0 ? t('Curación', 'Healing') : slot === 4 ? t('Élite', 'Elite') : t(`Utilidad ${slot}`, `Utility ${slot}`))

function Slot({ profession, build, now, play, onView, onPlay, cell, slot }: HudProps & { cell: Cell; slot: number }) {
  const details = useDetails(false)
  const phone = usePhone()
  const { view, form } = now
  if (profession.legends.length) return <Plain cell={cell} play={play} onPlay={onPlay} />
  const race = profession.races.find((r) => r.id === build.race)
  const all = skillOptions(profession, { ...view, skills: alone(view.skills, slot) }, slot)
  const isRace = (id: number) => race?.skills.includes(id)
  const elites = build.specs.flatMap((s) => profession.specializations.get(s?.id ?? 0) ?? []).filter((s) => s.elite)
  const option = (skill: (typeof all)[number]) => {
    const from = view.skills.indexOf(skill.id)
    const taken = from >= 0 && from !== slot
    const key = (from + 6) % 10
    return {
      value: skill.id, name: skill.name, icon: skill.icon as string, info: skill, dim: taken,
      sub: taken ? movesFrom(t(`la tecla ${key}`, `key ${key}`)) : undefined,
    }
  }
  const everyGroup: Group[] = [
    ...elites.map((s) => ({ title: s.name, options: all.filter((k) => k.specialization === s.id).map(option) })),
    { title: profession.name, options: all.filter((s) => !s.specialization && !isRace(s.id)).map(option) },
    {
      title: race ? t(`Raza: ${raceName(race.id).toLowerCase()}`, `Race: ${raceName(race.id)}`) : t('Raza', 'Race'),
      options: all.filter((s) => isRace(s.id)).map(option),
      hint: race
        ? t('Tu raza no tiene ninguna para este hueco.', 'Your race has none for this slot.')
        : phone
          ? t('Elige tu raza en el menú para ver aquí sus habilidades.', 'Choose your race in the menu to see its skills here.')
          : t('Elige tu raza arriba, junto a la profesión, para ver aquí sus habilidades.', 'Choose your race at the top, next to the profession, to see its skills here.'),
    },
  ]
  const groups = everyGroup.filter((g) => g.options.length || g.hint)
  const { opens, skill, chain } = cell
  const open = opens !== undefined && form?.id === opens
  return (
    <div className="slot">
      <Popover
        label={slotName(slot)}
        trigger={(p) => (
          <button {...p} className={skill ? 'skill can-change' : 'skill empty'} aria-label={skill
              ? `${slotName(slot)}: ${skill.name}. ${t('Cambiar', 'Change')}`
              : t(`Elegir ${slotName(slot).toLowerCase()}`, `Choose ${slotName(slot).toLowerCase()}`)} {...details(skill && chain ? { ...skill, chain } : skill, opens ? { way: `form:${opens}` } : undefined)}>
            <Face cell={cell} change />
          </button>
        )}
      >
        <Options
          search={slot > 0 && slot < 4 ? t('Buscar por nombre o efecto', 'Search by name or effect') : undefined}
          groups={groups}
          value={view.skills[slot]}
          onPick={(id) => onView(setSkill(view, slot, id as number))}
          onClear={() => onView(setSkill(view, slot, null))}
        />
      </Popover>
      {chain && <Use cell={cell} play={play} onPlay={onPlay} />}
      {opens && (
        <button type="button" className="use" aria-pressed={open} onClick={() => onPlay(toggleForm(play, opens))}>
          {open ? t('Salir', 'Exit') : t('Usar', 'Use')}<span className="sr-only"> {skill!.name}</span>
        </button>
      )}
    </div>
  )
}
