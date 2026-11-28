import { Badge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'

export function RecoveryPage() {
  return <div className="page-content info-page">
    <span className="eyebrow">RECOVERY PLANNING</span>
    <h1>Recovery planning</h1>
    <p className="page-lead">Recovery objectives and runbooks are being defined. This page separates demonstrated local behaviour from work that remains open.</p>
    <div className="cluster">
      <Badge tone="warning">RTO not measured</Badge>
      <Badge tone="warning">RPO not measured</Badge>
      <Badge tone="neutral">Illustrative simulation</Badge>
    </div>
    <section className="info-grid" aria-label="Recovery status">
      <Card><h2>Demonstrated locally</h2><ul><li>Compose-based startup and health checks</li><li>Session and CSRF failure handling in the UI</li><li>Scoped loading, empty and retry states</li></ul></Card>
      <Card><h2>Still in progress</h2><ul><li>Automated failover and restore drills</li><li>Backup verification and restore timing</li><li>Measured recovery point and recovery time objectives</li></ul></Card>
    </section>
    <p className="planned-banner">No simulated operational data is presented as a measured result. Any diagrams or timelines in the showcase are labelled illustrative simulations.</p>
  </div>
}
