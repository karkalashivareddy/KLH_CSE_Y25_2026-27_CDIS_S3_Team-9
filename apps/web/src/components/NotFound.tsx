import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Button } from './ui/Button'

export function NotFound() {
  return <div className="page-content not-found-page">
    <span className="eyebrow">ROUTE NOT FOUND</span>
    <div className="not-found-art" aria-hidden="true">
      <Compass size={96} strokeWidth={1.25} />
      <span className="not-found-orbit" />
    </div>
    <h1>That route is outside the map.</h1>
    <p>The page you requested does not exist. Return to the overview or browse the live demo catalog.</p>
    <div className="cluster">
      <Link className="button button-primary button-md" to="/">Back to overview</Link>
      <Link className="button button-secondary button-md" to="/catalog">Browse products</Link>
      <Button variant="ghost" onClick={() => window.history.back()}>Go back</Button>
    </div>
  </div>
}
