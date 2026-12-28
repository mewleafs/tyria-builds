import { useEffect, useState } from 'react'
import type { ProfessionFile } from '../scripts/data/types.ts'
import { Logo } from './components/Logo.tsx'
import { Skills } from './components/Skills.tsx'
import { Specializations } from './components/Specializations.tsx'
import { TooltipProvider } from './components/Tooltip.tsx'
import { baseAttributes, emptyBuild, fetchJson, toProfession, type Build, type Profession, type ProfessionSummary } from './game.ts'

interface Index {
  updated: string
  professions: ProfessionSummary[]
}

export function App() {
  const [index, setIndex] = useState<Index>()
  const [chosen, setChosen] = useState('Guardian')
  const [loaded, setLoaded] = useState<Record<string, Profession>>({})
  const [builds, setBuilds] = useState<Record<string, Build>>({})
  /** What "Vaciar build" just removed, to be able to undo it. */
  const [emptied, setEmptied] = useState<{ id: string; build: Build }>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    const load = async () => {
      if (!index) setIndex(await fetchJson<Index>('index.json'))
      if (!loaded[chosen]) {
        const profession = toProfession(await fetchJson<ProfessionFile>(`professions/${chosen}.json`))
        setLoaded((all) => ({ ...all, [chosen]: profession }))
      }
    }
    setFailed(false)
    load().catch(() => { if (current) setFailed(true) })
    return () => { current = false }
  }, [chosen, attempt])

  // The whole page takes the profession's colour, which includes the browser's own scrollbar.
  useEffect(() => { document.documentElement.dataset.profession = chosen }, [chosen])

  const profession = loaded[chosen]
  const build = builds[chosen] ?? emptyBuild()
  const setBuild = (next: Build) => {
    setBuilds((all) => ({ ...all, [chosen]: next }))
    setEmptied(undefined)
  }
  const empty = () => {
    setBuild(emptyBuild())
    setEmptied({ id: chosen, build })
  }

  return (
    <TooltipProvider>
      <header className="masthead">
        <div className="brand">
          <Logo />
          <h1>TyriaBuilds</h1>
          <p>Fansite no oficial de Guild&nbsp;Wars&nbsp;2</p>
        </div>
        <nav aria-label="Profesiones">
          {index?.professions.map(({ id, name, icon_big }) => (
            <button key={id} type="button" aria-pressed={id === chosen} onClick={() => setChosen(id)}>
              <img src={icon_big} alt="" width="40" height="40" />
              <span>{name}</span>
            </button>
          ))}
        </nav>
      </header>

      <main>
        {failed ? (
          <div className="notice" role="alert">
            <p>No se pudieron cargar los datos. Revisa tu conexión y vuelve a intentarlo.</p>
            <button type="button" className="action" onClick={() => setAttempt(attempt + 1)}>Reintentar</button>
          </div>
        ) : profession ? (
          <>
            <div className="work">
              <Specializations key={`specs-${chosen}`} profession={profession} build={build} onChange={setBuild} />
              <Skills key={`skills-${chosen}`} profession={profession} build={build} onChange={setBuild} />
            </div>
            <aside aria-labelledby="stats-title">
              <div className="title-row">
                <h2 id="stats-title">Atributos</h2>
                {emptied?.id === chosen
                  ? <button type="button" className="quiet" onClick={() => setBuild(emptied.build)}>Deshacer</button>
                  : <button type="button" className="quiet" onClick={empty}>Vaciar build</button>}
              </div>
              <dl>
                {baseAttributes(chosen).map(({ name, value }) => (
                  <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
                ))}
              </dl>
              <p>Valores base a nivel 80, sin equipo. El equipo llegará pronto.</p>
            </aside>
          </>
        ) : <div className="skeleton" role="status"><span className="sr-only">Cargando…</span><i /><i /><i /></div>}
      </main>

      <footer>
        <p>
          TyriaBuilds es un fansite no oficial, sin afiliación con ArenaNet ni NCSOFT.
          {index && ` Datos del juego: ${new Date(`${index.updated}T12:00`).toLocaleDateString('es', { dateStyle: 'long' })}.`}
        </p>
        <p lang="en">
          © ArenaNet LLC. All rights reserved. NCSOFT, ArenaNet, Guild Wars, Guild Wars 2, GW2, Heart of Thorns, Path of
          Fire, End of Dragons, Secrets of the Obscure, Janthir Wilds, Visions of Eternity, and all associated logos,
          designs, and composite marks are trademarks or registered trademarks of NCSOFT Corporation. All other
          trademarks are the property of their respective owners.
        </p>
      </footer>
    </TooltipProvider>
  )
}
