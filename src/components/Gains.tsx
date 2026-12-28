import { useMemo } from 'react'
import type { Amount, Source } from '../boons.ts'
import type { Profession } from '../game.ts'
import { amountText, boonText, reasonText, restText, strengthOf, whyText } from '../gain-text.ts'
import { MAX_STACKS, MIGHT } from '../gear.ts'
import { t } from '../i18n.ts'
import { BOON_ICONS } from '../icons.ts'
import type { Now } from '../now.ts'
import type { Play } from '../state.ts'
import { boon as boonName, byName, capital, percent } from '../words.ts'
import { Popover } from './Popover.tsx'
import { boonInfo, GameText, useDetails, useLight, type Info } from './Tooltip.tsx'

/**
 * Everything the build gives, as icons over the skills: special effects, then boons, with the ones that only your
 * group could give dimmed if they change the attributes, once there is a weapon or a skill to compare them with. A hover sums each one up; a click opens everything about it.
 */
export function Gains({ profession, now, play, onPlay }: {
  profession: Profession
  now: Now
  play: Play
  onPlay: (play: Play) => void
}) {
  const { gives, effects, counting, view } = now
  const started = view.weapons.some(({ main, off }) => main || off) || [...view.skills, ...view.legends].some((id) => id !== null)
  const shown = started ? counting : counting.filter((id) => play.boons[id])
  const boons = [...new Set([...gives.keys(), ...shown])].sort(byName(boonName))
  const special = [...effects].sort(byName((e) => e.name))
  return (
    <div className="gains">
      {special.length > 0 && (
        <ul aria-label={t('Efectos especiales', 'Special effects')}>
          {special.map(({ id, name, icon, description, sources }, i) => (
            <li key={id}>
              <Gain info={{ id: -100 - i, name, sources }} icon={icon}>
                {description && <p><GameText source={description} /></p>}
                <Sources sources={sources} />
              </Gain>
            </li>
          ))}
        </ul>
      )}
      <ul aria-label={t('Bendiciones', 'Boons')}>
        {boons.map((id) => {
          const sources = gives.get(id)
          const counts = counting.includes(id)
          const stacks = counts ? play.boons[id] ?? 0 : 0
          return (
            <li key={id}>
              <Gain info={boonInfo(id, sources)} icon={BOON_ICONS[id]} stacks={stacks} most={id === MIGHT ? MAX_STACKS : 1}>
                {counts && <Switch boon={id} stacks={stacks} onChange={(n) => onPlay({ ...play, boons: { ...play.boons, [id]: n } })} />}
                <BoonPanel profession={profession} now={now} boon={id} sources={sources} />
              </Gain>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Gain({ info, icon, stacks = 0, most = 1, children }: {
  info: Info
  icon?: string
  /** How many are active right now. */
  stacks?: number
  most?: number
  children: React.ReactNode
}) {
  const details = useDetails(false)
  const count = most > 1 && stacks > 0 && stacks
  const label = [info.name, count && `×${count}`, stacks > 0 && t('activa', 'active'), !info.sources && t('solo de tu grupo', 'only from your group')].filter(Boolean).join(', ')
  return (
    <Popover
      label={info.name}
      width={32}
      trigger={(p) => (
        <button {...p} aria-label={label} data-given={Boolean(info.sources)} data-active={stacks > 0} {...details(info)}>
          <img src={icon} alt="" />{count && <b>{count}</b>}
        </button>
      )}
    >
      <div className="gain">
        <h2><img src={icon} alt="" />{info.name}</h2>
        {children}
      </div>
    </Popover>
  )
}

/** Puts a boon on you, to see what it does to the attributes. */
function Switch({ boon, stacks, onChange }: { boon: string; stacks: number; onChange: (stacks: number) => void }) {
  const many = boon === MIGHT
  return (
    <div className="switch">
      <button type="button" className="button" onClick={() => onChange(stacks ? 0 : many ? MAX_STACKS : 1)}>
        {stacks ? t('Quitar', 'Remove') : t('Activar', 'Activate')}
      </button>
      {many && (
        <>
          <input
            type="range" min="0" max={MAX_STACKS} value={stacks} aria-label={t('Acumulaciones de Poder', 'Might stacks')}
            style={{ '--fill': `${(stacks / MAX_STACKS) * 100}%` } as React.CSSProperties}
            onChange={(e) => onChange(Number(e.target.value))}
          />
          <output>×{stacks}</output>
        </>
      )}
    </div>
  )
}

function BoonPanel({ profession, now, boon, sources }: { profession: Profession; now: Now; boon: string; sources?: Source[] }) {
  const text = useMemo(() => boonText(profession, boon), [profession, boon])
  const { total, by } = strengthOf(profession, now.view, boon, now.relic)
  const longer = now.totals.durations.find((d) => d.id === boon)?.value ?? now.totals.boonDuration
  return (
    <>
      {text && <p><GameText source={text} /></p>}
      {(total || by.length > 0) && (
        <ul className="stronger">
          {total && <li>{total.was && <>{total.was} → </>}<b className={total.was ? 'up' : undefined}>{total.now}</b></li>}
          {by.map(({ id, name, icon, text }) => (
            <li key={id}><img src={icon} alt="" /><span>{name}<small className="up">{text}</small></span></li>
          ))}
        </ul>
      )}
      {sources && longer > 0 && <p className="hint">{t(`Tus atributos y equipo hacen que dure un ${percent(longer)} más.`, `Your attributes and gear make it last ${percent(longer)} longer.`)}</p>}
      {sources ? <Sources sources={sources} /> : <p className="hint">{boonInfo(boon).description}</p>}
    </>
  )
}

function Sources({ sources }: { sources: Source[] }) {
  useLight(sources)
  return (
    <ul className="sources">
      {sources.map((source) => {
        const why = whyText(source)
        const rest = restText(source)
        return (
          <li key={source.id}>
            {source.icon && <img src={source.icon} alt="" />}
            <div>
              <b>{source.name}</b>{source.place && <span className="place"> ({source.place})</span>}
              {why && <p>{capital(why)}</p>}
              {rest && <p className="place">{rest}</p>}
            </div>
            <div className="amounts">{source.amounts.map((amount, i, all) => (
              // The same reason in a row is said once, after the last one.
              <Given key={i} amount={amount} reason={reasonText(amount) === (all[i + 1] && reasonText(all[i + 1])) ? undefined : reasonText(amount)} better={Boolean(reasonText(amount))} />
            ))}</div>
          </li>
        )
      })}
    </ul>
  )
}

/** "8 s → 12 s", with what made it better. */
function Given({ amount, reason, better }: { amount: Amount; reason?: string; better: boolean }) {
  return (
    <p>
      {amount.was && <>{amountText(amount.was)} → </>}<b className={amount.was || better ? 'up' : undefined}>{amountText(amount)}</b>
      {reason && <small className="up">{reason}</small>}
    </p>
  )
}
