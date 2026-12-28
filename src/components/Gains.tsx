import { useMemo } from 'react'
import type { Amount, Source } from '../boons.ts'
import type { Profession } from '../game.ts'
import { amountText, boonText, reasonText, restText, strengthOf, whyText } from '../gain-text.ts'
import { t } from '../i18n.ts'
import { BOON_ICONS } from '../icons.ts'
import type { Now } from '../now.ts'
import { boon as boonName, byName, capital, percent } from '../words.ts'
import { Popover } from './Popover.tsx'
import { boonInfo, GameText, useDetails, useLight, type Info } from './Tooltip.tsx'

/** The boons and special effects that the build gives: a summary on hover, and everything about each one on click. */
export function Gains({ profession, now }: { profession: Profession; now: Now }) {
  const { gives, effects } = now
  const boons = [...gives].sort(byName(([id]) => boonName(id)))
  const special = [...effects].sort(byName((e) => e.name))
  return (
    <>
      {boons.length > 0 && (
        <section>
          <h3>{t('Bendiciones que da la build', 'Boons that the build gives')}</h3>
          <ul className="gives">
            {boons.map(([id, sources]) => (
              <li key={id}>
                <Gain info={boonInfo(id, sources)} icon={BOON_ICONS[id]}><BoonPanel profession={profession} now={now} boon={id} sources={sources} /></Gain>
              </li>
            ))}
          </ul>
        </section>
      )}
      {special.length > 0 && (
        <section>
          <h3>{t('Efectos especiales', 'Special effects')}</h3>
          <ul className="gives">
            {special.map(({ id, name, icon, description, sources }, i) => (
              <li key={id}>
                <Gain info={{ id: -100 - i, name, sources }} icon={icon}>
                  {description && <p><GameText source={description} /></p>}
                  <Sources sources={sources} />
                </Gain>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function Gain({ info, icon, children }: { info: Info; icon?: string; children: React.ReactNode }) {
  const details = useDetails(false)
  return (
    <Popover label={info.name} width={32} trigger={(p) => <button {...p} {...details(info)}><img src={icon} alt="" />{info.name}</button>}>
      <div className="gain">
        <h2><img src={icon} alt="" />{info.name}</h2>
        {children}
      </div>
    </Popover>
  )
}

function BoonPanel({ profession, now, boon, sources }: { profession: Profession; now: Now; boon: string; sources: Source[] }) {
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
      {longer > 0 && <p className="hint">{t(`Tus atributos y equipo hacen que dure un ${percent(longer)} más.`, `Your attributes and gear make it last ${percent(longer)} longer.`)}</p>}
      <Sources sources={sources} />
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
              <b>{source.name}</b>{source.place && <span className="place"> · {source.place}</span>}
              {why && <p>{capital(why)}</p>}
              {rest && <p className="place">{rest}</p>}
            </div>
            <div className="amounts">{source.amounts.map((amount, i) => <Given key={i} amount={amount} />)}</div>
          </li>
        )
      })}
    </ul>
  )
}

/** "8 s → 12 s", with what made it better. */
function Given({ amount }: { amount: Amount }) {
  const reason = reasonText(amount)
  return (
    <p>
      {amount.was && <>{amountText(amount.was)} → </>}<b className={amount.was || reason ? 'up' : undefined}>{amountText(amount)}</b>
      {reason && <small className="up">{reason}</small>}
    </p>
  )
}
