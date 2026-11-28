# Requirements Traceability Matrix

Version: 1.0  
Branch: `feat/frontend-redesign`  
Status: **Implementation in progress.** Final handoff requires every row below to be `Pass`, with no empty cells. Phase C shell rows now carry observed unit-test, build and contrast evidence; remaining rows stay `Planned` or `Blocked` until their named checks have actually run.  
Requirement definitions: `docs/qa/SPEC.md` section 3. Baseline evidence: `docs/qa/BASELINE.md`, `docs/ui-redesign/AUDIT.md`, `docs/qa/screenshots/before/`.

## Matrix

| REQ-ID | Implemented in (file) | Test (file::name) | Evidence (command/screenshot) | Status |
|---|---|---|---|---|
| REQ-001 | `apps/web/src/App.tsx` + route modules (preserve existing map) | `e2e/shopper.spec.ts::customer can register…`; `src/App.test.tsx::existing auth guard tests` | `npm run typecheck`; `npm run test`; `docs/ui-redesign/AUDIT.md` route table | Planned |
| REQ-002 | `apps/web/src/App.tsx`, `src/pages/Platform.tsx`, `src/components/layout/Header.tsx`, `src/components/layout/Footer.tsx` | `src/pages/Platform.test.tsx::renders every section with honest labels`; `src/components/layout/Header.test.tsx::exposes theme, motion and navigation controls` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log`; `docs/qa/evidence/phase-c-shell/build.log` | Pass |
| REQ-003 | `apps/web/src/components/NotFound.tsx`, `apps/web/src/App.tsx` | `src/components/NotFound.test.tsx::has one heading and links home and to the catalog` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-004 | `apps/web/src/components/ErrorBoundary.tsx`, `src/App.tsx` | `src/App.test.tsx::shows a recovery screen when a child render throws` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-005 | `apps/web/src/auth-context.tsx`, `src/api.ts`, `src/components/layout/AuthGuard.tsx` | `src/auth-flow.test.tsx::401 preserves safe return path`; `e2e/resilience.spec.ts::session expiry` | `npm test`; `npm run test:e2e` (CI with API) | Planned |
| REQ-006 | `apps/web/src/components/OfflineBanner.tsx`, `src/App.tsx` | `src/components/OfflineBanner.test.tsx::offline and online events`; `e2e/resilience.spec.ts::offline notice` | `npm test`; `npm run test:e2e` | Planned |
| REQ-007 | `apps/web/src/catalog.tsx`, `src/hooks/useCatalogQuery.ts`, `src/components/ui/States.tsx` | `src/catalog.test.tsx::loading empty error success offline`; `e2e/resilience.spec.ts::catalog fail and retry` | `npm test`; `npm run test:e2e`; `docs/qa/screenshots/after/catalog__*` | Planned |
| REQ-008 | `apps/web/src/catalog.tsx`, `src/components/ui/ProductImage.tsx` | `src/catalog.test.tsx::product detail states and empty id guard` | `npm test`; `docs/qa/screenshots/after/products-demo__*` | Planned |
| REQ-009 | `apps/web/src/cart.tsx`, `src/components/ui/QuantityStepper.tsx` | `src/cart.test.tsx::quantity commits on blur and Enter`; `src/cart.test.tsx::cart states` | `npm test`; `docs/qa/screenshots/after/cart__*` | Planned |
| REQ-010 | `apps/web/src/orders.tsx`, `src/lib/idempotency.ts` | `src/orders.test.tsx::one key per checkout attempt`; `e2e/shopper.spec.ts::checkout journeys` | `npm test`; `npm run test:e2e` (CI with API) | Planned |
| REQ-011 | `apps/web/src/orders.tsx`, `src/components/ui/StatusTimeline.tsx` | `src/orders.test.tsx::order history and detail states`; `e2e/shopper.spec.ts::order details` | `npm test`; `npm run test:e2e` | Planned |
| REQ-012 | `apps/web/src/catalog.tsx`, `src/components/ui/Dialog.tsx`, `src/components/ui/DataTable.tsx` | `src/admin-catalog.test.tsx::validation pending dialogs tables` | `npm test`; `docs/qa/screenshots/after/admin-catalog__*` | Planned |
| REQ-013 | `apps/web/src/orders.tsx`, `src/components/ui/DataTable.tsx` | `src/admin-orders.test.tsx::loading summary filters mobile cards` | `npm test`; `docs/qa/screenshots/after/admin-orders__*` | Planned |
| REQ-014 | `apps/web/src/App.tsx`, `src/components/ui/Field.tsx`, `src/components/ui/PasswordInput.tsx` | `src/auth-flow.test.tsx::inline errors autocomplete pending double submit` | `npm test`; `docs/qa/screenshots/after/login__*`, `register__*` | Planned |
| REQ-015 | `apps/web/src/App.tsx` | `src/App.test.tsx::client role checks are UX only copy` | `npm test`; `docs/qa/screenshots/after/account__*`, `admin__*` | Planned |
| REQ-016 | `apps/web/src/pages/Architecture.tsx`, `apps/web/src/pages/Recovery.tsx`, `src/App.tsx` | `src/pages/InfoPages.test.tsx::separates implemented phases from in-progress work`; `::does not claim measured recovery objectives` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-017 | `apps/web/src/components/layout/Header.tsx` | `src/components/layout/Header.test.tsx::submits a labelled query to the catalog`; `::preserves existing catalog filters` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-018 | `apps/web/src/components/ui/Dialog.tsx`, `src/components/layout/MobileNav.tsx` | `src/components/ui/Dialog.test.tsx::traps focus, closes on Escape and restores the trigger focus` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-019 | `apps/web/src/components/layout/CartBadge.tsx`, `src/components/layout/AppShell.tsx` | `src/components/layout/CartBadge.test.tsx::announces changes through a polite live region` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-020 | `apps/web/src/components/ui/Toast.tsx`, `src/components/ui/ToastProvider.tsx` | `src/components/ui/Toast.test.tsx::announces politely and auto-dismisses after five seconds`; `::pauses the timer on hover and resumes on leave` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-021 | `apps/web/src/components/layout/BackToTop.tsx` | `src/components/layout/BackToTop.test.tsx::appears after 1.5 viewports and scrolls to the top` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-022 | `apps/web/src/components/layout/Footer.tsx` | `src/components/layout/Footer.test.tsx::shows the honest status line` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-023 | `apps/web/src/styles/tokens.css`, `apps/web/src/motion/tokens.ts` | `scripts/check-contrast.mjs::both themes`; `src/motion/tokens.test.ts::duration scale` | `docs/qa/evidence/phase-c-shell/contrast.log`; `npm test` | Pass |
| REQ-024 | `apps/web/public/theme-init.js`, `src/ThemeProvider.tsx`, `src/theme-context.ts`, `index.html` | `src/theme.test.tsx::theme and motion provider` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log`; `docs/qa/evidence/phase-c-shell/build.log` | Pass |
| REQ-025 | `apps/web/src/main.tsx`, `src/styles/fonts.css`, `index.html` | `e2e/network.spec.ts::no external request hosts`; `npm run build` asset audit | `npm run build`; `npm run test:e2e` | Planned |
| REQ-026 | `apps/web/src/styles/tokens.css`, `src/styles/base.css`, `src/components/layout/*` | `e2e/sweep.spec.ts::layout and a11y` | `docs/qa/screenshots/after/*`; `npm run test:e2e` | Planned |
| REQ-027 | `apps/web/src/pages/Landing.tsx`, `src/components/landing/*` | `src/pages/Landing.test.tsx::section order and CTA` | `npm test`; `docs/qa/screenshots/after/home__*` | Planned |
| REQ-028 | `apps/web/src/pages/Platform.tsx`, `src/components/platform/*` | `src/pages/Platform.test.tsx::sections and scrollspy` | `npm test`; `docs/qa/screenshots/after/platform__*` | Planned |
| REQ-029 | `apps/web/src/components/visuals/*`, `public/illustrations/*` | `src/components/visuals/Visuals.test.tsx::text alternatives`; `e2e/images.spec.ts::dimensions and alt` | `npm test`; `npm run test:e2e` | Planned |
| REQ-030 | `apps/web/src/components/ui/ProductImage.tsx`, `public/placeholders/*` | `src/components/ui/ProductImage.test.tsx::fallback placeholder` | `npm test`; `docs/qa/screenshots/after/catalog__*` | Planned |
| REQ-031 | `apps/web/index.html`, `public/favicon.svg`, `public/manifest.webmanifest`, `public/og-image.png`, `src/lib/useDocumentMeta.ts` | `src/lib/useDocumentMeta.test.tsx::sets a unique title, canonical and social tags for checkout` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log`; `docs/qa/evidence/phase-c-shell/build.log` | Pass |
| REQ-032 | `apps/web/src/pages/DesignGallery.tsx`, `src/App.tsx` | `src/pages/DesignGallery.test.tsx::DEV only states`; `npm run build` bundle grep | `npm test`; `npm run build` | Planned |
| REQ-033 | `apps/web/src/motion/tokens.ts`, `src/styles/tokens.css` | `src/motion/tokens.test.ts::duration scale and documented easings` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-034 | `apps/web/src/motion/MotionProvider.tsx`, `src/styles/components.css` | `src/motion/MotionProvider.test.tsx::follows user motion preferences`; `::forces reduced motion` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-035 | `apps/web/src/motion/OrderStory.tsx` | `src/motion/OrderStory.test.tsx::GSAP cleanup`; `e2e/scroll-integrity.spec.ts::20 route changes` | `npm test`; `npm run test:e2e` | Planned |
| REQ-036 | `apps/web/src/motion/SmoothScroll.tsx`, `src/App.tsx` | `e2e/motion.spec.ts::Lenis route scope` | `npm run test:e2e`; frame sequence in `docs/qa/evidence/motion/` | Planned |
| REQ-037 | `apps/web/src/components/layout/MotionToggle.tsx`, `src/motion/useMotionAllowed.ts`, `src/styles/base.css` | `src/theme.test.tsx::persists the pause control`; `src/components/layout/Header.test.tsx::exposes theme, motion and navigation controls` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-038 | `apps/web/src/motion/*`, `src/components/layout/Header.tsx` | `e2e/scroll-integrity.spec.ts::route churn baseline` | `npm run test:e2e` | Planned |
| REQ-039 | `apps/web/src/components/effects/*`, `src/motion/*` | `src/components/effects/Effects.test.tsx::effects render and fallbacks`; `e2e/motion.spec.ts` | `npm test`; `docs/qa/screenshots/after/design-gallery__*` | Planned |
| REQ-040 | `apps/web/src/components/layout/ScrollProgress.tsx` | `src/components/layout/ScrollProgress.test.tsx::renders on the marketing routes`; `::does not render on transactional routes` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-041 | `apps/web/src/components/ui/CountUp.tsx`, `src/data/verified-stats.ts` | `src/components/ui/CountUp.test.tsx::verified values and motion off` | `npm test`; `docs/qa/SPEC.md` content inventory | Planned |
| REQ-042 | `apps/web/src/components/ui/IllustrativeLabel.tsx`, illustrative visuals | `src/components/ui/IllustrativeLabel.test.tsx::labels present` | `npm test`; screenshot review `docs/qa/screenshots/after/` | Planned |
| REQ-043 | `apps/web/src/components/layout/AppShell.tsx`, `src/App.tsx` | `src/components/layout/AppShell.test.tsx::provides skip link and landmarks with one main and one h1` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-044 | `apps/web/src/styles/base.css`, all interactive components | `e2e/keyboard.spec.ts::focus order and visible focus`; `e2e/sweep.spec.ts::axe` | `npm run test:e2e`; `docs/qa/evidence/axe/` | Planned |
| REQ-045 | `apps/web/e2e/sweep.spec.ts`, `apps/web/playwright.config.ts` | `e2e/sweep.spec.ts::axe WCAG 2.2 both themes` | `npm run test:e2e`; `docs/qa/evidence/axe/` | Planned |
| REQ-046 | `apps/web/src/components/ui/Field.tsx`, forms in `App.tsx`, `orders.tsx`, `catalog.tsx` | `src/forms.test.tsx::labels hints errors autocomplete` | `npm test`; `e2e/sweep.spec.ts::axe` | Planned |
| REQ-047 | `apps/web/src/components/ui/Picture.tsx`, `src/components/ui/ProductImage.tsx` | `e2e/images.spec.ts::dimensions alt lazy eager LCP` | `npm run test:e2e`; screenshot review | Planned |
| REQ-048 | `src/components/layout/CartBadge.tsx`, `src/components/ui/Toast.tsx`, `src/App.tsx` | `src/components/layout/CartBadge.test.tsx`; `src/components/ui/Toast.test.tsx`; `src/App.test.tsx::foundation status` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-049 | `apps/web/src/styles/base.css`, component CSS modules | `e2e/sweep.spec.ts::no overflow offenders 320-2560`; `e2e/keyboard.spec.ts::tap targets` | `npm run test:e2e`; `docs/qa/screenshots/after/*` | Planned |
| REQ-050 | `apps/web/src/styles/base.css`, responsive component CSS | `e2e/sweep.spec.ts::320 and 2560 layout`; `e2e/zoom.spec.ts::200/400 reflow text spacing` | `npm run test:e2e`; manual checklist `docs/qa/MANUAL_CHECKLIST.md` | Planned |
| REQ-051 | `apps/web/nginx.conf`, `index.html`, all source assets | `e2e/security.spec.ts::CSP and same-origin requests`; `scripts/check-source-security.mjs` | `npm run check:security`; `docker compose up … web && npm run test:e2e` (BLOCKED locally) | Planned |
| REQ-052 | `apps/web/src/api.ts`, `src/lib/safe-redirect.ts`, `src/components/ui/ExternalLink.tsx` | `src/security.test.ts::no storage tokens safe redirects rel`; `e2e/security.spec.ts::storage audit` | `npm test`; `npm run test:e2e` | Planned |
| REQ-053 | `apps/web/src/api.ts`, `src/types/api-guards.ts` | `src/api.test.ts::validates payloads and scoped errors` | `npm test`; `e2e/resilience.spec.ts::malformed JSON` | Planned |
| REQ-054 | All application code | `e2e/fixtures.ts::fail on console/pageerror/requestfailed/http>=400`; dev smoke | `npm run test:e2e`; `docs/qa/evidence/console/` | Planned |
| REQ-055 | `apps/web/package.json`, `docs/ui-redesign/DEPENDENCIES.md` | `scripts/check-dependencies.mjs::exact pinned versions` | `npm ci`; `npm audit`; file review | Planned |
| REQ-056 | `apps/web/vite.config.ts`, `src/App.tsx`, lazy route modules | `scripts/check-bundle-budget.mjs::<=180 kB gzip per initial route` | `npm run build`; `docs/qa/evidence/bundle/` | Planned |
| REQ-057 | All routes and assets | `scripts/lighthouse-all.mjs::mobile and desktop budgets` | `npm run lighthouse:all`; `docs/qa/evidence/lighthouse/` | Planned |
| REQ-058 | `apps/web/src/lib/useDocumentMeta.ts`, `index.html` | `src/lib/useDocumentMeta.test.tsx::sets a unique title, canonical and social tags` | `npm test`; `docs/qa/evidence/phase-c-shell/test.log` | Pass |
| REQ-059 | `apps/web/src/App.tsx` | `scripts/check-bundle-budget.mjs::multiple chunks`; `npm run build` | `npm run build`; `docs/qa/evidence/bundle/` | Planned |
| REQ-060 | `apps/web/scripts/check-contrast.mjs`, `src/styles/tokens.css` | `scripts/check-contrast.mjs::AA pairs both themes` | `docs/qa/evidence/phase-c-shell/contrast.log` | Pass |
| REQ-061 | `apps/web/playwright.config.ts`, `e2e/*.spec.ts` | `npm run test:e2e:all-browsers::all sweeps in Chromium Firefox WebKit` | `npm run test:e2e:all-browsers`; `docs/qa/evidence/playwright/` | Planned |
| REQ-062 | `docs/qa/evidence/**` | `scripts/check-evidence.mjs::required artifacts exist` | `npm run check:evidence`; directory review | Planned |
| REQ-063 | `docs/qa/TRACEABILITY.md` | `scripts/check-traceability.mjs::all 63 rows Pass` | `npm run check:traceability`; final report | Planned |

## Phase B gate status

| Check | Result |
|---|---|
| Specification file exists before production code | PASS — `docs/qa/SPEC.md` written first |
| Traceability file exists before production code | PASS — this file |
| Requirement count | 63 |
| Rows with implemented file, test, evidence and status | 63 / 63 |
| Rows marked `Pass` | 0 / 63 — recorded at the end of Phase B |
| Production code written after Phase B started | None; branch working tree contains only `docs/qa/` additions plus the pre-existing `FINAL_VALIDATION_MATRIX.md` edit |

## Update rule

When a requirement is implemented, replace `Planned` with `Pass` only after the named test and evidence command have actually been observed. If a check is blocked, keep the status as `Blocked` and record the exact command and reason in `docs/qa/FINAL_REPORT.md`; never convert a blocked check into a pass.

## Phase C shell gate status

| Check | Result |
|---|---|
| Lint | PASS — `docs/qa/evidence/phase-c-shell/lint.log` |
| Typecheck | PASS — `docs/qa/evidence/phase-c-shell/typecheck.log` |
| Unit tests | PASS — 56 tests in 22 files, `docs/qa/evidence/phase-c-shell/test.log` |
| Contrast sweep | PASS — 54 pairs, 0 failures, `docs/qa/evidence/phase-c-shell/contrast.log` |
| Production build | PASS — 98.32 kB gzip initial JS, `docs/qa/evidence/phase-c-shell/build.log` |
| Dependency audit | PASS — 0 vulnerabilities, `docs/qa/evidence/phase-c-shell/audit.log` |
| Rows marked `Pass` | 21 / 63 — observed shell/foundation rows only |
| CSP note | Animated `style` props were replaced with CSS classes/keyframes and an SVG progress attribute so `style-src 'self'` remains unchanged |
