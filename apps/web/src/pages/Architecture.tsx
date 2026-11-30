import { Link } from 'react-router-dom'
import { Badge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'
import { PROJECT_STATUS } from '../content/projectStatus'

export function ArchitecturePage() {
  return <div className="page-content info-page">
    <span className="eyebrow">SYSTEM ARCHITECTURE</span>
    <h1>Architecture</h1>
    <p className="page-lead">The CloudResilience workspace demonstrates secure, event-driven commerce patterns with a local API. It is an engineering demo, not a deployed cloud environment.</p>
    <div className="cluster">
      <Badge tone="success">{PROJECT_STATUS.implemented}</Badge>
      <Badge tone="warning">{PROJECT_STATUS.inProgress}</Badge>
      <Badge tone="neutral">{PROJECT_STATUS.cloud}</Badge>
    </div>
    <section className="info-grid" aria-label="Architecture summary">
      <Card><span className="status-icon teal" aria-hidden="true">API</span><h2>Application boundary</h2><p>React SPA, server-side sessions, CSRF-protected writes and backend authorization. Frontend role checks are UX only.</p></Card>
      <Card><span className="status-icon blue" aria-hidden="true">DB</span><h2>Durable state</h2><p>PostgreSQL owns business data and carts; Redis stores shared HTTP sessions in the local Compose stack.</p></Card>
      <Card><span className="status-icon violet" aria-hidden="true">EVT</span><h2>Event-driven design</h2><p>Order and outbox patterns are documented in the repository. No queue consumer is running in this demo.</p></Card>
    </section>
    <section className="info-grid cr-data-architecture" aria-label="Current and planned data architecture">
      <Card>
        <h2>Current data architecture</h2>
        <p>PostgreSQL is the current source of truth for users, catalog, carts, orders, payments and the transactional outbox. Redis holds shared HTTP sessions only. Every authoritative read and write is served by the local Spring API.</p>
      </Card>
      <Card>
        <h2>Planned migration — not live</h2>
        <p>MongoDB is a planned, gated migration documented in <code>docs/migration/01-mongodb-migration-plan.md</code>. No MongoDB dependency, collection or cutover exists, and no migration work is authorized by this page.</p>
      </Card>
    </section>
    <p className="planned-banner">Detailed diagrams and decisions are maintained in <code>docs/03-architecture/SYSTEM_ARCHITECTURE.md</code>. No AWS resources are deployed and no availability claim is made.</p>
    <div className="cluster"><Link className="button button-primary button-md" to="/platform">Explore the platform deep dive</Link><Link className="button button-secondary button-md" to="/recovery">Review recovery status</Link></div>
  </div>
}
