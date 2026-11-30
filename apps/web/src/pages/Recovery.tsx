import { RECOVERY_STATUS, type RecoveryItem } from '../content/recoveryStatus'
import { Badge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'

function RecoveryList({ title, items }: { title: string; items: readonly RecoveryItem[] }) {
  return <Card>
    <h2>{title}</h2>
    <ul className="cr-recovery-list">
      {items.map((item) => <li key={item.id}>
        <strong>{item.title}</strong>
        <span>{item.detail}</span>
        <code>{item.evidencePath}</code>
      </li>)}
    </ul>
  </Card>
}

export function RecoveryPage() {
  const demonstrated = RECOVERY_STATUS.items.filter((item) => item.state === 'demonstrated')
  const inProgress = RECOVERY_STATUS.items.filter((item) => item.state === 'in-progress')

  return <div className="page-content info-page cr-recovery-page">
    <span className="eyebrow">RECOVERY PLANNING</span>
    <h1>Recovery planning</h1>
    <p className="page-lead">{RECOVERY_STATUS.lead}</p>
    <div className="cluster">
      {RECOVERY_STATUS.objectives.map((objective) => <Badge key={objective.id} tone="warning">{objective.label}</Badge>)}
      <Badge tone="neutral">Illustrative simulation</Badge>
    </div>
    <section className="cr-recovery-objectives" aria-label="Recovery objectives">
      {RECOVERY_STATUS.objectives.map((objective) => <p key={objective.id}>
        <strong>{objective.id.toUpperCase()} — NOT MEASURED</strong>
        <span>{objective.status}</span>
        <code>{objective.evidencePath}</code>
      </p>)}
    </section>
    <section className="info-grid" aria-label="Recovery status">
      <RecoveryList title="Demonstrated locally" items={demonstrated} />
      <RecoveryList title="Still in progress" items={inProgress} />
    </section>
    <p className="planned-banner">{RECOVERY_STATUS.honestyNote}</p>
  </div>
}
