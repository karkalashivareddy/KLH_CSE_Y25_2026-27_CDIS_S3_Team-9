import {
  Activity,
  Database,
  GitBranch,
  Network,
  ShieldCheck,
  Workflow,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { getApiHealth, type ApiHealth } from '../../api'
import { useAnimatedCount } from '../../hooks/useAnimatedCount'
import { useLenis } from '../../hooks/useLenis'
import { Button } from '../ui/Button'
import {
  ArchitectureDiagram,
  CiTimeline,
  EcgLine,
  FailureDrillDiagram,
  ObservabilityPreview,
  ResilienceMap,
} from './Diagrams'
import {
  Aurora,
  CursorGlow,
  GlowPulse,
  GridBackdrop,
  ImageReveal,
  MagneticLink,
  Marquee,
  Noise,
  ParallaxField,
  ScrollProgressLine,
  ShimmerLine,
  Spotlight,
  TextReveal,
  TiltCard,
} from './Effects'
import { OrderStory } from './OrderStory'

const stack = ['React', 'Spring Boot', 'PostgreSQL', 'RabbitMQ', 'Redis', 'TypeScript', 'Vitest', 'Nginx']

const capabilities = [
  { icon: ShieldCheck, title: 'Security posture', body: 'Server-managed sessions, backend authorization and CSRF-protected writes. Client role checks are presentation only.' },
  { icon: Network, title: 'Runtime topology', body: 'A modular monolith with an outbox, idempotent consumers and Redis reserved for shared sessions.' },
  { icon: Activity, title: 'Honest observability', body: 'GET /api/v1/health is the only live signal shown. Every other preview is explicitly labelled.' },
  { icon: Workflow, title: 'Event flow', body: 'Checkout records business state and status history with a deterministic, auditable path.' },
  { icon: Database, title: 'Durable state', body: 'PostgreSQL owns orders, inventory and carts; no browser storage holds a token or session ID.' },
  { icon: GitBranch, title: 'Validated delivery', body: 'Lint, typecheck, Vitest and the production build run locally and in hosted CI.' },
]

function SectionHeading({ eyebrow, title, note, id }: { eyebrow: string; title: string; note?: string; id: string }) {
  return <div className="cr-visual-section-head">
    <span className="eyebrow">{eyebrow}</span>
    <h2 id={id}>{title}</h2>
    {note ? <p>{note}</p> : null}
    <span className="cr-visual-label">Illustrative simulation</span>
  </div>
}

function Stat({ label, value, detail, testId }: { label: string; value: number; detail: string; testId: string }) {
  return <article className="cr-visual-stat" data-cr-stat={testId}>
    <strong>{value}</strong>
    <h3>{label}</h3>
    <p>{detail}</p>
  </article>
}

function CountedStat({ label, target, detail, testId }: { label: string; target: number; detail: string; testId: string }) {
  const value = useAnimatedCount(target)
  return <Stat label={label} value={value} detail={detail} testId={testId} />
}

type HealthResult = { attempt: number; state: 'loading' | 'ready' | 'error'; health: ApiHealth | null }

function HealthStatus() {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<HealthResult>({ attempt: 0, state: 'loading', health: null })

  useEffect(() => {
    let active = true
    getApiHealth()
      .then((health) => {
        if (active) setResult({ attempt, state: 'ready', health })
      })
      .catch(() => {
        if (active) setResult({ attempt, state: 'error', health: null })
      })
    return () => { active = false }
  }, [attempt])

  const current: HealthResult = result.attempt === attempt
    ? result
    : { attempt, state: 'loading', health: null }
  const message = current.state === 'loading'
    ? 'Checking local API…'
    : current.state === 'error' ? 'API is not reachable' : `Health endpoint: ${current.health?.status ?? 'unknown'}`

  return <div className="cr-visual-health glass">
    <GlowPulse className={current.state === 'error' ? 'cr-visual-glow-pulse--error' : undefined} />
    <div>
      <span className="eyebrow">LIVE CONNECTIVITY</span>
      <p role="status" aria-live="polite">{message}</p>
      <small>{current.state === 'error' ? 'The offline banner offers another retry.' : 'Real request to the local application only.'}</small>
    </div>
    {current.state === 'loading' ? <ShimmerLine /> : null}
    {current.state === 'error' ? <Button variant="ghost" size="sm" onClick={() => setAttempt((value) => value + 1)}>Retry health check</Button> : null}
  </div>
}

function Hero() {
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
        <MagneticLink className="button button-primary button-lg" to="/catalog">Shop the demo</MagneticLink>
        <Link className="button button-secondary button-lg" to="/platform">Explore the platform</Link>
      </div>
      <HealthStatus />
    </div>
    <div className="cr-visual-hero-art">
      <CursorGlow />
      <ResilienceMap />
      <EcgLine />
    </div>
  </section>
}

function Bento({ icon: Icon, title, body }: { icon: typeof ShieldCheck; title: string; body: ReactNode }) {
  return <TiltCard className="cr-visual-bento-card glass gradient-border">
    <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
    <h3>{title}</h3>
    <p>{body}</p>
  </TiltCard>
}

export function OverviewShowcase() {
  useLenis()

  return <div className="cr-visual-landing">
    <ScrollProgressLine />

    <Hero />

    <section className="cr-visual-marquee-section" data-cr-section="tech-marquee" aria-label="Technology stack marquee">
      <span className="cr-visual-label">Illustrative simulation</span>
      <Marquee items={stack} label="Technologies used in this repository" />
    </section>

    <section className="cr-visual-section" data-cr-section="capabilities" aria-labelledby="capabilities-title">
      <SectionHeading id="capabilities-title" eyebrow="CAPABILITIES" title="Built to be inspected, not just admired." note="Each card maps to implemented repository work." />
      <div className="cr-visual-bento">
        {capabilities.map((item) => <Bento key={item.title} {...item} />)}
      </div>
    </section>

    <section className="cr-visual-section" data-cr-section="architecture-drill" aria-labelledby="architecture-drill-title">
      <SectionHeading id="architecture-drill-title" eyebrow="ARCHITECTURE + FAILURE DRILL" title="Find the seam before the failure does." note="Topology and drill are in-repo SVG/CSS, not cloud telemetry." />
      <div className="cr-visual-diagram-pair">
        <ImageReveal><ArchitectureDiagram /></ImageReveal>
        <ImageReveal><FailureDrillDiagram /></ImageReveal>
      </div>
    </section>

    <OrderStory />

    <section className="cr-visual-section" data-cr-section="stats" aria-labelledby="stats-title">
      <SectionHeading id="stats-title" eyebrow="VERIFIED STATS" title="Counts with a source, not a growth chart." note="Values come from README and the repository; nothing here is live telemetry." />
      <p className="cr-visual-status-line">Phases 1–8 implemented. Phases 9–10 in progress. No AWS resources deployed. Payments are simulated. RTO/RPO not measured.</p>
      <p className="cr-visual-status-line">Cloud providers: <strong>Not connected</strong>. Terraform source is statically validated only.</p>
      <div className="cr-visual-stats">
        <CountedStat label="Phases implemented" target={8} detail="Phases 1–8 are implemented and validated (README)." testId="phases" />
        <CountedStat label="AWS resources deployed" target={0} detail="Terraform is statically validated; nothing is provisioned." testId="cloud" />
        <CountedStat label="Contributors named" target={3} detail="Team roster from README." testId="team" />
        <CountedStat label="Recovery measures open" target={2} detail="RTO and RPO remain unmeasured." testId="recovery" />
      </div>
    </section>

    <section className="cr-visual-section" data-cr-section="observability" aria-labelledby="observability-title">
      <SectionHeading id="observability-title" eyebrow="OBSERVABILITY PREVIEW" title="A preview is a preview, never a live metric." note="Only the health card above reads the local API." />
      <ObservabilityPreview />
    </section>

    <section className="cr-visual-section" data-cr-section="ci-timeline" aria-labelledby="ci-title">
      <SectionHeading id="ci-title" eyebrow="CI + STATUS TIMELINE" title="Where the work actually stands." note="The hosted CI badge remains the source of truth for the current commit." />
      <CiTimeline />
    </section>

    <section className="cr-visual-section cr-visual-team" data-cr-section="team" aria-labelledby="team-title">
      <span className="eyebrow">TEAM</span>
      <h2 id="team-title">CloudResilience · Team 9</h2>
      <ul>
        <li><strong>Karkala Shiva Reddy</strong><span>Architecture, cloud, Terraform, DevSecOps, CI/CD, resilience, integration</span></li>
        <li><strong>Harivikash Katta</strong><span>Backend, APIs, data, distributed systems, backend testing</span></li>
        <li><strong>Kari Prudhi Sai</strong><span>Frontend, dashboard, observability UI, E2E, documentation support</span></li>
      </ul>
    </section>

    <section className="cr-visual-final-cta" data-cr-section="final-cta" aria-labelledby="final-cta-title">
      <Aurora className="cr-visual-aurora--subtle" />
      <span className="eyebrow">KEEP EXPLORING</span>
      <h2 id="final-cta-title">Inspect the decisions behind the demo.</h2>
      <p>Read the platform deep dive or the honest recovery status. No cloud account is connected in this phase.</p>
      <div className="cluster">
        <Link className="button button-secondary button-md" to="/platform">Explore the platform</Link>
        <Link className="button button-ghost button-md" to="/recovery">Recovery status</Link>
      </div>
    </section>

    <footer className="cr-visual-footer">CloudResilience · Team 9 <span>Local foundation · no cloud telemetry</span></footer>
  </div>
}
