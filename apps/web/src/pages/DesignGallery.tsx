import { Link } from 'react-router-dom'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { MagneticLink, TiltCard } from '../components/showcase/DeferredEffects'
import {
  Aurora,
  GlowPulse,
  GridBackdrop,
  Noise,
  ShimmerLine,
  Spotlight,
  TextReveal,
  VisualFrame,
} from '../components/showcase/Effects'

const tokens = [
  { name: '--bg-void', key: 'bg-void' },
  { name: '--bg-base', key: 'bg-base' },
  { name: '--surface-1', key: 'surface-1' },
  { name: '--surface-2', key: 'surface-2' },
  { name: '--surface-3', key: 'surface-3' },
  { name: '--border', key: 'border' },
  { name: '--text', key: 'text' },
  { name: '--text-2', key: 'text-2' },
  { name: '--primary', key: 'primary' },
  { name: '--secondary', key: 'secondary' },
  { name: '--violet', key: 'violet' },
  { name: '--success', key: 'success' },
  { name: '--warning', key: 'warning' },
  { name: '--danger', key: 'danger' },
] as const

const typeScale = [
  { name: '--text-hero', key: 'hero' },
  { name: '--text-3xl', key: '3xl' },
  { name: '--text-2xl', key: '2xl' },
  { name: '--text-xl', key: 'xl' },
  { name: '--text-lg', key: 'lg' },
  { name: '--text-base', key: 'base' },
  { name: '--text-sm', key: 'sm' },
  { name: '--text-xs', key: 'xs' },
] as const

function DevGallery() {
  return <div className="cr-gallery-page">
    <div className="cr-gallery-banner" role="note">
      <strong>Development only</strong>
      <span>This gallery is not included in production builds.</span>
    </div>

    <header className="cr-gallery-header">
      <span className="eyebrow">DESIGN SYSTEM PROOF</span>
      <h1>Resilience Control Room gallery</h1>
      <p>Tokens, type, effects and primitive states for local review. No sample content here claims to be live data.</p>
      <Link className="button button-secondary button-md" to="/">Return to workspace</Link>
    </header>

    <section className="cr-gallery-section" aria-labelledby="gallery-tokens">
      <h2 id="gallery-tokens">Tokens</h2>
      <p>Values resolve from <code>src/styles/tokens.css</code> for the active theme.</p>
      <ul className="cr-gallery-swatches">
        {tokens.map(({ name, key }) => (
          <li key={name}>
            <span className={`cr-gallery-swatch cr-gallery-swatch--${key}`} aria-hidden="true" />
            <code>{name}</code>
          </li>
        ))}
      </ul>
    </section>

    <section className="cr-gallery-section" aria-labelledby="gallery-type">
      <h2 id="gallery-type">Type scale</h2>
      <div className="cr-gallery-type-list">
        {typeScale.map(({ name, key }) => (
          <p key={name} className={`cr-gallery-type cr-gallery-type--${key}`}><code>{name}</code> Resilience by design.</p>
        ))}
      </div>
    </section>

    <section className="cr-gallery-section" aria-labelledby="gallery-effects">
      <h2 id="gallery-effects">Effects</h2>
      <div className="cr-gallery-effects">
        <div className="cr-gallery-effect-tile glass"><Aurora /><span>Aurora</span></div>
        <div className="cr-gallery-effect-tile glass"><GridBackdrop /><span>Grid</span></div>
        <div className="cr-gallery-effect-tile glass"><Noise /><span>Noise</span></div>
        <div className="cr-gallery-effect-tile glass"><Spotlight /><span>Spotlight</span></div>
        <div className="cr-gallery-effect-tile glass"><GlowPulse /><span>Glow pulse</span></div>
        <div className="cr-gallery-effect-tile glass"><ShimmerLine /><span>Shimmer</span></div>
        <div className="cr-gallery-effect-tile glass"><TextReveal>Text reveal</TextReveal></div>
        <TiltCard className="cr-gallery-effect-tile glass"><span>Tilt</span></TiltCard>
        <div className="cr-gallery-effect-tile glass"><MagneticLink to="/platform">Magnetic link</MagneticLink></div>
        <VisualFrame label="Illustrative simulation" title="Gallery example of an illustrative visual frame" note="not a product claim">
          <svg width="260" height="90" viewBox="0 0 260 90" focusable="false"><circle cx="130" cy="45" r="32" /></svg>
        </VisualFrame>
      </div>
    </section>

    <section className="cr-gallery-section" aria-labelledby="gallery-primitives">
      <h2 id="gallery-primitives">Primitives and states</h2>
      <div className="cr-gallery-primitives">
        <div className="cr-gallery-primitive-group">
          <h3>Buttons</h3>
          <div className="cluster">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button disabled>Disabled</Button>
            <Button variant="primary" size="sm">Small</Button>
            <Button variant="primary" size="lg">Large</Button>
          </div>
        </div>
        <div className="cr-gallery-primitive-group">
          <h3>Badges</h3>
          <div className="cluster">
            <Badge tone="neutral">Neutral</Badge>
            <Badge tone="primary">Primary</Badge>
            <Badge tone="success">Success</Badge>
            <Badge tone="warning">Warning</Badge>
            <Badge tone="danger">Danger</Badge>
          </div>
        </div>
        <div className="cr-gallery-primitive-group">
          <h3>Card</h3>
          <Card><h3>Surface card</h3><p>Content stays readable in both themes.</p></Card>
        </div>
        <div className="cr-gallery-primitive-group">
          <h3>Form states</h3>
          <label htmlFor="gallery-input">Example field</label>
          <input id="gallery-input" type="text" placeholder="Default" />
          <small className="field-hint" id="gallery-hint">Persistent hints are part of the field label group.</small>
          <label htmlFor="gallery-error">Field with error</label>
          <input id="gallery-error" type="text" aria-invalid="true" aria-describedby="gallery-error-text" />
          <p className="form-error" id="gallery-error-text">Example error message.</p>
        </div>
      </div>
    </section>
  </div>
}

/** Dev-only route body. Returns null outside Vite dev mode. */
export function DesignGallery() {
  if (!import.meta.env.DEV) return null
  return <DevGallery />
}

export default DesignGallery
