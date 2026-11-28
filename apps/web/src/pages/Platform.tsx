import { lazy, Suspense } from 'react'

const PlatformShowcase = lazy(() => import('../components/showcase/PlatformShowcase').then((module) => ({ default: module.PlatformShowcase })))

/** Thin route entry; the deep-dive showcase is a separate lazy chunk. */
export function PlatformPage() {
  return <Suspense fallback={<div className="page-content route-loading"><span className="eyebrow">LOADING PLATFORM</span><h1>Loading deep dive…</h1><div className="skeleton" aria-hidden="true" /></div>}>
    <PlatformShowcase />
  </Suspense>
}

export default PlatformPage
