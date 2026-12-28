import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Profession } from '../game.ts'
import type { Attribute, Effect } from '../gear.ts'
import { t } from '../i18n.ts'
import { ATTRIBUTE_ICONS, BOON_ICONS } from '../icons.ts'
import type { Now } from '../now.ts'
import { boonInfo, useDetails } from './Tooltip.tsx'
import { attribute, boon as boonName, byName, durationOf, gainText, percent, points as number } from '../words.ts'

const ORDER: Attribute[] = [
  'Power', 'Precision', 'Toughness', 'Vitality', 'CritDamage', 'ConditionDamage', 'ConditionDuration', 'BoonDuration', 'Healing',
]

/** The attributes with what is active right now. `children` go before them. */
export function Attributes({ profession, now, stacks, brief, children }: {
  profession: Profession
  now: Now
  stacks: Record<string, number>
  /** Without what only helps while choosing. */
  brief?: boolean
  children?: ReactNode
}) {
  const { totals: sum, gives } = now
  const details = useDetails()
  const sourceOf = ({ kind, id }: Effect) => (kind === 'boon' ? undefined
    : kind === 'signet' ? profession.skills.get(id as number) : profession.traits.get(id as number))
  const iconOf = (effect: Effect) => sourceOf(effect)?.icon as string ?? BOON_ICONS[effect.id]
  /** What is raising a number, next to it. */
  const by = (from: string) => sum.effects
    .filter(({ points, critChance }) => (from === 'crit' ? critChance : from in points)).map(iconOf)
  const raised = new Set(sum.effects.flatMap(({ points, critChance }) =>
    [...Object.keys(points), ...(critChance ? ['crit'] : [])]))
  const up = (...from: string[]) => from.some((a) => raised.has(a))
  return (
    <aside className="sheet stats" aria-labelledby="stats-title">
      <div className="stats-table">
        <h2 id="stats-title">{t('Atributos', 'Attributes')}</h2>
        {children}
        <dl>
          {ORDER.map((a) => (
            <Row key={a} icon={ATTRIBUTE_ICONS[a]} name={attribute(a)} value={sum.attributes[a]} format={number} up={up(a)} by={by(a)} />
          ))}
        </dl>
        <dl>
          <Row icon={ATTRIBUTE_ICONS.Vitality} name={t('Salud', 'Health')} value={sum.health} format={number} up={up('Vitality')} by={by('Vitality')} />
          <Row icon={ATTRIBUTE_ICONS.Toughness} name={t('Armadura', 'Armor')} value={sum.armor} format={number} up={up('Toughness')} by={by('Toughness')} />
          <Row icon={ATTRIBUTE_ICONS.Precision} name={t('Prob. de crítico', 'Critical Chance')} value={sum.critChance} format={percent} up={up('Precision', 'crit')} by={[...by('Precision'), ...by('crit')]} />
          <Row icon={ATTRIBUTE_ICONS.CritDamage} name={t('Daño crítico', 'Critical Damage')} value={sum.critDamage} format={percent} up={up('CritDamage')} by={by('CritDamage')} />
          <Row icon={ATTRIBUTE_ICONS.ConditionDuration} name={durationOf('Condition')} value={sum.conditionDuration} format={percent} up={up('ConditionDuration')} by={by('ConditionDuration')} />
          <Row icon={ATTRIBUTE_ICONS.BoonDuration} name={durationOf('Boon')} value={sum.boonDuration} format={percent} up={up('BoonDuration')} by={by('BoonDuration')} />
          {sum.durations.map(({ id, value }) => <Row key={id} name={durationOf(id)} value={value} format={percent} />)}
        </dl>
      </div>
      <div className="stats-notes">
        {sum.effects.length > 0 && (
          <section>
            <h3>{t('Activo ahora', 'Active now')}</h3>
            <ul className="active">
              {sum.effects.map((effect) => (
                <li key={`${effect.kind}-${effect.id}`}>
                  <img src={iconOf(effect)} alt="" />
                  <span>{sourceOf(effect)?.name ?? boonName(effect.id as string)}{stacks[effect.id] > 1 && ` ×${stacks[effect.id]}`}<small>{gainText(effect.points, effect.critChance)}</small></span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {!brief && gives.size > 0 && (
          <section>
            <h3>{t('Bendiciones que da la build', 'Boons that the build gives')}</h3>
            <ul className="gives">
              {[...gives].sort(byName(([boon]) => boonName(boon))).map(([boon, sources]) => (
                <li key={boon}><button type="button" {...details(boonInfo(boon, sources))}><img src={BOON_ICONS[boon]} alt="" />{boonName(boon)}</button></li>
              ))}
            </ul>
          </section>
        )}
        {!brief && sum.situational.length > 0 && (
          <p>
            {t('Sin contar lo que estos rasgos dan solo en ciertas situaciones: ', 'Not counting what these traits only give in certain situations: ')}
            {sum.situational.map((id) => profession.traits.get(id)!.name).join(', ')}.
          </p>
        )}
        <p>{now.view.mode === 'pvp'
          ? t('Con lo que PvP da a todos: nivel 80 y equipo exótico.', 'With what PvP gives everybody: level 80 and exotic gear.')
          : t('Nivel 80, sin comida. El equipo legendario da lo mismo que el ascendido.', 'Level 80, without food. Legendary gear gives the same as ascended.')}</p>
      </div>
    </aside>
  )
}

/** A value that says for a moment how much it just changed. */
function Row({ icon, name, value, format, up, by = [] }: {
  icon?: string
  name: string
  value: number
  format: (n: number) => string
  up?: boolean
  /** Icons of what raises it. */
  by?: string[]
}) {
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
      <dt>{name}{by.length > 0 && <span className="by">{by.map((src, i) => <img key={i} src={src} alt="" />)}</span>}</dt>
      <dd className={up ? 'up' : undefined}>
        {change && (
          <span key={change.key} className={change.by > 0 ? 'change more' : 'change less'} aria-hidden="true">
            {change.by > 0 ? '+' : '−'}{format(Math.abs(change.by))}
          </span>
        )}
        {format(value)}
      </dd>
    </div>
  )
}
