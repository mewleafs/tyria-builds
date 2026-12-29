import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react'
import { readCode, toCode, type BuildCode } from '../build-code.ts'
import type { Build, Profession } from '../game.ts'
import { t } from '../i18n.ts'
import { fromLink, toLink } from '../link.ts'
import { Down } from './Options.tsx'
import { Popover, useClose, usePhone } from './Popover.tsx'

/** Every way out of the page: the link, the game's own code and the view for videos. */
export function Share({ profession, build, onClean }: {
  profession: Profession
  build: Build
  onClean: () => void
}) {
  const phone = usePhone()
  return (
    <Popover
      label={t('Compartir', 'Share')}
      width={26}
      trigger={(props) => <button {...props} className="button share-button">{t('Compartir', 'Share')}<Down /></button>}
    >
      <div className="share">
        <section>
          <h3>{t('Enlace', 'Link')}</h3>
          <Copy label={t('Copiar enlace', 'Copy link')} text={() => new URL(toLink(profession, build), location.href).href} />
          <p className="hint">{t('Lleva la build completa, con el equipo.', 'It holds the whole build, gear included.')}</p>
        </section>
        <section>
          <h3>{t('Código del juego', 'Game build code')}</h3>
          <Copy label={t('Copiar código', 'Copy code')} text={() => toCode(profession, build)} />
          <p className="hint">{t(
            'Se pega en el chat del juego. No lleva equipo ni raza.',
            'Paste it in the game’s chat. It holds no gear or race.',
          )}</p>
        </section>
        <section>
          <h3>{t('Vista limpia', 'Clean view')}</h3>
          <Open onClick={onClean} />
          <p className="hint">{phone
            ? t('Toda la build seguida, solo para leer.', 'The whole build in one go, only to read.')
            : t('Toda la build en una pantalla, para videos y capturas.', 'The whole build on one screen, for videos and screenshots.')}</p>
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
        {state === 'copied' ? t('Copiado', 'Copied') : label}
      </button>
      {/* Not in the button, which would have no name then. */}
      <span className="sr-only" role="status">{state === 'copied' && t('Copiado', 'Copied')}</span>
      {state === 'blocked' && <input className="field" readOnly value={text()} aria-label={label} onFocus={(e) => e.target.select()} />}
    </>
  )
}

/** Takes a build code as soon as it's whole. It only complains about one that is pasted or left there, not while typing. */
export function Paste({ onCode }: { onCode: (code: BuildCode) => void }) {
  const [text, setText] = useState('')
  const [wrong, setWrong] = useState(false)
  const close = useClose()
  const hint = useId()
  const message = useRef<HTMLParagraphElement>(null)
  useEffect(() => { if (wrong) message.current?.scrollIntoView({ block: 'nearest' }) }, [wrong])
  /** Once the paste is over: the browser then scrolls to the field, which would be gone by then. */
  const go = (act: () => void) => { setTimeout(() => { close(); act() }) }
  const read = (e: ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value
    setText(next)
    // A link of the site is as good as a code: it opens as when it's pasted in the address.
    const [link] = /#[A-Z][a-z]+\.[\w-]{8,}/.exec(next) ?? []
    if (link && fromLink(link)) {
      return go(() => { location.hash = link })
    }
    const code = readCode(next)
    if (!code) return setWrong(next.trim() !== '' && /^insertFrom(Paste|Drop)/.test((e.nativeEvent as InputEvent).inputType))
    go(() => onCode(code))
  }
  return (
    <>
      <input
        className="field"
        value={text}
        placeholder={t('Pega un código: [&DQ…]', 'Paste a code: [&DQ…]')}
        aria-label={t('Pega un código de build del juego', 'Paste a build code from the game')}
        aria-describedby={wrong ? hint : undefined}
        aria-invalid={wrong || undefined}
        autoComplete="off"
        spellCheck={false}
        onChange={read}
        onBlur={() => setWrong(text.trim() !== '')}
        onKeyDown={(e) => { if (e.key === 'Enter') setWrong(text.trim() !== '') }}
      />
      {wrong && <p id={hint} ref={message} className="wrong" role="alert">{/&DQ/.test(text)
        ? t(
          'El código no está completo. Cópialo entero del panel de builds del juego: empieza por [&DQ y termina en ].',
          'The code isn’t whole. Copy all of it from the game’s build panel: it starts with [&DQ and ends with ].',
        )
        : t(
          'Aquí no hay ningún código de build. Se copia en el panel de builds del juego: empieza por [&DQ y termina en ].',
          'There is no build code here. Copy it from the game’s build panel: it starts with [&DQ and ends with ].',
        )}</p>}
    </>
  )
}
