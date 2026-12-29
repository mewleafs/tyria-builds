import { Component, type ReactNode } from 'react'
import { t } from '../i18n.ts'

/** An error of ours leaves a way back instead of a blank page. The build is still in the address. */
export class Broken extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="notice" role="alert">
        <p>{t('Algo falló en la página. Tu build sigue en la dirección: recarga para recuperarla.', 'Something went wrong on the page. Your build is still in the address: reload to get it back.')}</p>
        <button type="button" className="button" onClick={() => location.reload()}>{t('Recargar', 'Reload')}</button>
      </main>
    )
  }
}
