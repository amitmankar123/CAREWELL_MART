import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { whenIdle } from './utils/lazyPage'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Register Service Worker for Notifications (config comes from .env). Firebase is
// large and not needed to show the page, so it loads once the page has settled.
whenIdle(() => {
  import('./utils/firebase-config')
    .then((m) => m.registerMessagingServiceWorker())
    .catch((err) => console.error('Notifications are unavailable:', err))
})
