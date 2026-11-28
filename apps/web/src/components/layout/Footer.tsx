import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'

export function Footer() {
  return <footer className="site-footer">
    <div className="footer-inner">
      <div className="footer-brand">
        <ShieldCheck size={18} aria-hidden="true" />
        <span><strong>CloudResilience</strong><small>Honest engineering workspace</small></span>
      </div>
      <p className="footer-status">
        Phases 1–8 implemented; 9–10 in progress. No cloud resources are deployed. Payments are simulated. RTO/RPO not measured.
      </p>
      <nav aria-label="Footer navigation">
        <Link to="/">Overview</Link>
        <Link to="/platform">Platform</Link>
        <Link to="/catalog">Catalog</Link>
        <Link to="/architecture">Architecture</Link>
        <Link to="/recovery">Recovery</Link>
      </nav>
      <small className="footer-legal">Local demo · Team 9 · No external telemetry</small>
    </div>
  </footer>
}
