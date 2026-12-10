import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ui/styles.css'
import App from './App'
import './ui/motion.css'
import { actions } from './lib/store'
import { startSync } from './lib/sync'

startSync()
actions.expireStale()
document.addEventListener('visibilitychange', () => { if (!document.hidden) actions.expireStale() })
setInterval(() => actions.expireStale(), 60_000)

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
