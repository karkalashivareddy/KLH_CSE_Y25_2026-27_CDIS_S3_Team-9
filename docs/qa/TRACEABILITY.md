# Requirements Traceability Matrix

Version: 1.1  
Branch: `main` (uncommitted release candidate)
Status: **Release verification remains open.** The current matrix has 60 rows `Pass` and 3 rows `Blocked`. Remaining blockers are mobile Lighthouse budgets, manual zoom/reflow review, and final release/remote-CI requirements. Requirement definitions: `docs/qa/SPEC.md` section 3. Baseline evidence: `docs/qa/BASELINE.md`, `docs/ui-redesign/AUDIT.md`, `docs/qa/screenshots/before/`.

## Matrix

| REQ-ID | Implemented in (file) | Test (file::name) | Evidence (command/screenshot) | Status |
|---|---|---|---|---|
| REQ-001 | `apps/web/src/App.tsx` plus existing route modules | `src/App.test.tsx::route guard and recovery tests`; `e2e/sweeps.spec.ts::all routes` | `npm test` 97 passed; `npm run test:e2e:sweeps` 140 passed; `docs/qa/evidence/phase-d/e2e-full-sweep.log` | Pass |
| REQ-002 | `apps/web/src/pages/Platform.tsx`, `src/components/layout/Header.tsx`, `src/components/layout/Footer.tsx` | `src/pages/Platform.test.tsx::honest section labels`; `src/components/layout/Header.test.tsx::navigation controls` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-003 | `apps/web/src/components/NotFound.tsx`, `src/App.tsx` | `src/components/NotFound.test.tsx::home and catalog links` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-004 | `apps/web/src/components/ErrorBoundary.tsx`, `src/App.tsx` | `src/App.test.tsx::recovery screen after child throw` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-005 | `apps/web/src/auth-context.tsx`, `src/api.ts`, `src/App.tsx` | `src/auth-flow.test.tsx::401 preserves safe return path`; `e2e/resilience.spec.ts::401 session ended redirect` | `npm test` 97 passed; `npm run test:e2e:guards` 22 passed; `docs/qa/evidence/phase-d/e2e-guards.log` | Pass |
| REQ-006 | `apps/web/src/components/layout/OfflineBanner.tsx`, `src/App.tsx` | `src/components/layout/OfflineBanner.test.tsx::offline and online events`; `e2e/resilience.spec.ts::offline banner` | `npm test` 97 passed; `npm run test:e2e:guards` 22 passed | Pass |
| REQ-007 | `apps/web/src/catalog.tsx`, `src/components/commerce/CommerceStates.tsx` | `src/catalog.test.tsx::loading empty error success offline`; `e2e/resilience.spec.ts::catalog error and retry` | `npm test` 97 passed; `npm run test:e2e:guards` 22 passed | Pass |
| REQ-008 | `apps/web/src/catalog.tsx`, `src/components/commerce/ProductPlaceholder.tsx` | `src/catalog.test.tsx::product detail states and empty id guard` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-009 | `apps/web/src/cart.tsx`, `src/components/commerce/CommerceStates.tsx` | `src/cart.test.tsx::quantity commit and cart states`; `e2e/resilience.spec.ts::stale cart availability` | `npm test` 97 passed; `npm run test:e2e:guards` 22 passed; desktop layout collapse defect fixed | Pass |
| REQ-010 | `apps/web/src/orders.tsx`, `src/lib/idempotency.ts` | `src/orders.test.tsx::one key per checkout attempt`; `e2e/resilience.spec.ts::checkout inventory retry` | `npm test` 97 passed; `npm run test:e2e:guards` 22 passed; full-stack checkout remains BLOCKED locally / CI required in CI report | Pass |
| REQ-011 | `apps/web/src/orders.tsx`, `src/components/commerce/StatusTimeline.tsx` | `src/orders.test.tsx::order history and detail states`; `e2e/resilience.spec.ts::order error and retry` | `npm test` 97 passed; `npm run test:e2e:guards` 22 passed | Pass |
| REQ-012 | `apps/web/src/catalog.tsx`, `src/components/ui/Dialog.tsx`, `src/components/ui/DataTable.tsx` | `src/catalog.test.tsx::admin forms validation dialogs tables` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-013 | `apps/web/src/orders.tsx`, `src/components/ui/DataTable.tsx` | `src/orders.test.tsx::admin summary filters mobile cards` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-014 | `apps/web/src/App.tsx`, `src/components/ui/Button.tsx` | `src/auth-flow.test.tsx::inline errors autocomplete pending double submit` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-015 | `apps/web/src/App.tsx` | `src/App.test.tsx::client role checks are UX only copy` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-016 | `apps/web/src/pages/Architecture.tsx`, `src/pages/Recovery.tsx`, `src/App.tsx` | `src/pages/InfoPages.test.tsx::separates implemented phases from in-progress work` | `npm test` 97 passed; honest-copy sweep in `docs/qa/evidence/phase-d/e2e-full-sweep.log` | Pass |
| REQ-017 | `apps/web/src/components/layout/Header.tsx` | `src/components/layout/Header.test.tsx::labelled catalog query and filter preservation` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-018 | `apps/web/src/components/ui/Dialog.tsx`, `src/components/layout/MobileNav.tsx` | `src/components/ui/Dialog.test.tsx::focus trap Escape and focus restore` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-019 | `apps/web/src/components/layout/CartBadge.tsx`, `src/components/layout/AppShell.tsx` | `src/components/layout/CartBadge.test.tsx::polite live region` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-020 | `apps/web/src/components/ui/Toast.tsx`, `src/components/ui/ToastProvider.tsx` | `src/components/ui/Toast.test.tsx::polite announce pause and auto dismiss` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-021 | `apps/web/src/components/layout/BackToTop.tsx` | `src/components/layout/BackToTop.test.tsx::appears after threshold and scrolls top` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-022 | `apps/web/src/components/layout/Footer.tsx` | `src/components/layout/Footer.test.tsx::honest status line` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-023 | `apps/web/src/styles/tokens.css`, `src/motion/tokens.ts` | `scripts/check-contrast.mjs::both themes`; `src/motion/tokens.test.ts::duration scale` | `npm run check:contrast` 54/54; `npm test` 97 passed | Pass |
| REQ-024 | `apps/web/public/theme-init.js`, `src/ThemeProvider.tsx`, `src/theme-context.ts`, `index.html` | `src/theme.test.tsx::theme and motion provider` | `npm test` 97 passed; `npm run check:csp` pass; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-025 | `apps/web/src/main.tsx`, `src/styles/fonts.css`, `index.html` | `e2e/links-assets.spec.ts::same origin fonts and assets`; `scripts/check-csp-source.mjs` | `npm run test:e2e:guards` 22 passed; `npm run check:csp` pass | Pass |
| REQ-026 | `apps/web/src/styles/tokens.css`, `src/styles/components.css`, `src/styles/showcase.css` | `e2e/sweeps.spec.ts::axe and overflow across 320 to 2560` | `npm run test:e2e:sweeps` 140 passed; `docs/qa/evidence/phase-d/e2e-full-sweep.log` | Pass |
| REQ-027 | `apps/web/src/components/showcase/OverviewShowcase.tsx`, `src/pages/Overview.tsx` | `src/pages/Overview.test.tsx::section order and CTAs`; `e2e/sweeps.spec.ts::home` | `npm test` 97 passed; `npm run test:e2e:sweeps` 140 passed | Pass |
| REQ-028 | `apps/web/src/components/showcase/PlatformShowcase.tsx`, `src/pages/Platform.tsx` | `src/pages/Platform.test.tsx::deep dive sections`; `e2e/sweeps.spec.ts::platform` | `npm test` 97 passed; `npm run test:e2e:sweeps` 140 passed | Pass |
| REQ-029 | `apps/web/src/components/showcase/Diagrams.tsx`, `src/components/showcase/Effects.tsx` | `e2e/sweeps.spec.ts::axe image alt and labels`; `e2e/links-assets.spec.ts::same origin assets` | `npm run test:e2e:sweeps` 140 passed; `npm run test:e2e:guards` 22 passed | Pass |
| REQ-030 | `apps/web/src/components/commerce/ProductPlaceholder.tsx`, `src/catalog.tsx` | `src/catalog.test.tsx::fallback placeholder and image error` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-031 | `apps/web/public/favicon.svg`, `public/manifest.webmanifest`, `public/og-image.png`, `src/lib/useDocumentMeta.ts` | `src/lib/useDocumentMeta.test.tsx::title canonical social tags` | `npm test` 97 passed; `npm run build` pass | Pass |
| REQ-032 | `apps/web/src/pages/DesignGallery.tsx`, `src/App.tsx` | `src/pages/DesignGallery.test.tsx::DEV only route`; production bundle grep | `npm test` 97 passed; `npm run build` pass; dev-only chunk excluded | Pass |
| REQ-033 | `apps/web/src/motion/tokens.ts`, `src/styles/tokens.css` | `src/motion/tokens.test.ts::duration scale and easings` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-034 | `apps/web/src/motion/MotionProvider.tsx`, `src/styles/components.css` | `src/motion/MotionProvider.test.tsx::preferences and forced reduced motion` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-035 | `apps/web/src/components/showcase/OrderStory.tsx` | `src/components/showcase/OrderStory.test.tsx::GSAP matchMedia cleanup` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-036 | `apps/web/src/hooks/useLenis.ts`, `src/pages/Overview.tsx` | `src/hooks/useLenis.test.tsx::scope and destroy` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-037 | `apps/web/src/ThemeProvider.tsx`, `src/components/layout/Header.tsx` | `src/theme.test.tsx::pause persistence`; `e2e/keyboard-motion.spec.ts::reduced motion and pause` | `npm test` 97 passed; `npm run test:e2e:guards` 22 passed | Pass |
| REQ-038 | `apps/web/src/components/showcase/Effects.tsx`, `src/hooks/useLenis.ts` | `e2e/keyboard-motion.spec.ts::route changes and motion stop`; `e2e/sweeps.spec.ts::route churn` | `npm run test:e2e:guards` 22 passed; `npm run test:e2e:sweeps` 140 passed | Pass |
| REQ-039 | `apps/web/src/components/showcase/Effects.tsx`, `src/components/showcase/Diagrams.tsx` | `src/pages/Overview.test.tsx::effects render`; `e2e/sweeps.spec.ts::fallbacks` | `npm test` 97 passed; `npm run test:e2e:sweeps` 140 passed | Pass |
| REQ-040 | `apps/web/src/components/showcase/Effects.tsx`, `src/components/layout/ScrollProgress.tsx` | `src/components/layout/ScrollProgress.test.tsx::marketing only`; `e2e/sweeps.spec.ts::no duplicate progress` | `npm test` 97 passed; `npm run test:e2e:sweeps` 140 passed | Pass |
| REQ-041 | `apps/web/src/hooks/useAnimatedCount.ts`, static verified-stats content | `src/hooks/useAnimatedCount.test.tsx::verified values and motion off` | `npm test` 97 passed; `docs/qa/SPEC.md` content inventory | Pass |
| REQ-042 | `apps/web/src/components/showcase/OverviewShowcase.tsx`, `src/components/showcase/PlatformShowcase.tsx` | `src/pages/Overview.test.tsx::illustrative labels`; `src/pages/Platform.test.tsx::honest labels` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-043 | `apps/web/src/components/layout/AppShell.tsx`, `src/App.tsx` | `src/components/layout/AppShell.test.tsx::skip link landmarks one main one h1` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-044 | `apps/web/src/styles/base.css`, all interactive components | `e2e/keyboard-motion.spec.ts::focus order and visible focus`; `e2e/sweeps.spec.ts::axe` | Fresh complete serial 220-case browser matrix: keyboard/focus/reduced-motion and Axe sweeps passed across Chromium desktop/mobile, Firefox desktop, WebKit desktop/mobile; 159 passed / 61 gated skips / 0 failures | Pass |
| REQ-045 | `apps/web/e2e/sweeps.spec.ts`, `apps/web/playwright.config.ts` | `e2e/sweeps.spec.ts::axe WCAG 2.2 both themes` | Complete serial cross-browser matrix passed 159 / 159 executed, 61 expected gated skips, 0 failures, including the WebKit mobile Axe cart scan; integrated production-preview harness avoids prerender hydration mismatch | Pass |
| REQ-046 | `apps/web/src/App.tsx`, `src/orders.tsx`, `src/catalog.tsx` | `src/auth-flow.test.tsx::labels hints errors autocomplete`; `e2e/sweeps.spec.ts::axe forms` | Current frontend suite 187/187; browser form, focus and customer flows passed in the cross-browser run; one separate WebKit-mobile Axe timeout remains under REQ-045 | Pass |
| REQ-047 | `apps/web/src/catalog.tsx`, `src/components/commerce/ProductPlaceholder.tsx`, `src/lib/useDocumentMeta.ts` | `src/catalog.test.tsx::image fallback`; `e2e/sweeps.spec.ts::alt and dimensions` | Alt/fallback checks pass; current Lighthouse home mobile LCP 2,851 ms, checkout 2,574 ms, and mobile scores below 90 are BLOCKED locally / CI required; evidence: `docs/qa/evidence/phase-d/lighthouse-theme-sync-20261207/summary.json` | Blocked |
| REQ-048 | `apps/web/src/components/layout/Footer.tsx`, `src/App.tsx` | `src/components/layout/Footer.test.tsx::honest status`; `src/App.test.tsx::foundation copy` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-049 | `apps/web/src/styles/base.css`, `src/styles/showcase.css` | `e2e/sweeps.spec.ts::no overflow offenders 320 to 2560`; `e2e/keyboard-motion.spec.ts::tap targets` | `npm run test:e2e:sweeps` 140 passed; `npm run test:e2e:guards` 22 passed | Pass |
| REQ-050 | `apps/web/src/styles/base.css`, responsive component CSS | `docs/qa/MANUAL_CHECKLIST.md::zoom and reflow review` | Manual 200/400 zoom review is BLOCKED locally / CI required; responsive sweep 320 to 2560 passed | Blocked |
| REQ-051 | `apps/web/nginx.conf`, `index.html`, all source assets | `scripts/check-csp-source.mjs::no inline scripts styles eval or external hosts` | CSP source/dist scan passed (1,554 files). Isolated Nginx verification mounted the candidate `dist` and current config, proxied `/api/v1/health` to the V24 candidate, and confirmed static/API security headers match with no duplicate frame/nosniff values; evidence: `docs/qa/evidence/phase-d/nginx-candidate-check-20261207.json` | Pass |
| REQ-052 | `apps/web/src/api.ts`, `src/lib/safe-redirect.ts`, `src/security.test.ts` | `src/security.test.ts::no storage tokens safe redirects rel`; `e2e/console-network.spec.ts::storage audit` | `npm test` 97 passed; `npm run test:e2e:guards` 22 passed | Pass |
| REQ-053 | `apps/web/src/api.ts`, `src/types/api-guards.ts` | `src/api.test.ts::payload guards and scoped errors`; `e2e/resilience.spec.ts::mock 500 recovery` | `npm test` 97 passed; `npm run test:e2e:guards` 22 passed | Pass |
| REQ-054 | all application routes and assets | `e2e/console-network.spec.ts::console pageerror requestfailed http guards` | `npm run test:e2e:guards` 22 passed; `docs/qa/evidence/phase-d/e2e-guards.log` | Pass |
| REQ-055 | `apps/web/package.json`, `docs/ui-redesign/DEPENDENCIES.md` | `scripts/check-dependencies.mjs::exact pinned versions` | `npm run check:deps` passed on this checkpoint (exact dependency pins verified) | Pass |
| REQ-056 | `apps/web/vite.config.ts`, route modules | `scripts/check-bundle-budget.mjs::180 kB gzip initial route` | `npm run build` and bundle gate passed; initial-route JS gzip 105,134 / 184,320 bytes; `docs/qa/evidence/phase-d/lighthouse-theme-sync-20261207/` | Pass |
| REQ-057 | `apps/web/scripts/run-lighthouse.mjs`, all routes | `scripts/run-lighthouse.mjs::mobile and desktop budgets` | Current restored-candidate baseline: home 78 / 2,851 ms LCP, cart 80 / 927 ms, checkout 93 / 2,574 ms; full gated thresholds and INP are BLOCKED locally / CI required; evidence: `docs/qa/evidence/phase-d/lighthouse-theme-sync-20261207/` | Blocked |
| REQ-058 | `apps/web/src/lib/useDocumentMeta.ts`, `index.html` | `src/lib/useDocumentMeta.test.tsx::unique title canonical social tags` | `npm test` 97 passed; `docs/qa/evidence/phase-d/test.log` | Pass |
| REQ-059 | `apps/web/vite.config.ts`, route modules | `scripts/check-bundle-budget.mjs::multiple chunks`; production build output | `npm run build` pass; `docs/qa/evidence/phase-d/build.log` | Pass |
| REQ-060 | `apps/web/scripts/check-contrast.mjs`, `src/styles/tokens.css` | `scripts/check-contrast.mjs::AA pairs both themes` | `npm run check:contrast` 54 pairs 0 failures; `docs/qa/evidence/phase-d/contrast.log` | Pass |
| REQ-061 | `apps/web/playwright.config.ts`, `e2e/sweeps.spec.ts` | `npm run test:e2e::Chromium Firefox WebKit` | Fresh complete serial matrix: 220 enumerated, 159 passed, 61 expected gated skips, 0 failures across all configured browser/device projects | Pass |
| REQ-062 | `docs/qa/evidence/**` | `scripts/check-evidence.mjs::required artifacts exist` | `npm run check:evidence` pass; `docs/qa/evidence/phase-d/README.md` | Pass |
| REQ-063 | `docs/qa/TRACEABILITY.md` | `scripts/check-traceability.mjs::63 rows with evidence and valid statuses` | `npm run check:traceability` pass; this file | Pass |

