import { PROJECT_STATUS } from '../../content/projectStatus'
import type { ApiHealthStatus } from '../../hooks/useApiHealthStatus'
import { VisualFrame } from './Effects'

/** In-repo SVG only. Each visual has a visible honesty label and a text alternative. */

export function ResilienceMap() {
  return <VisualFrame label="Illustrative simulation" title="Resilience loop: plan, build, verify, observe and recover" note="delivery loop, not live telemetry">
    <svg width="640" height="300" viewBox="0 0 640 300" role="presentation" focusable="false">
      <circle className="cr-visual-map-ring" cx="320" cy="150" r="108" />
      <circle className="cr-visual-map-core" cx="320" cy="150" r="42" />
      <text className="cr-visual-map-core-text" x="320" y="156" textAnchor="middle">CR</text>
      <g className="cr-visual-map-node">
        <circle cx="320" cy="42" r="26" /><text x="320" y="47" textAnchor="middle">Plan</text>
      </g>
      <g className="cr-visual-map-node">
        <circle cx="424" cy="112" r="26" /><text x="424" y="117" textAnchor="middle">Build</text>
      </g>
      <g className="cr-visual-map-node">
        <circle cx="386" cy="238" r="26" /><text x="386" y="243" textAnchor="middle">Verify</text>
      </g>
      <g className="cr-visual-map-node">
        <circle cx="254" cy="238" r="26" /><text x="254" y="243" textAnchor="middle">Observe</text>
      </g>
      <g className="cr-visual-map-node">
        <circle cx="216" cy="112" r="26" /><text x="216" y="117" textAnchor="middle">Recover</text>
      </g>
    </svg>
  </VisualFrame>
}

export function EcgLine() {
  return <VisualFrame label="Illustrative simulation" title="Heartbeat line representing local health checks" note="no cloud telemetry" className="cr-visual-ecg-frame">
    <svg width="640" height="120" viewBox="0 0 640 120" role="presentation" focusable="false">
      <line className="cr-visual-ecg-baseline" x1="0" y1="60" x2="640" y2="60" />
      <path className="cr-visual-ecg-path" d="M0 60 H120 L138 60 L150 34 L164 86 L178 60 H300 L316 60 L328 28 L342 90 L356 60 H480 L496 60 L508 40 L522 78 L536 60 H640" />
    </svg>
  </VisualFrame>
}

export function ArchitectureDiagram() {
  return <VisualFrame label="Illustrative simulation" title="Browser talks to the local API, which writes PostgreSQL and publishes through an outbox to RabbitMQ; Redis stores sessions" note="runtime topology from repository docs">
    <svg width="700" height="280" viewBox="0 0 700 280" role="presentation" focusable="false">
      <g className="cr-visual-node">
        <rect x="18" y="104" width="126" height="68" rx="12" /><text x="81" y="143" textAnchor="middle">Browser</text>
      </g>
      <path className="cr-visual-arrow" d="M150 138 H206" />
      <g className="cr-visual-node">
        <rect x="212" y="94" width="140" height="88" rx="12" /><text x="282" y="132" textAnchor="middle">Spring API</text><text className="cr-visual-sub" x="282" y="154" textAnchor="middle">sessions · CSRF</text>
      </g>
      <path className="cr-visual-arrow" d="M358 120 H420" />
      <path className="cr-visual-arrow" d="M358 158 H420" />
      <g className="cr-visual-node">
        <rect x="426" y="78" width="160" height="70" rx="12" /><text x="506" y="118" textAnchor="middle">PostgreSQL</text>
      </g>
      <g className="cr-visual-node">
        <rect x="426" y="148" width="160" height="70" rx="12" /><text x="506" y="188" textAnchor="middle">Outbox</text>
      </g>
      <path className="cr-visual-arrow" d="M592 183 H628" />
      <g className="cr-visual-node">
        <rect x="532" y="232" width="150" height="36" rx="10" /><text x="607" y="256" textAnchor="middle">RabbitMQ</text>
      </g>
      <g className="cr-visual-node cr-visual-node--quiet">
        <rect x="212" y="222" width="176" height="46" rx="10" /><text x="300" y="251" textAnchor="middle">Redis · sessions only</text>
      </g>
    </svg>
  </VisualFrame>
}

