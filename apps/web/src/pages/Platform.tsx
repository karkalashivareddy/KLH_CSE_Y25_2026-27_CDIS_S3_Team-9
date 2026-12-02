import { lazy, Suspense } from 'react'
import { PROJECT_STATUS } from '../content/projectStatus'
import { Badge } from '../components/ui/Badge'

const PlatformShowcase = lazy(() => import('../components/showcase/PlatformShowcase').then((module) => ({ default: module.PlatformShowcase })))

export function PlatformPage() {
  return <div className="platform-page cr-platform-page">
    <div className="page-content cr-platform-intro">
      <span className="eyebrow">PLATFORM DEEP DIVE</span>
      <h1>Design decisions, without the hand-waving.</h1>
      <p className="page-lead">A guided tour of the patterns in this repository. Diagrams are in-repo SVG/CSS, examples are labelled, and no live cloud telemetry is shown.</p>
      <div className="cluster"><Badge tone="success">{PROJECT_STATUS.implemented}</Badge><Badge tone="warning">{PROJECT_STATUS.inProgress}</Badge><Badge tone="neutral">{PROJECT_STATUS.cloudShort}</Badge></div>
    </div>
    <Suspense fallback={<div className="page-content route-loading"><p role="status">Loading platform details…</p><div className="skeleton" aria-hidden="true" /></div>}>
      <PlatformShowcase />
    </Suspense>
  </div>
}

export default PlatformPage
