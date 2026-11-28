import '@testing-library/jest-dom/vitest'

/** jsdom does not implement matchMedia; Lenis/GSAP and reduced-motion checks need it. */
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })
}

/** jsdom also lacks ResizeObserver, which Lenis and ScrollTrigger use for layout. */
if (typeof window !== 'undefined' && typeof window.ResizeObserver !== 'function') {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void { /* no layout in jsdom */ }
    unobserve(): void { /* no layout in jsdom */ }
    disconnect(): void { /* no layout in jsdom */ }
  }
  window.ResizeObserver = ResizeObserverStub
}
