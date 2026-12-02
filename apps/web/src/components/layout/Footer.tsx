import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { PROJECT_STATUS } from '../../content/projectStatus'

export function Footer() {
  return <footer className="site-footer">
    <div className="footer-inner">
      <div className="footer-brand">
        <ShieldCheck size={18} aria-hidden="true" />
        <span><strong>CloudResilience</strong><small>Honest engineering workspace</small></span>
      </div>
      <p className="footer-status">
        {PROJECT_STATUS.footerSummary}
      </p>
      <nav aria-label="Footer navigation">
        <Link to="/overview">Overview</Link>
        <Link to="/platform">Platform</Link>
        <Link to="/catalog">Catalog</Link>
        <Link to="/architecture">Architecture</Link>
        <Link to="/recovery">Recovery</Link>
      </nav>
      <small className="footer-legal">Local demo · Team 9 · No external telemetry</small>
    </div>
  </footer>
}
