import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Profession } from '../game.ts'
import type { Attribute, Effect } from '../gear.ts'
import { situationText } from '../gain-text.ts'
import { say, t } from '../i18n.ts'
import { ATTRIBUTE_ICONS, BOON_ICONS } from '../icons.ts'
import type { Now } from '../now.ts'
import { useDetails, type Info } from './Tooltip.tsx'
import { attribute, boon as boonName, durationOf, gainText, percent, points as number } from '../words.ts'

const ORDER: Attribute[] = [
  'Power', 'Precision', 'Toughness', 'Vitality', 'CritDamage', 'ConditionDamage', 'ConditionDuration', 'BoonDuration', 'Healing',
]

/** The attributes with what is active right now. `children` go before them. */
export function Attributes({ profession, now, stacks, brief, tab, onSituation, children }: {
  profession: Profession
  now: Now
  stacks: Record<string, number>
  /** Without what only helps while choosing. */
  brief?: boolean
  /** On a phone it's one of the views. */
  tab?: boolean
  /** Turns a situation on or off. */
  onSituation?: (key: string) => void
  children?: ReactNode
}) {
  const { totals: sum } = now
  const sourceOf = ({ kind, id }: Effect) => (kind === 'boon' ? undefined
    : kind === 'signet' ? profession.skills.get(id as number) : profession.traits.get(id as number))
  const traitOf = (id: number) => profession.traits.get(id)!
  const iconOf = (effect: Effect) => sourceOf(effect)?.icon as string ?? BOON_ICONS[effect.id]
  const nameOf = (effect: Effect) =>
    `${sourceOf(effect)?.name ?? boonName(effect.id as string)}${stacks[effect.id] > 1 ? ` ×${stacks[effect.id]}` : ''}`
  const { situations } = sum
  const gainOf = ({ kind, id, points, critChance }: Effect) => (kind === 'situation'
    ? situationText(situations.find((s) => s.on && s.traits.includes(id as number))!) : gainText(points, critChance))
  /** What is raising a number, next to it, with how much it gives. */
  const by = (...from: string[]): Raiser[] => sum.effects.flatMap((effect, i) => {
    const { points, critChance } = effect
    if (!from.some((a) => (a === 'crit' ? critChance : a in points))) return []
    return [{ icon: iconOf(effect), info: { id: -300 - i, name: nameOf(effect), gain: gainOf(effect) } }]
  })
  const raised = new Set(sum.effects.flatMap(({ points, critChance }) =>
    [...Object.keys(points), ...(critChance ? ['crit'] : [])]))
  const up = (...from: string[]) => from.some((a) => raised.has(a))
  // The ones to turn on have their own list, which already says what is on.
  const lasting = sum.effects.filter(({ kind }) => kind !== 'situation')
  const shown = onSituation ? [] : situations.filter((s) => s.on)
  const details = useDetails()
  const title = t('Atributos', 'Attributes')
  const left = sum.uncounted.map((id) => profession.traits.get(id)!.name)
  const missing = `${t('Sin contar lo que dan estos rasgos: ', 'Not counting what these traits give: ')}${left.join(', ')}.`
  return (
    <aside className="sheet stats" aria-labelledby="stats-title" {...(tab && { role: 'tabpanel', id: 'panel' })}>
      <div className="stats-body">
        <div className="stats-table">
          <h2 id="stats-title">
            {!brief && left.length ? <button type="button" className="explains" {...details({ id: -200, name: title, description: missing })}>{title}</button> : title}
          </h2>
          {children}
          <dl>
            {ORDER.map((a) => (
              <Row key={a} icon={ATTRIBUTE_ICONS[a]} name={attribute(a)} value={sum.attributes[a]} format={number} up={up(a)} by={by(a)} />
            ))}
          </dl>
          <dl>
            <Row icon={ATTRIBUTE_ICONS.Vitality} name={t('Salud', 'Health')} value={sum.health} format={number} up={up('Vitality')} by={by('Vitality')} />
            <Row icon={ATTRIBUTE_ICONS.Toughness} name={t('Armadura', 'Armor')} value={sum.armor} format={number} up={up('Toughness')} by={by('Toughness')} />
            <Row icon={ATTRIBUTE_ICONS.Precision} name={t('Prob. de crítico', 'Critical Chance')} value={sum.critChance} format={percent} up={up('Precision', 'crit')} by={by('Precision', 'crit')} />
            <Row icon={ATTRIBUTE_ICONS.CritDamage} name={t('Daño crítico', 'Critical Damage')} value={sum.critDamage} format={percent} up={up('CritDamage')} by={by('CritDamage')} />
            <Row icon={ATTRIBUTE_ICONS.ConditionDuration} name={durationOf('Condition')} value={sum.conditionDuration} format={percent} up={up('ConditionDuration') || situations.some((s) => s.on && s.conditionDuration)} by={by('ConditionDuration')} />
            <Row icon={ATTRIBUTE_ICONS.BoonDuration} name={durationOf('Boon')} value={sum.boonDuration} format={percent} up={up('BoonDuration')} by={by('BoonDuration')} />
            {sum.durations.map(({ id, value }) => <Row key={id} name={durationOf(id)} value={value} format={percent} />)}
          </dl>
        </div>
        <div className="stats-notes">
          {lasting.length + shown.length > 0 && (
            <section>
              <h3>{t('Activo ahora', 'Active now')}</h3>
              <ul className="active">
                {lasting.map((effect) => (
                  <li key={`${effect.kind}-${effect.id}`}>
                    <img src={iconOf(effect)} alt="" />
                    <span>{nameOf(effect)}<small>{gainText(effect.points, effect.critChance)}</small></span>
                  </li>
                ))}
                {shown.map((s) => (
                  <li key={s.key}><img src={traitOf(s.traits[0]).icon as string} alt="" /><span>{say(s.when)}<small>{situationText(s)}</small></span></li>
                ))}
              </ul>
            </section>
          )}
          {onSituation && situations.length > 0 && (
            <section>
              <h3>{t('Según la situación', 'Depending on the situation')}</h3>
              <ul className="situations">
                {situations.map((s) => {
                  const { id, name, icon, description } = traitOf(s.traits[0])
                  return (
                    <li key={s.key}>
                      <button type="button" aria-pressed={s.on} onClick={() => onSituation(s.key)} {...details({ id, name, description })}>
                        <img src={icon as string} alt="" />
                        <span>{say(s.when)}<small>{situationText(s)}</small></span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </div>
      </div>
    </aside>
  )
}

interface Raiser {
  icon?: string
  info: Info
}

/** A value that says for a moment how much it just changed. */
function Row({ icon, name, value, format, up, by = [] }: {
  icon?: string
  name: string
  value: number
  format: (n: number) => string
  up?: boolean
  by?: Raiser[]
}) {
  const details = useDetails()
  const before = useRef(value)
  const [change, setChange] = useState<{ by: number; key: number }>()
  useEffect(() => {
    const more = value - before.current
    before.current = value
    if (Math.abs(more) < 0.005) return
    setChange((c) => ({ by: more, key: (c?.key ?? 0) + 1 }))
    const timer = setTimeout(() => setChange(undefined), 1800)
    return () => clearTimeout(timer)
  }, [value])
  return (
    <div>
      {icon ? <img src={icon} alt="" /> : <span />}
      <dt>{name}{by.length > 0 && (
        <span className="by">
          {by.map(({ icon, info }) => <button key={info.id} type="button" aria-label={info.name} {...details(info)}><img src={icon} alt="" /></button>)}
        </span>
      )}</dt>
      <dd className={up ? 'up' : undefined}>
        {change && (
          <span key={change.key} className={change.by > 0 ? 'change more' : 'change less'} aria-hidden="true">
            {/* Without its "%", which the number beside it has, it leaves the name whole on a laptop. */}
            {change.by > 0 ? '+' : '−'}{format(Math.abs(change.by)).replace(/\s?%$/, '')}
          </span>
        )}
        {format(value)}
      </dd>
    </div>
  )
}
