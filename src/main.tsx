import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ThemeProvider } from './core/theme/ThemeContext.tsx'
import { SettingsProvider } from './core/settings/SettingsContext.tsx'
import { initAntiInspectShield } from './core/security/antiInspect.ts'

initAntiInspectShield()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <SettingsProvider>
        <App />
      </SettingsProvider>
    </ThemeProvider>
  </StrictMode>,
)
