import { useEffect, useRef } from 'react'
import { useDeferredGate } from '../../hooks/useDeferredGate'
import { useMotionGate } from '../../hooks/useMotionGate'
import { VisualFrame } from './Effects'

const steps = [
  { id: 'validate', title: 'Validate', detail: 'Cart and active stock are checked.' },
  { id: 'write', title: 'Write', detail: 'Order and outbox share one transaction.' },
  { id: 'history', title: 'Record', detail: 'Status history keeps the auditable path.' },
  { id: 'simulate', title: 'Simulate', detail: 'Payment result is simulated; no real charge.' },
]

/**
 * The only GSAP/ScrollTrigger use in the app: a desktop-only pinned order story.
 * GSAP is imported only when this section approaches, inside gsap.matchMedia,
 * and reverted on unmount. The text list is always available.
 */
export function OrderStory({ onNear }: { onNear?: () => void } = {}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLElement>(null)
  const [sentinelRef, activated, visible] = useDeferredGate<HTMLSpanElement>('300px 0px')
  const motionAllowed = useMotionGate()

  useEffect(() => {
    if (activated) onNear?.()
  }, [activated, onNear])

  useEffect(() => {
    if (!motionAllowed || !activated || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined

    let active = true
    let cleanup: () => void = () => undefined

    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')])
      .then(([gsapModule, scrollTriggerModule]) => {
        if (!active) return
        const gsap = gsapModule.default
        const { ScrollTrigger } = scrollTriggerModule
        const root = rootRef.current
        const stage = stageRef.current
        if (!root || !stage) return

        gsap.registerPlugin(ScrollTrigger)
        const media = gsap.matchMedia()
        media.add('(min-width: 900px)', () => {
          const nodes = Array.from(root.querySelectorAll<SVGGElement>('[data-order-step]'))
          const timeline = gsap.timeline({ paused: true })
          nodes.forEach((node, index) => {
            timeline.to(node, { attr: { 'data-active': 'true' }, duration: 0.2 }, index * 0.5)
            if (index > 0) timeline.to(nodes[index - 1], { attr: { 'data-active': 'false' }, duration: 0.2 }, index * 0.5)
          })

          const trigger = ScrollTrigger.create({
            trigger: root,
            start: 'top top',
            end: '+=1600',
            pin: stage,
            scrub: 0.8,
            anticipatePin: 1,
            animation: timeline,
          })

          return () => {
            trigger.kill()
            timeline.kill()
          }
        })

        cleanup = () => media.revert()
      })

    return () => {
      active = false
      cleanup()
    }
  }, [motionAllowed, activated])

  return <section
    className="cr-visual-order-story"
    data-cr-section="order-story"
    data-cr-animations={visible ? 'active' : 'idle'}
    ref={rootRef}
    aria-labelledby="order-story-title"
  >
    <span ref={sentinelRef} className="cr-visual-sentinel" aria-hidden="true" />
    <div className="cr-visual-section-head">
      <span className="eyebrow">LIFE OF AN ORDER</span>
      <h2 id="order-story-title">A deterministic path, step by step.</h2>
      <p>Desktop visitors get a pinned, scrubbed story. Every step below is available as text at all widths.</p>
    </div>
    <VisualFrame label="Illustrative simulation" title="Four order stages highlighted in sequence: validate, write, record and simulate" note="no real payment is processed">
      <div className="cr-visual-order-stage" ref={stageRef}>
        <svg width="760" height="230" viewBox="0 0 760 230" focusable="false">
          <line className="cr-visual-order-track" x1="60" y1="92" x2="700" y2="92" />
          {steps.map((step, index) => {
            const x = 70 + index * 190
            return <g key={step.id} data-order-step="" data-active={index === 0 ? 'true' : 'false'} className="cr-visual-order-step">
              <circle cx={x} cy="92" r="30" />
              <text x={x} y="98" textAnchor="middle">{index + 1}</text>
              <text className="cr-visual-order-step-label" x={x} y="150" textAnchor="middle">{step.title}</text>
            </g>
          })}
        </svg>
      </div>
    </VisualFrame>
    <ol className="cr-visual-order-list">
      {steps.map((step) => <li key={step.id}><strong>{step.title}</strong><span>{step.detail}</span></li>)}
    </ol>
  </section>
}
