import { Component, type ReactNode } from 'react'
import { t } from '../i18n.ts'

/** What shows instead of an empty page if drawing it fails. The address still has the build, so reloading brings it back. */
export class Crash extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="app">
        <main className="notice" role="alert">
          <p>{t('Algo falló al mostrar la página. Tu build sigue en la dirección: recarga para recuperarla.', 'Something went wrong while showing the page. Your build is still in the address: reload to get it back.')}</p>
          <button type="button" className="button" onClick={() => location.reload()}>{t('Recargar', 'Reload')}</button>
          <a href={location.pathname + location.search}>{t('Empezar de nuevo', 'Start again')}</a>
        </main>
      </div>
    )
  }
}
