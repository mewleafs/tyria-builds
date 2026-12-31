import type { Attribute } from '../gear.ts'
import { t } from '../i18n.ts'
import { ATTRIBUTE_ICONS } from '../icons.ts'
import type { Mech, MechValue } from '../mech.ts'
import { attribute, listed, percent, points } from '../words.ts'

/** The attributes of the mechanist's mech, inside the details of its key. Green ones are what a trait raises, with its name. */
export function MechAttributes({ mech, traitName }: { mech: Mech; traitName: (id: number) => string }) {
  const own = (a: Attribute) => <Value icon={a} name={attribute(a)} from={mech.attributes[a]} format={points} traitName={traitName} />
  return (
    <section className="mech">
      <h3>{t('Atributos del mech', "Mech's attributes")}</h3>
      <dl>
        {own('Power')}
        {own('Precision')}
        {own('Toughness')}
        {own('Vitality')}
        <Value icon="Vitality" name={t('Salud', 'Health')} from={mech.health} format={points} traitName={traitName} />
        <Value icon="Precision" name={t('Prob. de crítico', 'Critical Chance')} from={mech.critChance} format={percent} traitName={traitName} />
        {own('CritDamage')}
        <Value icon="CritDamage" name={t('Daño crítico', 'Critical Damage')} from={mech.critDamage} format={percent} traitName={traitName} />
        {own('ConditionDamage')}
        {own('ConditionDuration')}
        {own('BoonDuration')}
        {own('Healing')}
      </dl>
    </section>
  )
}

function Value({ icon, name, from: { value, by }, format, traitName }: {
  icon: Attribute
  name: string
  from: MechValue
  format: (n: number) => string
  traitName: (id: number) => string
}) {
  return (
    <div className={by.length ? 'up' : undefined}>
      <img src={ATTRIBUTE_ICONS[icon]} alt="" width="24" height="24" />
      <dt>{name}{by.length > 0 && <small>{t('por', 'from')} {listed(by.map(traitName))}</small>}</dt>
      <dd>{format(value)}</dd>
    </div>
  )
}
