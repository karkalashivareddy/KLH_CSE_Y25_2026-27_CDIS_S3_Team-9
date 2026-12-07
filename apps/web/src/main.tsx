import React from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/components.css'
import { initialRouteChunk } from './lib/initialRouteChunk'

const root = document.getElementById('root')!
const prerenderedRoute = root.dataset.prerendered === 'true' && window.location.pathname !== '/'

// Warm only the code for a direct request's route before React resolves its
// lazy boundary. These imports share the same module cache as App's lazy()
// declarations; the home page and unrelated routes keep their existing split.
const initialRoute = initialRouteChunk(window.location.pathname)
if (initialRoute === 'catalog') void import('./catalog').catch(() => undefined)
else if (initialRoute === 'cart') void import('./cart').catch(() => undefined)
else if (initialRoute === 'checkout') void import('./checkout').catch(() => undefined)
else if (initialRoute === 'orders') void import('./orders').catch(() => undefined)
else if (initialRoute === 'auth') void import('./pages/AuthRoutes').catch(() => undefined)

const application = <React.StrictMode><BrowserRouter><App prerenderedRoute={prerenderedRoute} /></BrowserRouter></React.StrictMode>

if (root.dataset.prerendered === 'true') hydrateRoot(root, application)
else createRoot(root).render(application)
