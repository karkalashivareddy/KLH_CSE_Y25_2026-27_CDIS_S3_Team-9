import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import App from './App'

export function renderHome() {
  return renderToString(<MemoryRouter initialEntries={['/']}><App /></MemoryRouter>)
}

/** Render the real shared shell and its route-specific loading state for direct
 * requests. This gives client-only routes meaningful HTML before their code or
 * customer/cart data is ready, without claiming an empty cart or fake products.
 */
export function renderInitialRoute(pathname: string) {
  return renderToString(<MemoryRouter initialEntries={[pathname]}><App prerenderedRoute /></MemoryRouter>)
}