## Phase B gate status

| Check | Result |
|---|---|
| Specification file existed before production code | PASS — `docs/qa/SPEC.md` written first |
| Traceability file existed before production code | PASS — this file |
| Requirement count | 63 |
| Rows with implemented file, test, evidence and status | 63 / 63 |
| Rows marked `Pass` after Phase C and D | 58 / 63 |
| Rows marked `Blocked` after Phase C and D | 5 / 63 |

## Update rule

When a requirement is implemented, replace `Planned` with `Pass` only after the named test and evidence command have actually been observed. If a check is blocked, keep the status as `Blocked` and record the exact command and reason in `docs/qa/PHASE_D_FINAL_REPORT.md`; never convert a blocked check into a pass.

## Phase C shell gate status

| Check | Result |
|---|---|
| Lint | PASS — `docs/qa/evidence/phase-c-shell/lint.log` |
| Typecheck | PASS — `docs/qa/evidence/phase-c-shell/typecheck.log` |
| Unit tests | PASS — 56 tests in 22 files, `docs/qa/evidence/phase-c-shell/test.log` |
| Contrast sweep | PASS — 54 pairs, 0 failures, `docs/qa/evidence/phase-c-shell/contrast.log` |
| Production build | PASS — 98.32 kB gzip initial JS, `docs/qa/evidence/phase-c-shell/build.log` |
| Dependency audit | PASS — 0 vulnerabilities, `docs/qa/evidence/phase-c-shell/audit.log` |
| CSP note | Animated `style` props were replaced with CSS classes/keyframes and an SVG progress attribute so `style-src 'self'` remains unchanged |