export function FailureDrillDiagram() {
  return <VisualFrame label="Illustrative simulation" title="Failure drill compares a healthy path with a local dependency failure that stays inside the demo" note="synthetic local scenario; no production drill">
    <svg width="700" height="220" viewBox="0 0 700 220" role="presentation" focusable="false">
      <text className="cr-visual-column-title" x="20" y="30">Healthy path</text>
      <text className="cr-visual-column-title" x="370" y="30">Injected failure</text>
      <g className="cr-visual-node">
        <rect x="20" y="54" width="170" height="58" rx="10" /><text x="105" y="89" textAnchor="middle">Checkout</text>
      </g>
      <path className="cr-visual-arrow" d="M196 83 H250" />
      <g className="cr-visual-node">
        <rect x="256" y="54" width="174" height="58" rx="10" /><text x="343" y="89" textAnchor="middle">Order + history</text>
      </g>
      <g className="cr-visual-node cr-visual-node--alert">
        <rect x="370" y="54" width="170" height="58" rx="10" /><text x="455" y="89" textAnchor="middle">Stock unavailable</text>
      </g>
      <path className="cr-visual-arrow cr-visual-arrow--alert" d="M546 83 H600" />
      <g className="cr-visual-node cr-visual-node--quiet">
        <rect x="606" y="54" width="76" height="58" rx="10" /><text x="644" y="89" textAnchor="middle">UI state</text>
      </g>
      <text className="cr-visual-sub" x="20" y="160">Order written with an idempotency key.</text>
      <text className="cr-visual-sub" x="370" y="160">Failure surfaces in the interface; no real payment.</text>
      <text className="cr-visual-sub" x="20" y="190">Measured RTO/RPO: not available.</text>
    </svg>
  </VisualFrame>
}

export function ObservabilityPreview() {
  return <VisualFrame label="Sample data" title="Sample request trace preview, not connected to live telemetry" note="the only live data on this page is GET /api/v1/health" className="cr-visual-observability">
    <svg width="700" height="220" viewBox="0 0 700 220" role="presentation" focusable="false">
      <line className="cr-visual-chart-axis" x1="40" y1="180" x2="670" y2="180" />
      <line className="cr-visual-chart-axis" x1="40" y1="30" x2="40" y2="180" />
      <path className="cr-visual-chart-line" d="M40 150 L120 130 L200 142 L280 88 L360 110 L440 64 L520 96 L600 52 L670 70" />
      {[150, 130, 142, 88, 110, 64, 96, 52, 70].map((y, index) => (
        <circle key={index} className="cr-visual-chart-dot" cx={40 + index * 78} cy={y} r="4" />
      ))}
      <text className="cr-visual-sub" x="40" y="205">Sample request duration trace — illustrative values only</text>
    </svg>
  </VisualFrame>
}

export function CiTimeline() {
  return <VisualFrame label="Illustrative simulation" title="Phase timeline sourced from README, not a live CI badge" note="live CI badge remains the source of truth">
    <ol className="cr-visual-timeline">
      <li><span className="cr-visual-timeline-dot cr-visual-timeline-dot--done" aria-hidden="true" /><strong>{PROJECT_STATUS.implemented}</strong><span>Implemented and validated</span></li>
      <li><span className="cr-visual-timeline-dot cr-visual-timeline-dot--live" aria-hidden="true" /><strong>Local checks</strong><span>Lint, typecheck, Vitest, build</span></li>
      <li><span className="cr-visual-timeline-dot cr-visual-timeline-dot--open" aria-hidden="true" /><strong>{PROJECT_STATUS.inProgress}</strong><span>In progress · {PROJECT_STATUS.recovery}</span></li>
    </ol>
  </VisualFrame>
}

/**
 * Current topology, not a cloud diagram: solid arrows are synchronous calls,
 * dashed arrows are asynchronous outbox publication. The live indicator reads
 * only GET /api/v1/health; every other element is documented design.
 */
