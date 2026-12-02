import { lazy, Suspense, useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import '../../styles/showcase.css'
import '../../styles/visuals.css'
import { useApiHealthStatus, type ApiHealthStatus } from '../../hooks/useApiHealthStatus'
import { useDeferredGate } from '../../hooks/useDeferredGate'
import { useLenis } from '../../hooks/useLenis'
import { Button } from '../ui/Button'
import {
  Aurora,
  CursorGlow,
  GlowPulse,
  GridBackdrop,
  Noise,
  ParallaxField,
  ScrollProgressLine,
  ShimmerLine,
  Spotlight,
  TextReveal,
} from './Effects'
import { EcgLine, ResilienceMap, TopologyDiagram } from './HeroDiagrams'

const OverviewBelowFold = lazy(() => import('./OverviewBelowFold').then((module) => ({ default: module.OverviewBelowFold })))

function HealthStatus({ status }: { status: ApiHealthStatus }) {
  const message = status.state === 'loading'
    ? 'Checking local API…'
    : status.state === 'error' ? 'API is not reachable' : `Health endpoint: ${status.health?.status ?? 'unknown'}`

  return <div className="cr-visual-health glass">
    <GlowPulse className={status.state === 'error' ? 'cr-visual-glow-pulse--error' : undefined} />
    <div>
      <span className="eyebrow">LIVE CONNECTIVITY</span>
      <p role="status" aria-live="polite">{message}</p>
      <small>{status.state === 'error' ? 'The offline banner offers another retry.' : 'Real request to the local application only.'}</small>
    </div>
    {status.state === 'loading' ? <ShimmerLine /> : null}
    {status.state === 'error' ? <Button variant="ghost" size="sm" onClick={status.retry}>Retry health check</Button> : null}
  </div>
}

function Hero() {
  const apiStatus = useApiHealthStatus()
  return <section className="cr-visual-hero" data-cr-section="hero" aria-labelledby="landing-title">
    <Aurora />
    <GridBackdrop />
    <Noise />
    <ParallaxField />
    <Spotlight />
    <div className="cr-visual-hero-copy">
      <span className="eyebrow">ENGINEERING WORKSPACE</span>
      <h1 id="landing-title">
        <TextReveal>Build resilience</TextReveal>{' '}
        <br />
        <TextReveal className="gradient-text">by design.</TextReveal>
      </h1>
      <p className="cr-visual-hero-lead">A secure, cost-conscious foundation for exploring cloud-native commerce and disaster recovery. Real application connectivity only; no cloud telemetry is shown.</p>
      <div className="cluster">
        <Link className="button button-primary button-lg cr-visual-magnetic" to="/catalog">Shop the demo</Link>
        <Link className="button button-secondary button-lg" to="/platform">Explore the platform</Link>
      </div>
      <HealthStatus status={apiStatus} />
    </div>
    <div className="cr-visual-hero-art">
      <CursorGlow />
      <TopologyDiagram status={apiStatus} />
      <ResilienceMap />
      <EcgLine />
    </div>
  </section>
}

export function OverviewShowcase() {
  const [gsapReady, setGsapReady] = useState(false)
  const onOrderStoryNear = useCallback(() => setGsapReady(true), [])
  useLenis(gsapReady)
  const [sentinelRef, activated, visible] = useDeferredGate<HTMLSpanElement>()

  return <div className="cr-visual-landing">
    <ScrollProgressLine />

    <Hero />

    <div
      className="cr-visual-deferred-gate"
      data-cr-deferred={activated ? 'active' : 'pending'}
      data-cr-animations={visible ? 'active' : 'idle'}
      aria-hidden={activated ? undefined : true}
    >
      <span ref={sentinelRef} className="cr-visual-sentinel" aria-hidden="true" />
      {activated
        ? <Suspense fallback={<div className="cr-visual-deferred-placeholder" aria-hidden="true" />}><OverviewBelowFold onOrderStoryNear={onOrderStoryNear} /></Suspense>
        : <div className="cr-visual-deferred-placeholder" aria-hidden="true" />}
    </div>
  </div>
}
