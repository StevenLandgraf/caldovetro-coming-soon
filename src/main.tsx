import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/marcellus/400.css'
import '@fontsource-variable/inter/wght.css'
import './styles/global.css'
import { Preloader } from './components/Preloader'
import { ComingSoon } from './routes/ComingSoon'

// One screen, no routing: every path the host sends here shows the coming-soon page.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Preloader />
    <main id="main">
      <ComingSoon />
    </main>
  </StrictMode>,
)
