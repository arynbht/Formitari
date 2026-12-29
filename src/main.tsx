import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ui/styles.css'
import App from './App'
import './ui/motion.css'
import './ui/pwa.css'
import { actions } from './lib/store'
import { startSync } from './lib/sync'
import { watchKeyboard } from './ui/viewport'

watchKeyboard()
startSync()
actions.expireStale()
document.addEventListener('visibilitychange', () => { if (!document.hidden) actions.expireStale() })
setInterval(() => actions.expireStale(), 60_000)

// The offline shell: production only, so dev servers never serve a stale page.
if (import.meta.env.PROD && 'serviceWorker' in navigator) window.addEventListener('load', () => { void navigator.serviceWorker.register('/sw.js').catch(() => { /* no offline shell; the app still works online */ }) })

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
