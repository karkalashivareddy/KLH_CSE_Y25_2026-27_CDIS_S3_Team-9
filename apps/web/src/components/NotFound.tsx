import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Button } from './ui/Button'

export function NotFound() {
  return <div className="page-content not-found-page">
    <span className="eyebrow">PAGE NOT FOUND</span>
    <div className="not-found-art" aria-hidden="true">
      <Compass size={96} strokeWidth={1.25} />
      <span className="not-found-orbit" />
    </div>
    <h1>This page isn’t here.</h1>
    <p>Return to the shop or browse products.</p>
    <div className="cluster">
      <Link className="button button-primary button-md" to="/">Back to the shop</Link>
      <Link className="button button-secondary button-md" to="/catalog">Browse products</Link>
      <Button variant="ghost" onClick={() => window.history.back()}>Go back</Button>
    </div>
  </div>
}