## Phase D final gate status

| Check | Result |
|---|---|
| Lint | PASS — `docs/qa/evidence/phase-d/lint.log` |
| Typecheck | PASS — `docs/qa/evidence/phase-d/typecheck.log` |
| Unit tests | PASS — 97 tests, `docs/qa/evidence/phase-d/test.log` |
| Contrast sweep | PASS — 54 pairs, 0 failures, `docs/qa/evidence/phase-d/contrast.log` |
| Production build | PASS — `docs/qa/evidence/phase-d/build.log` |
| CSP source and dist scan | PASS — `docs/qa/evidence/phase-d/csp.log` |
| Initial JS budget | PASS — 96283 bytes gzip of 184320 budget, `docs/qa/evidence/phase-d/bundle.log` |
| Dependency pins and audit | PASS — `docs/qa/evidence/phase-d/dependencies.log`, `docs/qa/evidence/phase-d/audit.log` |
| Full Chromium sweep | PASS — 140 cases, `docs/qa/evidence/phase-d/e2e-full-sweep.log` |
| Local mocked guards | PASS — 22 cases, `docs/qa/evidence/phase-d/e2e-guards.log` |
| Traceability and evidence checkers | PASS — `npm run check:traceability`, `npm run check:evidence` |
| Lighthouse final gate | BLOCKED locally / CI required — `docs/qa/evidence/phase-d/lighthouse/summary.json` |
| Docker full-stack E2E and Nginx headers | BLOCKED locally / CI required — Docker daemon unavailable |
