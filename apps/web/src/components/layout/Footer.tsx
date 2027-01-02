import { useEffect, useRef, useState } from 'react'
import { ArrowDownRight, ArrowUp, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuthUser } from '../../auth-context'
import { BrandMark } from './BrandMark'

export function Footer() {
  const user = useAuthUser()
  const footerRef = useRef<HTMLElement>(null)
  const [revealReady, setRevealReady] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const footer = footerRef.current
    if (!footer || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off') {
      setRevealReady(true)
      setVisible(true)
      return undefined
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisible(true)
        observer.disconnect()
      }
    }, { threshold: 0.08 })
    observer.observe(footer)
    setRevealReady(true)
    return () => observer.disconnect()
  }, [])

  function backToTop() {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off'
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
  }

  return <footer ref={footerRef} className={`site-footer aurora-footer${revealReady ? ' footer-motion-ready' : ''}${visible ? ' is-in-view' : ''}`}>
    <div className="footer-inner">
      <div className="footer-topline"><span>THE AURORA EDIT <i aria-hidden="true"/> CLOUDRESILIENCE</span><button type="button" onClick={backToTop}>Back to top <ArrowUp size={15} aria-hidden="true"/></button></div>
      <div className="footer-signature">
        <div className="footer-brand">
          <BrandMark inverse />
          <p>Better essentials.<br/><em>Better everyday.</em></p>
          <Link className="footer-shop-cta" to="/catalog">Explore the collection <ArrowUpRight size={16} aria-hidden="true"/></Link>
          <small className="footer-demo-note">Course-project demo storefront · payments are simulated.</small>
        </div>
        <div className="footer-closing">
          <span className="footer-kicker">A THOUGHTFUL END TO THE DAY</span>
          <h2>Good things<br/>stay <em>with you.</em></h2>
          <p>Objects for the desk, the journey and everything in between.</p>
          <ArrowDownRight className="footer-orbit-mark" size={34} strokeWidth={1.2} aria-hidden="true"/>
        </div>
        <div className="footer-link-groups">
          <nav aria-label="Explore CloudResilience">
            <h3>Discover</h3>
            <Link to="/catalog">Shop all products</Link>
            <Link to="/collections">Curated collections</Link>
            <Link to="/journal">The Journal</Link>
            <Link to="/">The AURORA edit</Link>
          </nav>
          <nav aria-label="Your account">
            <h3>Your account</h3>
            {!user && <>
              <Link to="/login">Sign in</Link>
              <Link to="/register">Create an account</Link>
            </>}
            <Link to="/account">My account</Link>
          </nav>
          <div className="footer-owner">
            <span className="footer-owner-label">BUILT BY</span>
            <strong>Karkala Shiva Reddy</strong>
            <span>AURORA Signature · CloudResilience</span>
          </div>
        </div>
      </div>
      <div className="footer-bottom"><small className="footer-legal">© CloudResilience · AURORA Signature</small><span className="footer-bottom-note">Designed for everyday rituals.</span></div>
    </div>
  </footer>
}
