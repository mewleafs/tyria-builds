import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import '@fontsource-variable/alegreya/wght.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { Broken } from './components/Broken.tsx'
import { describePage } from './i18n.ts'
import './styles.css'

describePage()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Broken><App /></Broken>
  </StrictMode>,
)
