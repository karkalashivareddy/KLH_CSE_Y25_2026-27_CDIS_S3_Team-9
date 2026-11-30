/**
 * Typed snapshot of recovery evidence. This is documentation data, not live
 * telemetry. Every row points at a repository path so public copy can be
 * checked against the source instead of being invented.
 */

export type RecoveryState = 'demonstrated' | 'in-progress' | 'not-measured'

export type RecoveryItem = {
  id: string
  state: RecoveryState
  title: string
  detail: string
  evidencePath: string
}

export type RecoveryObjective = {
  id: 'rto' | 'rpo'
  label: string
  status: string
  evidencePath: string
}

export const RECOVERY_STATUS: {
  readonly lead: string
  readonly objectives: readonly RecoveryObjective[]
  readonly items: readonly RecoveryItem[]
  readonly honestyNote: string
} = {
  lead: 'Recovery objectives and runbooks are being defined. This page separates demonstrated local behaviour from work that remains open.',
  objectives: [
    {
      id: 'rto',
      label: 'RTO not measured',
      status: 'No failover timestamp has been established.',
      evidencePath: 'docs/12-disaster-recovery/FINAL_RECOVERY_SUMMARY.md',
    },
    {
      id: 'rpo',
      label: 'RPO not measured',
      status: 'No data-loss window has been established.',
      evidencePath: 'docs/12-disaster-recovery/FINAL_RECOVERY_SUMMARY.md',
    },
  ],
  items: [
    {
      id: 'compose-health',
      state: 'demonstrated',
      title: 'Compose startup and health checks',
      detail: 'Local containers expose health endpoints and the overview reads only the local API health response.',
      evidencePath: 'compose.yaml',
    },
    {
      id: 'synthetic-restore',
      state: 'demonstrated',
      title: 'Synthetic catalog and inventory restore',
      detail: 'An isolated database restore was documented with checksum and inventory-invariant checks. It is a drill, not a measured objective.',
      evidencePath: 'docs/12-disaster-recovery/FINAL_RECOVERY_SUMMARY.md',
    },
    {
      id: 'ui-failure-states',
      state: 'demonstrated',
      title: 'Scoped UI failure states',
      detail: 'Loading, empty, error and retry states are exercised with mocked API failures.',
      evidencePath: 'apps/web/e2e/resilience.spec.ts',
    },
    {
      id: 'failover-drills',
      state: 'in-progress',
      title: 'Automated failover and restore drills',
      detail: 'Dependency-failure and restart drills are specified but not completed or timed.',
      evidencePath: 'docs/07-disaster-recovery/RECOVERY_RUNBOOK.md',
    },
    {
      id: 'backup-verification',
      state: 'in-progress',
      title: 'Backup verification and restore timing',
      detail: 'Backup and archive procedures exist; repeatable timing evidence does not.',
      evidencePath: 'docs/03-architecture/DISASTER_RECOVERY_ARCHITECTURE.md',
    },
    {
      id: 'outbox-drill',
      state: 'in-progress',
      title: 'Outbox replay and dead-letter reconciliation',
      detail: 'A replay drill with audited reconciliation evidence is still open.',
      evidencePath: 'docs/12-disaster-recovery/FINAL_RECOVERY_SUMMARY.md',
    },
  ],
  honestyNote: 'No simulated operational data is presented as a measured result. Any diagrams or timelines in the showcase are labelled illustrative simulations.',
}
