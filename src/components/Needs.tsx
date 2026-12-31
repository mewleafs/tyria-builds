import { EXPANSION_NAMES, nameOf, shortNeeds, type Needs as BuildNeeds } from '../expansions.ts'
import { t } from '../i18n.ts'
import { listed } from '../words.ts'
import { Popover } from './Popover.tsx'

/** Which expansions the build needs, and on click what asks for each one. By name: their logos are ArenaNet's. */
export function Needs({ needs }: { needs: BuildNeeds }) {
  const label = shortNeeds(needs)
  if (!needs.needs.length && !needs.stats.length) return <span className="needs">{label}</span>
  return (
    <Popover label={t('Expansiones', 'Expansions')} width={24} trigger={(props) => <button {...props} className="needs"><span className="explains">{label}</span></button>}>
      <NeedsList needs={needs} />
    </Popover>
  )
}

export function NeedsList({ needs: { needs, stats } }: { needs: BuildNeeds }) {
  return (
    <div className="needs-list">
      {needs.length > 0 ? (
        <ul>{needs.map((need) => <li key={need.any.join()}><b>{nameOf(need)}</b><small>{listed(need.by)}</small></li>)}</ul>
      ) : <p>{t('Vale con el juego base.', 'The core game is enough.')}</p>}
      {stats.length > 0 && (
        <p className="hint">
          {t('Los atributos de esta lista también son de una expansión, salvo con equipo legendario:', 'These attributes are from an expansion too, except on legendary gear:')}
          {' '}{listed(stats.map(({ any, by }) => `${listed(by)} (${any.map((e) => EXPANSION_NAMES[e]).join(', ')})`))}.
        </p>
      )}
    </div>
  )
}
