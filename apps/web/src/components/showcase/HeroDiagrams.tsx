import type { ApiHealthStatus } from '../../hooks/useApiHealthStatus'
import { VisualFrame } from './Effects'

/** LCP-critical topology illustrations kept in the initial hero chunk. */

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
      note="PostgreSQL is the authoritative application database"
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
    <p className="cr-topology-legend">Solid arrows: synchronous request/response. Dashed arrows: asynchronous outbox publication. PostgreSQL is the sole authoritative persistence layer for application data.</p>
    <p className="cr-topology-status" role="status" aria-live="polite">{liveStatus}</p>
  </div>
}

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
