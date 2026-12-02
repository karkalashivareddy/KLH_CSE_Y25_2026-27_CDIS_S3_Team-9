/**
 * Single source of truth for public status copy.
 *
 * Derived from README.md:100-105 and the phase reports. This is a snapshot,
 * not live CI telemetry; the hosted CI badge remains the source of truth.
 */
export const PROJECT_STATUS = {
  implemented: 'Phases 1–7 implemented',
  inProgress: 'Phases 9–10 in progress',
  implementedDetail: 'Phases 1–7 are implemented and validated (README).',
  cloud: 'No cloud resources are deployed',
  cloudShort: 'No cloud resources deployed',
  aws: 'No AWS resources deployed',
  payments: 'Payments are simulated',
  recovery: 'RTO/RPO not measured',
  local: 'Local demo · no cloud telemetry',
  environment: 'LOCAL DEMO · NO CLOUD',
  footerSummary:
    'Phases 1–7 implemented; 9–10 in progress. Cloud provisioning is out of scope. Payments are simulated. RTO/RPO not measured.',
  overviewSummary:
    'Phases 1–7 implemented. Phases 9–10 in progress. Cloud provisioning is out of scope. Payments are simulated. RTO/RPO not measured.',
} as const
