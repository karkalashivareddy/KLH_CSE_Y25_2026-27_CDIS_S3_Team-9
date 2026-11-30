# Step 1 — Phase 0: Lighthouse LCP work (current verification)

## Scope

Frontend-only changes, no backend/persistence/dependency additions:

| File | Change |
| --- | --- |
| `apps/web/src/hooks/useLenis.ts` | GSAP + ScrollTrigger + Lenis are dynamically imported after the route effect runs; single global GSAP ticker and cleanup semantics preserved. |
| `apps/web/src/components/showcase/OrderStory.tsx` | Replaced eager `useGSAP`/`gsap` imports with after-paint dynamic imports; desktop-only `gsap.matchMedia` trigger still reverted on unmount. |
| `apps/web/src/styles/visuals.css` | `min-height` on `.cr-visual-hero-lead`; `content-visibility: auto` + `contain-intrinsic-size` on below-fold `.cr-visual-section` / `.cr-visual-final-cta`. Pinned `.cr-visual-order-story` deliberately excluded so ScrollTrigger measures real layout. |
| `apps/web/src/styles/showcase.css` | `min-height` + `text-wrap: balance` on `.cr-platform-intro h1`; containment on `.cr-platform-section`. |
| `apps/web/src/styles/routes-commerce.css` | `min-height` + `text-wrap: balance` on `.rc-page-heading h1`; containment on `.rc-product-grid`. |
| `apps/web/src/catalog.tsx` | `width`/`height`/`decoding="async"` on product images. |
| `apps/web/package.json` | `check:lighthouse` target updated from stale `5174` to active preview port `4320`. |

Build proof: `dist/index.html` no longer emits `modulepreload` links for the GSAP or Lenis chunks; the initial entry is ~314.8 kB with GSAP (~114 kB) deferred to an after-paint import.

## Verification

| Check | Result | Evidence |
| --- | --- | --- |
| `npm run lint` | Pass | `docs/qa/evidence/gate1/lint.log` (unchanged result, re-run this phase) |
| `npm run typecheck` | Pass | `docs/qa/evidence/gate1/typecheck.log` (unchanged result, re-run this phase) |
| `npm test` | Pass — 29 files, 98 tests | `docs/qa/evidence/gate1/unit.log` (unchanged result, re-run this phase) |
| `npm run build` | Pass | `docs/qa/evidence/gate1/build.log` (unchanged result, re-run this phase) |
| E2E guards (Chromium) | 22 passed | `docs/qa/evidence/gate1/e2e-guards.log` (unchanged result, re-run this phase) |
| E2E sweeps (Chromium) | 20 passed | `docs/qa/evidence/gate1/e2e-sweeps.log` (unchanged result, re-run this phase) |
| New motion unit tests | 7 added, all pass | `apps/web/src/hooks/useLenis.test.tsx`, `apps/web/src/components/showcase/OrderStory.test.tsx` |

## Lighthouse evidence and measurement caveat

All runs used: `node scripts/run-lighthouse.mjs http://127.0.0.1:4320 --routes=/,/platform,/catalog,/cart,/checkout`.

- Before baseline JSON: `docs/qa/evidence/gate1/lighthouse-before/`.
- Final JSON: `lighthouse-final1/`, `lighthouse-final2/`; logs: `lighthouse-final1.log`, `lighthouse-final2.log`.
- Intermediate experiment runs were discarded after review to avoid committing ~60 MB of redundant reports; their range is summarized below.

**Local Lighthouse is too noisy to certify an LCP number.** Across repeated runs on the same commit and target, mobile `/` LCP ranged from ~914 ms to ~3348 ms and TBT from 39 ms to 2531 ms; even a clean HEAD re-run moved `/catalog` from 914 ms to 2958 ms. The `lcp-breakdown-insight` subparts do not sum to the reported LCP in several runs, confirming simulated-throttling variance. No LCP, TBT or performance-score PASS is claimed from these runs. CI/field measurement remains required; INP stays `BLOCKED locally / CI required` for all routes.

What *is* verifiable locally is the structural change: the largest animation dependency is off the initial preload path, LCP text blocks have reserved space, below-fold sections are deferred, and product images have intrinsic dimensions. Those changes are expected to reduce main-thread contention and layout shift, but the magnitude must be confirmed in CI.

## Pre-existing finding (not caused by this phase)

`e2e/shopper.spec.ts` mobile login test asserts `getByRole('complementary').getByText(email)`. On mobile the account sidebar is not rendered and the email appears in `<main>` instead, so the test fails. Reproduced identically on unmodified `HEAD` (stashed-change run), confirming it is pre-existing. No E2E hook, route or guard was changed by this phase.
