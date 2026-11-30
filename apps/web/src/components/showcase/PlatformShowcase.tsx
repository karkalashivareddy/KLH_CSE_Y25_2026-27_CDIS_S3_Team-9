import { Link } from 'react-router-dom'
import { useLenis } from '../../hooks/useLenis'
import { useScrollspy } from '../../hooks/useScrollspy'
import { PROJECT_STATUS } from '../../content/projectStatus'
import { Badge } from '../ui/Badge'
import { Card } from '../ui/Card'
import { ArchitectureDiagram, ObservabilityPreview } from './Diagrams'

const sections = [
  { id: 'architecture', label: 'Architecture' },
  { id: 'event-flow', label: 'Event flow' },
  { id: 'recovery', label: 'Recovery & drills' },
  { id: 'observability', label: 'Observability' },
  { id: 'security', label: 'Security posture' },
  { id: 'cost', label: 'Cost-conscious design' },
] as const

const sectionIds = sections.map(({ id }) => id)

export function PlatformShowcase() {
  useLenis()
  const active = useScrollspy(sectionIds)

  return <div className="platform-page cr-platform-page">
    <div className="page-content cr-platform-intro">
      <span className="eyebrow">PLATFORM DEEP DIVE</span>
      <h1>Design decisions, without the hand-waving.</h1>
      <p className="page-lead">A guided tour of the patterns in this repository. Diagrams are in-repo SVG/CSS, examples are labelled, and no live cloud telemetry is shown.</p>
      <div className="cluster"><Badge tone="success">{PROJECT_STATUS.implemented}</Badge><Badge tone="warning">{PROJECT_STATUS.inProgress}</Badge><Badge tone="neutral">{PROJECT_STATUS.cloudShort}</Badge></div>
    </div>

    <nav className="platform-scrollspy cr-platform-scrollspy" aria-label="Platform sections">
      {sections.map(({ id, label }) => <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined}>{label}</a>)}
    </nav>

    <div className="page-content cr-platform-sections">
      <section id="architecture" className="platform-section cr-platform-section" data-cr-section="architecture" aria-labelledby="architecture-title">
        <span className="eyebrow">01 · ARCHITECTURE</span>
        <h2 id="architecture-title">Separate the boundary from the state.</h2>
        <p>The SPA talks only to the local API. Sessions, CSRF and authorization are enforced server-side; role checks in the client are presentation only.</p>
        <ArchitectureDiagram />
        <p className="cr-platform-note">Text alternative: browser → Spring API → PostgreSQL and outbox → RabbitMQ; Redis is used for sessions only.</p>
        <div className="cr-platform-decisions">
          <h3>Decision ledger</h3>
          <dl>
            <div><dt>State</dt><dd>PostgreSQL is the current source of truth for orders, inventory and carts. The API validates every write before it commits.</dd></div>
            <div><dt>Propagation</dt><dd>Business state and its outbox record commit together in PostgreSQL. RabbitMQ publication and consumer effects are asynchronous and idempotent.</dd></div>
            <div><dt>Planned migration</dt><dd>MongoDB is a planned, gated migration only. It is not live and not authoritative; the design is recorded in <code>docs/migration/01-mongodb-migration-plan.md</code>.</dd></div>
          </dl>
        </div>
      </section>

      <section id="event-flow" className="platform-section cr-platform-section" data-cr-section="event-flow" aria-labelledby="event-flow-title">
        <span className="eyebrow">02 · EVENT FLOW</span>
        <h2 id="event-flow-title">Every order has an auditable path.</h2>
        <p>Checkout, inventory validation, outbox publication and status history are documented as a deterministic flow. Payments are simulated and never charge a real account.</p>
        <ol className="cr-platform-flow">
          <li><span aria-hidden="true">01</span><div><strong>Validate cart and active stock</strong><small>Availability and price are checked again at checkout.</small></div></li>
          <li><span aria-hidden="true">02</span><div><strong>Write the order with an idempotency key</strong><small>Business state and outbox record share one transaction.</small></div></li>
          <li><span aria-hidden="true">03</span><div><strong>Record status history</strong><small>Only real transitions appear in the order timeline.</small></div></li>
          <li><span aria-hidden="true">04</span><div><strong>Simulate payment result</strong><small>No payment provider is contacted and no card is charged.</small></div></li>
        </ol>
        <p className="cr-platform-note">Illustrative flow summary — no real payment is processed.</p>
        <p className="cr-platform-flow-modes">
          <span className="cr-platform-flow-mode cr-platform-flow-mode--sync">Synchronous</span>
          cart validation → order write → status history.
          <span className="cr-platform-flow-mode cr-platform-flow-mode--async">Asynchronous</span>
          outbox publication → idempotent consumer → projection.
        </p>
      </section>

      <section id="recovery" className="platform-section cr-platform-section" data-cr-section="recovery" aria-labelledby="recovery-title">
        <span className="eyebrow">03 · RECOVERY &amp; DRILLS</span>
        <h2 id="recovery-title">Recovery evidence must be earned.</h2>
        <p>Local Compose health checks and failure-state UI are demonstrated. Failover, restore timings and measured RTO/RPO remain open work.</p>
        <div className="cluster"><Badge tone="warning">RTO not measured</Badge><Badge tone="warning">RPO not measured</Badge><Badge tone="danger">No AWS resources deployed</Badge></div>
        <div className="cr-platform-drill glass">
          <div><strong>Demonstrated</strong><p>Synthetic order and payment restore in an isolated database; API smoke checks.</p></div>
          <div><strong>Still open</strong><p>Production RTO/RPO, dependency-failure drills and final security validation.</p></div>
        </div>
      </section>

      <section id="observability" className="platform-section cr-platform-section" data-cr-section="observability" aria-labelledby="observability-title">
        <span className="eyebrow">04 · OBSERVABILITY</span>
        <h2 id="observability-title">Show status only when it is real.</h2>
        <p>The overview page reads the local health endpoint. Anything else is an explicitly labelled preview rather than a live metric.</p>
        <ObservabilityPreview />
        <p className="cr-platform-note">Real application connectivity only; no cloud telemetry is shown.</p>
      </section>

      <section id="security" className="platform-section cr-platform-section" data-cr-section="security" aria-labelledby="security-title">
        <span className="eyebrow">05 · SECURITY POSTURE</span>
        <h2 id="security-title">Strict by default.</h2>
        <p>Same-origin assets, a locked CSP, server-managed sessions and CSRF-protected mutations. No token or session ID is stored in browser storage.</p>
        <div className="cr-platform-grid">
          <Card className="cr-platform-info-card"><h3>Boundary</h3><p>Same-origin requests, strict CSP, no external font/script/style/image hosts.</p></Card>
          <Card className="cr-platform-info-card"><h3>Identity</h3><p>Server-managed sessions; backend remains authoritative for every protected request.</p></Card>
          <Card className="cr-platform-info-card"><h3>Writes</h3><p>CSRF header required for mutations; client role checks are UX only.</p></Card>
        </div>
      </section>

      <section id="cost" className="platform-section cr-platform-section" data-cr-section="cost" aria-labelledby="cost-title">
        <span className="eyebrow">06 · COST-CONSCIOUS DESIGN</span>
        <h2 id="cost-title">Small, self-hosted and auditable.</h2>
        <p>Variable fonts are self-hosted, illustrations are SVG/CSS, and no external analytics or CDN is loaded. Route chunks keep initial JavaScript bounded.</p>
        <div className="cr-platform-grid">
          <Card className="cr-platform-info-card"><h3>Assets</h3><p>Local fonts and in-repo SVGs; no CDN requests.</p></Card>
          <Card className="cr-platform-info-card"><h3>Delivery</h3><p>Lazy route chunks keep the marketing shell small.</p></Card>
          <Card className="cr-platform-info-card"><h3>Cloud</h3><p>Terraform source is statically validated; nothing is provisioned.</p></Card>
        </div>
      </section>

      <section id="cta" className="platform-section cr-platform-section cr-platform-cta" data-cr-section="cta" aria-labelledby="platform-cta-title">
        <span className="eyebrow">KEEP EXPLORING</span>
        <h2 id="platform-cta-title">See the live catalog.</h2>
        <p>Browse real API-backed products in the local demo, or read the recovery status without operational claims.</p>
        <div className="cluster"><Link className="button button-primary button-md" to="/catalog">Shop the demo</Link><Link className="button button-secondary button-md" to="/recovery">Recovery status</Link></div>
      </section>
    </div>
  </div>
}
