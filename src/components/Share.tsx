import { useEffect, useId, useState } from 'react'
import { readCode, toCode, type BuildCode } from '../build-code.ts'
import type { Build, Profession } from '../game.ts'
import { t } from '../i18n.ts'
import { Down } from './Options.tsx'
import { Popover, useClose } from './Popover.tsx'

/** Every way in and out of the page: the link, the game's own code and the view for videos. */
export function Share({ profession, build, onCode, onClean }: {
  profession: Profession
  build: Build
  onCode: (code: BuildCode) => void
  onClean: () => void
}) {
  return (
    <Popover
      label={t('Compartir', 'Share')}
      width={26}
      trigger={(props) => <button {...props} className="button">{t('Compartir', 'Share')}<Down /></button>}
    >
      <div className="share">
        <section>
          <h3>{t('Enlace', 'Link')}</h3>
          <Copy label={t('Copiar enlace', 'Copy link')} text={() => location.href} />
          <p className="hint">{t('Lleva la build completa, con el equipo.', 'It holds the whole build, gear included.')}</p>
        </section>
        <section>
          <h3>{t('Código del juego', 'Game build code')}</h3>
          <Copy label={t('Copiar código', 'Copy code')} text={() => toCode(profession, build)} />
          <p className="hint">{t(
            'Se pega en el chat del juego. No lleva equipo ni raza.',
            'Paste it in the game’s chat. It holds no gear or race.',
          )}</p>
          <Paste onCode={onCode} />
          <p className="hint">{t(
            'Tu equipo se queda como está. Revisa las armas: el código no dice en qué set va cada una.',
            'Your gear stays as it is. Check the weapons: the code doesn’t say which set each one goes in.',
          )}</p>
        </section>
        <section>
          <h3>{t('Vista limpia', 'Clean view')}</h3>
          <Open onClick={onClean} />
          <p className="hint">{t('Toda la build en una pantalla, para videos y capturas.', 'The whole build on one screen, for videos and screenshots.')}</p>
        </section>
      </div>
    </Popover>
  )
}

function Open({ onClick }: { onClick: () => void }) {
  const close = useClose()
  return <button type="button" className="button" onClick={() => { close(); onClick() }}>{t('Abrir vista limpia', 'Open clean view')}</button>
}

/** Says for a moment that it's copied. If the browser doesn't allow it, the text shows to copy it by hand. */
function Copy({ label, text }: { label: string; text: () => string }) {
  const [state, setState] = useState<'copied' | 'blocked'>()
  useEffect(() => {
    if (state !== 'copied') return
    const timer = setTimeout(() => setState(undefined), 1800)
    return () => clearTimeout(timer)
  }, [state])
  const copy = () => navigator.clipboard.writeText(text()).then(() => setState('copied'), () => setState('blocked'))
  return (
    <>
      <button type="button" className="button" onClick={() => { if (navigator.clipboard) copy(); else setState('blocked') }}>
        <span role="status">{state === 'copied' ? t('Copiado', 'Copied') : label}</span>
      </button>
      {state === 'blocked' && <input className="field" readOnly value={text()} aria-label={label} onFocus={(e) => e.target.select()} />}
    </>
  )
}

/** Takes a build code as soon as it's whole. */
export function Paste({ onCode }: { onCode: (code: BuildCode) => void }) {
  const [text, setText] = useState('')
  const close = useClose()
  const hint = useId()
  const read = (next: string) => {
    setText(next)
    const code = readCode(next)
    if (!code) return
    close()
    onCode(code)
  }
  return (
    <>
      <input
        className="field"
        value={text}
        placeholder={t('Pega un código: [&DQ…]', 'Paste a code: [&DQ…]')}
        aria-label={t('Pega un código de build del juego', 'Paste a build code from the game')}
        aria-describedby={text ? hint : undefined}
        aria-invalid={text !== '' || undefined}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => read(e.target.value)}
      />
      {text !== '' && <p id={hint} className="wrong" role="alert">{t('Esto no es un código de build completo.', 'This isn’t a whole build code.')}</p>}
    </>
  )
}
