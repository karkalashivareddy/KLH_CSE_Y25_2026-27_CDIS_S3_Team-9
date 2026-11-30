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
    <p className="planned-banner">Detailed diagrams and decisions are maintained in <code>docs/03-architecture/SYSTEM_ARCHITECTURE.md</code>. No AWS resources are deployed and no availability claim is made.</p>
    <div className="cluster"><Link className="button button-primary button-md" to="/platform">Explore the platform deep dive</Link><Link className="button button-secondary button-md" to="/recovery">Review recovery status</Link></div>
  </div>
}
