# Requirements Traceability Matrix

Version: 1.0  
Branch: `feat/frontend-redesign`  
Status: **Specification phase — implementation pending.** No production code may be written until this file and `docs/qa/SPEC.md` exist; both now exist. Final handoff requires every row below to be `Pass`, with no empty cells. Current status values are deliberately not `Pass` because the redesigned implementation and its tests have not been written yet.  
Requirement definitions: `docs/qa/SPEC.md` section 3. Baseline evidence: `docs/qa/BASELINE.md`, `docs/ui-redesign/AUDIT.md`, `docs/qa/screenshots/before/`.

## Matrix

| REQ-ID | Implemented in (file) | Test (file::name) | Evidence (command/screenshot) | Status |
|---|---|---|---|---|
| REQ-001 | `apps/web/src/App.tsx` + route modules (preserve existing map) | `e2e/shopper.spec.ts::customer can register…`; `src/App.test.tsx::existing auth guard tests` | `npm run typecheck`; `npm run test`; `docs/ui-redesign/AUDIT.md` route table | Planned |
| REQ-002 | `apps/web/src/App.tsx`, `src/pages/Platform.tsx`, `src/components/layout/Header.tsx`, `src/components/layout/Footer.tsx` | `src/pages/Platform.test.tsx::renders platform sections`; `e2e/sweep.spec.ts::/platform layout + a11y` | `npm test`; `npm run build`; `docs/qa/screenshots/after/platform__*` | Planned |
| REQ-003 | `apps/web/src/components/NotFound.tsx`, `apps/web/src/App.tsx` | `src/components/NotFound.test.tsx::renders designed 404`; `e2e/sweep.spec.ts::/does-not-exist layout + a11y` | `npm test`; `docs/qa/screenshots/after/does-not-exist__*` | Planned |
| REQ-004 | `apps/web/src/components/ErrorBoundary.tsx`, `src/App.tsx` | `src/components/ErrorBoundary.test.tsx::renders stable error id and reload action` | `npm test`; Storybook/dev-only gallery screenshot | Planned |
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
| REQ-016 | `apps/web/src/App.tsx`, `src/pages/Architecture.tsx`, `src/pages/Recovery.tsx` | `src/info-pages.test.tsx::phase and RTO honesty copy` | `npm test`; `docs/qa/screenshots/after/architecture__*`, `recovery__*` | Planned |
| REQ-017 | `apps/web/src/components/layout/Header.tsx` | `src/components/layout/Header.test.tsx::search submits to catalog q` | `npm test`; `e2e/sweep.spec.ts::link integrity` | Planned |
| REQ-018 | `apps/web/src/components/layout/MobileNav.tsx`, `src/components/ui/Dialog.tsx` | `src/components/layout/MobileNav.test.tsx::focus trap escape restore` | `npm test`; `e2e/keyboard.spec.ts::mobile drawer journey` | Planned |
| REQ-019 | `apps/web/src/components/layout/CartBadge.tsx`, `src/cart.tsx` | `src/cart.test.tsx::badge live region announces count` | `npm test`; `e2e/shopper.spec.ts::add to cart` | Planned |
| REQ-020 | `apps/web/src/components/ui/Toast.tsx`, `src/components/ui/ToastProvider.tsx` | `src/components/ui/Toast.test.tsx::aria-live dismiss pause close` | `npm test`; `docs/qa/screenshots/after/home__*` | Planned |
| REQ-021 | `apps/web/src/components/layout/BackToTop.tsx` | `src/components/layout/BackToTop.test.tsx::appears after 1.5 viewports` | `npm test`; `e2e/keyboard.spec.ts::back to top` | Planned |
| REQ-022 | `apps/web/src/components/layout/Footer.tsx` | `src/components/layout/Footer.test.tsx::honest status line` | `npm test`; `docs/qa/screenshots/after/home__desktop*` | Planned |
| REQ-023 | `apps/web/src/styles/tokens.css` | `scripts/check-contrast.mjs::both themes`; `src/styles/tokens.test.ts::exact dark values` | `npm run check:contrast`; `npm test` | Planned |
| REQ-024 | `apps/web/public/theme-init.js`, `src/ThemeProvider.tsx`, `src/theme-context.ts`, `index.html` | `src/ThemeProvider.test.tsx::dark default and persistence`; `e2e/sweep.spec.ts::theme init` | `npm test`; `npm run build`; `docs/qa/screenshots/after/{light,dark}/` | Planned |
| REQ-025 | `apps/web/src/main.tsx`, `src/styles/fonts.css`, `index.html` | `e2e/network.spec.ts::no external request hosts`; `npm run build` asset audit | `npm run build`; `npm run test:e2e` | Planned |
| REQ-026 | `apps/web/src/styles/tokens.css`, `src/styles/base.css`, `src/components/layout/*` | `e2e/sweep.spec.ts::layout and a11y` | `docs/qa/screenshots/after/*`; `npm run test:e2e` | Planned |
| REQ-027 | `apps/web/src/pages/Landing.tsx`, `src/components/landing/*` | `src/pages/Landing.test.tsx::section order and CTA` | `npm test`; `docs/qa/screenshots/after/home__*` | Planned |
| REQ-028 | `apps/web/src/pages/Platform.tsx`, `src/components/platform/*` | `src/pages/Platform.test.tsx::sections and scrollspy` | `npm test`; `docs/qa/screenshots/after/platform__*` | Planned |
| REQ-029 | `apps/web/src/components/visuals/*`, `public/illustrations/*` | `src/components/visuals/Visuals.test.tsx::text alternatives`; `e2e/images.spec.ts::dimensions and alt` | `npm test`; `npm run test:e2e` | Planned |
| REQ-030 | `apps/web/src/components/ui/ProductImage.tsx`, `public/placeholders/*` | `src/components/ui/ProductImage.test.tsx::fallback placeholder` | `npm test`; `docs/qa/screenshots/after/catalog__*` | Planned |
| REQ-031 | `apps/web/index.html`, `public/favicon.svg`, `public/manifest.webmanifest`, `public/og.png` | `e2e/meta.spec.ts::metadata and assets`; `npm run build` | `npm run build`; `npm run test:e2e` | Planned |
| REQ-032 | `apps/web/src/pages/DesignGallery.tsx`, `src/App.tsx` | `src/pages/DesignGallery.test.tsx::DEV only states`; `npm run build` bundle grep | `npm test`; `npm run build` | Planned |
| REQ-033 | `apps/web/src/motion/tokens.ts`, `src/styles/tokens.css` | `src/motion/tokens.test.ts::duration and easing values` | `npm test`; `docs/ui-redesign/MOTION_AND_EFFECTS.md` | Planned |
| REQ-034 | `apps/web/src/motion/MotionProvider.tsx`, `src/components/ui/*` | `src/motion/MotionProvider.test.tsx::MotionConfig` | `npm test`; `e2e/motion.spec.ts` | Planned |
| REQ-035 | `apps/web/src/motion/OrderStory.tsx` | `src/motion/OrderStory.test.tsx::GSAP cleanup`; `e2e/scroll-integrity.spec.ts::20 route changes` | `npm test`; `npm run test:e2e` | Planned |
| REQ-036 | `apps/web/src/motion/SmoothScroll.tsx`, `src/App.tsx` | `e2e/motion.spec.ts::Lenis route scope` | `npm run test:e2e`; frame sequence in `docs/qa/evidence/motion/` | Planned |
| REQ-037 | `apps/web/src/components/layout/MotionToggle.tsx`, `src/motion/useMotionAllowed.ts`, `src/styles/base.css` | `src/motion/motion-safety.test.tsx::pause and OS reduce`; `e2e/motion.spec.ts::reduced motion` | `npm test`; `npm run test:e2e` | Planned |
| REQ-038 | `apps/web/src/motion/*`, `src/components/layout/Header.tsx` | `e2e/scroll-integrity.spec.ts::route churn baseline` | `npm run test:e2e` | Planned |
| REQ-039 | `apps/web/src/components/effects/*`, `src/motion/*` | `src/components/effects/Effects.test.tsx::effects render and fallbacks`; `e2e/motion.spec.ts` | `npm test`; `docs/qa/screenshots/after/design-gallery__*` | Planned |
| REQ-040 | `apps/web/src/components/layout/ScrollProgress.tsx` | `src/components/layout/ScrollProgress.test.tsx::route scope and scaleX` | `npm test`; `e2e/motion.spec.ts` | Planned |
| REQ-041 | `apps/web/src/components/ui/CountUp.tsx`, `src/data/verified-stats.ts` | `src/components/ui/CountUp.test.tsx::verified values and motion off` | `npm test`; `docs/qa/SPEC.md` content inventory | Planned |
| REQ-042 | `apps/web/src/components/ui/IllustrativeLabel.tsx`, illustrative visuals | `src/components/ui/IllustrativeLabel.test.tsx::labels present` | `npm test`; screenshot review `docs/qa/screenshots/after/` | Planned |
| REQ-043 | `apps/web/src/components/layout/AppShell.tsx`, `src/App.tsx` | `e2e/sweep.spec.ts::one h1 one main landmarks title` | `npm run test:e2e` | Planned |
| REQ-044 | `apps/web/src/styles/base.css`, all interactive components | `e2e/keyboard.spec.ts::focus order and visible focus`; `e2e/sweep.spec.ts::axe` | `npm run test:e2e`; `docs/qa/evidence/axe/` | Planned |
| REQ-045 | `apps/web/e2e/sweep.spec.ts`, `apps/web/playwright.config.ts` | `e2e/sweep.spec.ts::axe WCAG 2.2 both themes` | `npm run test:e2e`; `docs/qa/evidence/axe/` | Planned |
| REQ-046 | `apps/web/src/components/ui/Field.tsx`, forms in `App.tsx`, `orders.tsx`, `catalog.tsx` | `src/forms.test.tsx::labels hints errors autocomplete` | `npm test`; `e2e/sweep.spec.ts::axe` | Planned |
| REQ-047 | `apps/web/src/components/ui/Picture.tsx`, `src/components/ui/ProductImage.tsx` | `e2e/images.spec.ts::dimensions alt lazy eager LCP` | `npm run test:e2e`; screenshot review | Planned |
| REQ-048 | `apps/web/src/components/ui/LiveRegion.tsx`, cart/toast/status components | `src/components/ui/LiveRegion.test.tsx::live regions`; `e2e/shopper.spec.ts::cart count` | `npm test`; `npm run test:e2e` | Planned |
| REQ-049 | `apps/web/src/styles/base.css`, component CSS modules | `e2e/sweep.spec.ts::no overflow offenders 320-2560`; `e2e/keyboard.spec.ts::tap targets` | `npm run test:e2e`; `docs/qa/screenshots/after/*` | Planned |
| REQ-050 | `apps/web/src/styles/base.css`, responsive component CSS | `e2e/sweep.spec.ts::320 and 2560 layout`; `e2e/zoom.spec.ts::200/400 reflow text spacing` | `npm run test:e2e`; manual checklist `docs/qa/MANUAL_CHECKLIST.md` | Planned |
| REQ-051 | `apps/web/nginx.conf`, `index.html`, all source assets | `e2e/security.spec.ts::CSP and same-origin requests`; `scripts/check-source-security.mjs` | `npm run check:security`; `docker compose up … web && npm run test:e2e` (BLOCKED locally) | Planned |
| REQ-052 | `apps/web/src/api.ts`, `src/lib/safe-redirect.ts`, `src/components/ui/ExternalLink.tsx` | `src/security.test.ts::no storage tokens safe redirects rel`; `e2e/security.spec.ts::storage audit` | `npm test`; `npm run test:e2e` | Planned |
| REQ-053 | `apps/web/src/api.ts`, `src/types/api-guards.ts` | `src/api.test.ts::validates payloads and scoped errors` | `npm test`; `e2e/resilience.spec.ts::malformed JSON` | Planned |
| REQ-054 | All application code | `e2e/fixtures.ts::fail on console/pageerror/requestfailed/http>=400`; dev smoke | `npm run test:e2e`; `docs/qa/evidence/console/` | Planned |
| REQ-055 | `apps/web/package.json`, `docs/ui-redesign/DEPENDENCIES.md` | `scripts/check-dependencies.mjs::exact pinned versions` | `npm ci`; `npm audit`; file review | Planned |
| REQ-056 | `apps/web/vite.config.ts`, `src/App.tsx`, lazy route modules | `scripts/check-bundle-budget.mjs::<=180 kB gzip per initial route` | `npm run build`; `docs/qa/evidence/bundle/` | Planned |
| REQ-057 | All routes and assets | `scripts/lighthouse-all.mjs::mobile and desktop budgets` | `npm run lighthouse:all`; `docs/qa/evidence/lighthouse/` | Planned |
| REQ-058 | `apps/web/index.html`, `src/lib/useDocumentMeta.ts` | `src/lib/useDocumentMeta.test.ts::unique metadata`; `e2e/meta.spec.ts` | `npm test`; `npm run test:e2e` | Planned |
| REQ-059 | `apps/web/src/App.tsx` | `scripts/check-bundle-budget.mjs::multiple chunks`; `npm run build` | `npm run build`; `docs/qa/evidence/bundle/` | Planned |
| REQ-060 | `apps/web/scripts/check-contrast.mjs`, `src/styles/tokens.css` | `scripts/check-contrast.mjs::AA pairs both themes` | `npm run check:contrast`; saved table in `docs/qa/evidence/contrast/` | Planned |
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
| Rows marked `Pass` | 0 / 63 — expected during specification phase |
| Production code written after Phase B started | None; branch working tree contains only `docs/qa/` additions plus the pre-existing `FINAL_VALIDATION_MATRIX.md` edit |

## Update rule

When a requirement is implemented, replace `Planned` with `Pass` only after the named test and evidence command have actually been observed. If a check is blocked, keep the status as `Blocked` and record the exact command and reason in `docs/qa/FINAL_REPORT.md`; never convert a blocked check into a pass.
