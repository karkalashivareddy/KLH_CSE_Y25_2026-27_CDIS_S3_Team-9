import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles.css'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/components.css'

const pathname = window.location.pathname
if (pathname === '/' || pathname === '/catalog') void import('./catalog')
if (pathname === '/cart') void import('./cart')
if (pathname === '/checkout') void import('./orders')
if (pathname === '/platform') void import('./pages/Platform')

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter><App /></BrowserRouter>
  </React.StrictMode>,
)
