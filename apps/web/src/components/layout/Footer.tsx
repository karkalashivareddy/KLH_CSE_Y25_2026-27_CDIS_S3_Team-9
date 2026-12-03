import { Link } from 'react-router-dom'
import { BrandMark } from './BrandMark'

export function Footer() {
  return <footer className="site-footer">
    <div className="footer-inner">
      <div className="footer-brand">
        <BrandMark inverse />
      </div>
      <p className="footer-owner">
        <strong>Karkala Shiva Reddy</strong>
        <span>Architecture · DevSecOps · Cloud resilience</span>
      </p>
      <nav aria-label="Footer navigation">
        <Link to="/catalog">Shop all products</Link>
        <Link to="/account">My account</Link>
      </nav>
      <small className="footer-legal">© {new Date().getFullYear()} CloudResilience</small>
    </div>
  </footer>
}
