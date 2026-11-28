import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'

const sections = [
  { id: 'architecture', label: 'Architecture' },
  { id: 'event-flow', label: 'Event flow' },
  { id: 'recovery', label: 'Recovery & drills' },
  { id: 'observability', label: 'Observability' },
  { id: 'security', label: 'Security posture' },
  { id: 'cost', label: 'Cost-conscious design' },
]

export function PlatformPage() {
  const [active, setActive] = useState(sections[0].id)

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
      if (visible) setActive(visible.target.id)
    }, { rootMargin: '-20% 0px -60% 0px', threshold: [0, 0.25, 0.5] })
    sections.forEach(({ id }) => {
      const element = document.getElementById(id)
      if (element) observer.observe(element)
    })
    return () => observer.disconnect()
  }, [])

  return <div className="platform-page">
    <div className="page-content platform-intro">
      <span className="eyebrow">PLATFORM DEEP DIVE</span>
      <h1>Design decisions, without the hand-waving.</h1>
      <p className="page-lead">A guided tour of the patterns in this repository. Diagrams are in-repo SVG/CSS, examples are labelled, and no live cloud telemetry is shown.</p>
      <div className="cluster"><Badge tone="success">Phases 1–8 implemented</Badge><Badge tone="warning">Phases 9–10 in progress</Badge></div>
    </div>

    <nav className="platform-scrollspy" aria-label="Platform sections">
      {sections.map(({ id, label }) => <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined}>{label}</a>)}
    </nav>

    <div className="page-content platform-sections">
      <section id="architecture" className="platform-section">
        <span className="eyebrow">01 · ARCHITECTURE</span><h2>Separate the boundary from the state.</h2>
        <p>The SPA talks only to the local API. Sessions, CSRF and authorization are enforced server-side; role checks in the client are presentation only.</p>
        <div className="diagram-frame" role="img" aria-label="Illustrative diagram: browser to API to PostgreSQL and Redis"><span className="diagram-node">Browser</span><span className="diagram-arrow" aria-hidden="true">→</span><span className="diagram-node">API</span><span className="diagram-arrow" aria-hidden="true">→</span><span className="diagram-node">PostgreSQL · Redis</span><small>Illustrative simulation</small></div>
      </section>

      <section id="event-flow" className="platform-section">
        <span className="eyebrow">02 · EVENT FLOW</span><h2>Every order has an auditable path.</h2>
        <p>Checkout, inventory validation, outbox publication and status history are documented as a deterministic flow. Payments are simulated and never charge a real account.</p>
        <ol className="flow-list"><li>Validate cart and active stock</li><li>Write the order with an idempotency key</li><li>Record status history</li><li>Simulate payment result</li></ol>
        <small className="illustrative-note">Illustrative simulation — no real payment is processed.</small>
      </section>

      <section id="recovery" className="platform-section">
        <span className="eyebrow">03 · RECOVERY & DRILLS</span><h2>Recovery evidence must be earned.</h2>
        <p>Local Compose health checks and failure-state UI are demonstrated. Failover, restore timings and measured RTO/RPO remain open work.</p>
        <div className="cluster"><Badge tone="warning">RTO not measured</Badge><Badge tone="warning">RPO not measured</Badge></div>
      </section>

      <section id="observability" className="platform-section">
        <span className="eyebrow">04 · OBSERVABILITY</span><h2>Show status only when it is real.</h2>
        <p>The overview page reads the local health endpoint. Anything else is an explicitly labelled preview rather than a live metric.</p>
        <Card className="sample-panel"><strong>Sample data</strong><p>Request trace preview — not connected to a live telemetry source.</p></Card>
      </section>

      <section id="security" className="platform-section">
        <span className="eyebrow">05 · SECURITY POSTURE</span><h2>Strict by default.</h2>
        <p>Same-origin assets, a locked CSP, server-managed sessions and CSRF-protected mutations. No token or session ID is stored in browser storage.</p>
      </section>

      <section id="cost" className="platform-section">
        <span className="eyebrow">06 · COST-CONSCIOUS DESIGN</span><h2>Small, self-hosted and auditable.</h2>
        <p>Variable fonts are self-hosted, illustrations are SVG/CSS, and no external analytics or CDN is loaded. Route chunks keep initial JavaScript bounded.</p>
      </section>

      <section id="cta" className="platform-section platform-cta">
        <span className="eyebrow">KEEP EXPLORING</span><h2>See the live catalog.</h2>
        <p>Browse real API-backed products in the local demo, or read the recovery status without operational claims.</p>
        <div className="cluster"><Link className="button button-primary button-md" to="/catalog">Shop the demo</Link><Link className="button button-secondary button-md" to="/recovery">Recovery status</Link></div>
      </section>
    </div>
  </div>
}