export function TopologyDiagram({ status }: { status: ApiHealthStatus }) {
  const liveStatus = status.state === 'ready'
    ? `Local API status: ${status.health?.status ?? 'unknown'}`
    : status.state === 'error'
      ? 'Local API status: unreachable'
      : 'Local API status: checking…'

  return <div className="cr-visual-topology">
    <VisualFrame
      label="Illustrative simulation"
      title="Current topology: the browser makes synchronous requests to the Spring API, which writes PostgreSQL and an outbox record; the outbox publishes asynchronously to RabbitMQ and Redis holds sessions only"
      note="documented design; PostgreSQL is current, MongoDB is a planned migration"
    >
      <svg width="700" height="230" viewBox="0 0 700 230" role="presentation" focusable="false">
        <defs>
          <marker id="cr-topo-arrowhead" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path className="cr-topo-marker" d="M0 0 L8 4 L0 8 Z" />
          </marker>
        </defs>
        <text className="cr-topo-label cr-topo-label--sync" x="20" y="24">SOLID = SYNCHRONOUS</text>
        <text className="cr-topo-label cr-topo-label--async" x="470" y="24">DASHED = ASYNCHRONOUS OUTBOX</text>
        <g className="cr-topo-node"><rect x="18" y="76" width="124" height="62" rx="12" /><text x="80" y="113" textAnchor="middle">Browser</text></g>
        <path className="cr-topo-arrow-sync" d="M146 107 H176" />
        <g className="cr-topo-node"><rect x="182" y="70" width="152" height="74" rx="12" /><text x="258" y="104" textAnchor="middle">Spring API</text><text className="cr-topo-sub" x="258" y="126" textAnchor="middle">sessions · CSRF</text></g>
        <path className="cr-topo-arrow-sync" d="M338 94 H376" />
        <path className="cr-topo-arrow-async" d="M338 126 H376" />
        <g className="cr-topo-node"><rect x="382" y="56" width="150" height="62" rx="12" /><text x="457" y="94" textAnchor="middle">PostgreSQL</text></g>
        <g className="cr-topo-node"><rect x="382" y="118" width="150" height="62" rx="12" /><text x="457" y="156" textAnchor="middle">Outbox</text></g>
        <path className="cr-topo-arrow-async" d="M536 149 H560" />
        <g className="cr-topo-node"><rect x="564" y="118" width="118" height="62" rx="12" /><text x="623" y="156" textAnchor="middle">RabbitMQ</text></g>
        <path className="cr-topo-arrow-quiet" d="M258 148 V180" />
        <g className="cr-topo-node cr-topo-node--quiet"><rect x="182" y="184" width="152" height="36" rx="10" /><text x="258" y="208" textAnchor="middle">Redis · sessions only</text></g>
      </svg>
    </VisualFrame>
    <p className="cr-topology-legend">Solid arrows: synchronous request/response. Dashed arrows: asynchronous outbox publication. PostgreSQL is the current source of truth; MongoDB is a planned migration, not live.</p>
    <p className="cr-topology-status" role="status" aria-live="polite">{liveStatus}</p>
  </div>
}

export function EventFlowDiagram() {
  return <VisualFrame label="Illustrative simulation" title="Order flow from cart validation through idempotent write, status history and simulated payment" note="payments are simulated">
    <svg width="700" height="180" viewBox="0 0 700 180" role="presentation" focusable="false">
      <g className="cr-visual-node"><rect x="6" y="56" width="140" height="62" rx="10" /><text x="76" y="93" textAnchor="middle">Validate cart</text></g>
      <path className="cr-visual-arrow" d="M152 87 H182" />
      <g className="cr-visual-node"><rect x="188" y="56" width="140" height="62" rx="10" /><text x="258" y="93" textAnchor="middle">Write order</text></g>
      <path className="cr-visual-arrow" d="M334 87 H364" />
      <g className="cr-visual-node"><rect x="370" y="56" width="140" height="62" rx="10" /><text x="440" y="93" textAnchor="middle">Status history</text></g>
      <path className="cr-visual-arrow" d="M516 87 H546" />
      <g className="cr-visual-node cr-visual-node--quiet"><rect x="552" y="56" width="142" height="62" rx="10" /><text x="623" y="93" textAnchor="middle">Simulated payment</text></g>
      <text className="cr-visual-sub" x="6" y="150">Outbox publication and idempotent consumers are documented in the repository.</text>
    </svg>
  </VisualFrame>
}
