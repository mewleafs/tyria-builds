import { useState, type ReactNode } from 'react'
import type { Build, Profession } from '../game.ts'
import { findSlot, weaponPieces } from '../gear.ts'
import { t } from '../i18n.ts'
import type { AllGear, Amulet } from '../pvp.ts'
import { setPvp, setPvpSigil } from '../pvp.ts'
import type { Play } from '../state.ts'
import { byName, gainText, upgradeName, weapon as weaponName } from '../words.ts'
import { Chosen, Gem, Item, RelicNumbers, setName, shortName, sigilText, Upgrades, useJump, useTop } from './Gear.tsx'
import { WeaponOptions } from './Hud.tsx'
import { Options } from './Options.tsx'
import { moveWithArrows, Sheet, useNarrow } from './Popover.tsx'

type Selection =
  | { kind: 'amulet' | 'rune' | 'relic' }
  | { kind: 'weapon'; set: number }
  | { kind: 'sigil'; set: number; index: number }

/** "Amuleto de asesino" and "Assassin Amulet" read as what tells them apart. */
export const amuletName = ({ name }: Amulet) => upgradeName(name.replace(/^Amuleto (de(l| la)? )?| Amulet$/g, ''))

/** What PvP uses in place of the character's own gear, with what is being changed next to it. */
export function PvpGear({ profession, build, gear, play, onChange }: {
  profession: Profession
  build: Build
  gear: AllGear
  play: Play
  onChange: (build: Build) => void
}) {
  const [selection, setSelection] = useState<Selection>({ kind: 'amulet' })
  const [sheet, setSheet] = useState(false)
  const narrow = useNarrow()
  const { pvp } = build
  const { amulets, runes, sigils, relics } = gear.pvp!
  const select = (next: Selection) => { setSelection(next); setSheet(true) }
  const same = (other: Selection) => JSON.stringify(other) === JSON.stringify(selection) && (!narrow || sheet)
  const amulet = amulets.find((a) => a.id === pvp.amulet)
  const single = (kind: 'amulet' | 'rune' | 'relic', name: string, chosen?: { icon?: string; name: string }) => (
    <Item name={chosen?.name ?? name} gives={kind === 'relic' ? chosen?.name : undefined} icon={chosen?.icon} plain label={chosen && name} on={same({ kind })} onClick={() => select({ kind })} />
  )
  const upgrade = (list: typeof runes, id: number | null) => {
    const found = list.find((u) => u.id === id)
    return found && { icon: found.icon, name: shortName(found) }
  }

  const detail: ReactNode = (() => {
    switch (selection.kind) {
      case 'amulet':
        return (
          <>
            {amulet && <Chosen icon={amulet.icon} name={amuletName(amulet)}><p>{gainText(amulet.attributes)}</p></Chosen>}
            <Options
              search={t('Buscar por nombre o atributo', 'Search by name or attribute')}
              columns={2}
              groups={[{ options: [...amulets].sort(byName(amuletName)).map((a) => ({ value: a.id, name: amuletName(a), icon: a.icon, sub: gainText(a.attributes) })) }]}
              value={pvp.amulet}
              onPick={(id) => onChange(setPvp(build, { amulet: id as number }))}
              onClear={() => onChange(setPvp(build, { amulet: null }))}
            />
          </>
        )
      case 'rune':
        return <Upgrades key="rune" kind="rune" single options={runes} value={pvp.rune} onPick={(rune) => onChange(setPvp(build, { rune }))} />
      case 'relic':
        return <Upgrades key="relic" kind="relic" options={relics} value={pvp.relic} note={<RelicNumbers gear={gear} mode="pvp" id={pvp.relic} />} onPick={(relic) => onChange(setPvp(build, { relic }))} />
      case 'weapon':
        return <WeaponOptions profession={profession} gear={gear} view={build} set={selection.set} onView={onChange} />
      case 'sigil': {
        const { set, index } = selection
        return <Upgrades key={`${set}${index}`} kind="sigil" options={sigils} value={pvp.sigils[set][index]} onPick={(id) => onChange(setPvpSigil(build, set, index, id))} />
      }
    }
  })()
  const title = titleOf(selection)
  const box = useTop(JSON.stringify(selection))

  return (
    <div className="gear pvp-gear" {...useJump(box)}>
      <div className="gear-side">
        <section>
          <h2>{t('Equipo de PvP', 'PvP gear')}</h2>
          {single('amulet', t('Amuleto', 'Amulet'), amulet && { icon: amulet.icon, name: amuletName(amulet) })}
          {single('rune', t('Runa', 'Rune'), upgrade(runes, pvp.rune))}
          {single('relic', t('Reliquia', 'Relic'), relics.find((r) => r.id === pvp.relic))}
        </section>
        <section>
          <h2>{t('Armas', 'Weapons')}</h2>
          {[0, 1].map((set) => {
            const pieces = weaponPieces(profession, build, set)
            const used = play.set === set
            return (
              <div key={set} className="gear-set" role="group" aria-label={setName(false, set)}>
                <h3>{setName(false, set)}{used && <span className="up"> {t('en uso', 'in use')}</span>}</h3>
                {pieces.map(({ place, slot, sigils: places }) => (
                  <Item
                    key={place}
                    icon={findSlot(gear, slot).icon.any}
                    plain
                    name={weaponName(slot)}
                    label={sigilText(places.flatMap((i) => upgrade(sigils, pvp.sigils[set][i])?.name ?? [])) ?? t('Sin sellos', 'No sigils')}
                    on={same({ kind: 'weapon', set })}
                    dim={!used}
                    onClick={() => select({ kind: 'weapon', set })}
                  >
                    {places.map((index) => (
                      <Gem
                        key={index}
                        at={`${setName(false, set)}, ${weaponName(slot).toLowerCase()}`}
                        upgrade={sigils.find((s) => s.id === pvp.sigils[set][index])}
                        kind="sigil"
                        on={same({ kind: 'sigil', set, index })}
                        onClick={() => select({ kind: 'sigil', set, index })}
                      />
                    ))}
                  </Item>
                ))}
                {!pieces.length && <Item name={t('Elige armas', 'Choose weapons')} on={same({ kind: 'weapon', set })} onClick={() => select({ kind: 'weapon', set })} />}
              </div>
            )
          })}
        </section>
      </div>
      {narrow
        ? sheet && <Sheet label={title} onClose={() => setSheet(false)}><div className="gear-detail">{detail}</div></Sheet>
        : (
          <section className="gear-detail" aria-label={title} onKeyDown={moveWithArrows}>
            <div ref={box}>
              <div className="gear-title"><h2>{title}</h2></div>
              {detail}
            </div>
          </section>
        )}
    </div>
  )
}

function titleOf(s: Selection): string {
  switch (s.kind) {
    case 'amulet': return t('Amuleto', 'Amulet')
    case 'rune': return t('Runa', 'Rune')
    case 'relic': return t('Reliquia', 'Relic')
    case 'weapon': return t(`Set de armas ${s.set + 1}`, `Weapon set ${s.set + 1}`)
    case 'sigil': return t(`Sello ${s.index + 1} del set ${s.set + 1}`, `Sigil ${s.index + 1} of set ${s.set + 1}`)
  }
}
