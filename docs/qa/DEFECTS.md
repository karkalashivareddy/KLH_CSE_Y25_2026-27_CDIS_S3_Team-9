# Defect Register

> **Historical snapshot — Phase 0, baseline commit `55cf960` (per `docs/ui-redesign/AUDIT.md:5`).** The rows below are intentionally preserved as the pre-redesign record and are not rewritten. Current verification for branch `feat/mongodb-premium-redesign`, HEAD `2357e5147485a634d983e536b12233d712ecac35`, is recorded in **Current verification** at the end of this file.

Authoritative baseline defect register: `docs/ui-redesign/AUDIT.md` (38 rows, D01–D38). This file tracks defects discovered or confirmed during the zero-defect protocol. No defects have been fixed yet because implementation has not started.

## Carried-in baseline defects

| ID | Severity | Where | Repro | Expected vs actual | Root cause | Planned fix | Regression test | Commit |
|---|---|---|---|---|---|---|---|---|
| D01 | high | `vite.config.ts`, `App.tsx` | `npm run build` | Expected ≤ 180 kB gzip initial JS; actual 310.29 kB raw / 93.75 kB gzip single chunk | All routes statically imported | `React.lazy` route chunks + lazy animation chunk | Build budget assertion | pending |
| D02 | high | `styles.css` | Inspect `:root`; toggle theme | Expected tokens, dark/light and reduced motion; actual hard-coded colours and none of those | No token layer | `tokens.css`, `base.css`, theme provider | Contrast script + theme snapshots | pending |
| D03 | high | `styles.css`, `index.html` | Network trace | Expected self-hosted fonts; actual referenced font families never loaded | No font files | `@fontsource-variable/*`, preload above-fold files | Network/test audit | pending |
| D04 | high | `api.ts` | Navigate during catalog request | Expected abort on unmount/query change; actual request continues | Only health uses `AbortSignal` | Add `signal` to all reads | Vitest abort assertions | pending |
| D05 | high | `catalog.tsx`, `orders.tsx`, `cart.tsx` | React StrictMode double mount | Expected one request per intent; actual duplicate effects | No cleanup/active guards | `AbortController` + active flags | StrictMode call-count test | pending |
| D06 | high | `cart.tsx` | Type quantity `12` | Expected one PATCH on commit; actual PATCH on every keystroke | `onChange` calls `update()` directly | Commit on blur/Enter with sequence guard | Vitest typing test | pending |
| D08 | blocker | `orders.tsx` | Checkout fails, then retry corrected lines | Expected new idempotency key per attempt and single POST; actual key reused and no in-flight guard | `useRef` key generated once per mount | Rotate key per attempt + `submitRef` guard | Vitest retry/double-submit test | pending |
| D09 | high | `orders.tsx` | Open `/admin/orders` before load | Expected loading skeleton; actual false empty message | No loading state | Explicit loading/error/retry states | Component initial-paint test | pending |
| D10 | high | `orders.tsx` | Cart request returns 503, open checkout | Expected error + Retry; actual “Nothing to check out” | Cart error ignored | Distinguish error from empty | Component 503 test | pending |
| D16–D25 | medium | Shell/a11y/UX | See `AUDIT.md` | Expected landmarks, skip link, focus, 404, titles, friendly errors; actual missing or incorrect | See audit rows | Add shell, focus management, 404, title hook, error mapper | axe + Vitest + Playwright | pending |
| D26–D27 | low | Formatting | Compare catalog/cart/orders | Expected consistent currency/date; actual mixed `$25.00 USD` / `USD 25.00` and locale-dependent dates | No formatting helpers | `Intl` helpers with fixed zone | Snapshot tests | pending |
| D29–D32 | medium | Security/types | Inspect CSP and casts | Expected unchanged CSP and validated payloads; actual broad CSP gaps and unchecked JSON | Minimal policy / compile-time casts | Keep header, add runtime guards, fail fast on cross-origin config | Header assertion + malformed JSON test | pending |
| D33–D38 | low–medium | Tests/motion/code | Run suite and view shimmer | Expected cleanup, mobile/a11y coverage, reduced motion, accessible dialogs; actual gaps | See audit rows | Add sweep specs, guards, modal primitive, split context | New Playwright/Vitest specs | pending |

## New defects found during implementation

None yet. Add rows here immediately when a phase sweep finds a defect; do not mark a defect fixed until its regression test and commit hash are recorded.

---

## Current verification — `feat/mongodb-premium-redesign` @ `2357e51` (updated after gated fixes)

Scope: two stages. Stage 1 was a read-only reconciliation of F1–F8. Stage 2 applied only frontend, test, CI and truthful-copy fixes in this branch. The historical snapshot above is preserved. No backend, persistence, database, data-migration, Compose volume, Terraform apply, push, merge or deploy occurred. Hosted CI is **NOT VERIFIED**. The full local evidence index is `docs/qa/evidence/gate1/README.md`.

### Command results after the applied fixes

| Command | Exit | Result | Status |
|---|---:|---|---|
| `npm ci` (baseline) | 0 | 247 packages; 0 vulnerabilities | PASS — Local |
| `npm run lint` | 0 | no findings | PASS — Local |
| `npm run typecheck` | 0 | no findings | PASS — Local |
| `npm test` | 0 | 29 files / 98 tests passed | PASS — Local |
| `npm run check:contrast` | 0 | 54 pairs; 0 failures | PASS — Local |
| `npm run build` | 0 | built in 1.39 s | PASS — Local |
| `npm run check:bundle` | 0 | 96,456 / 184,320 gzip bytes | PASS — Local |
| `npm run check:csp` (fresh `dist`) | 0 | 105 source files + `dist` scanned | PASS — Local |
| `npm run check:deps` | 0 | exact pins present | PASS — Local |
| `npm run check:traceability` | 0 | Pass=58, Blocked=5 | PASS — Local |
| `npm run check:evidence` | 0 | phase C/D evidence present | PASS — Local |
| Guard E2E (4 spec files, Chromium) | 0 | 22 passed | PASS — Local |
| `keyboard-motion.spec.ts` (Chromium) | 0 | 6 passed | PASS — Local |
| `sweeps.spec.ts`, full 7-viewport × 2-theme × 2-project matrix | 0 | 140 passed | PASS — Local |
| `docker compose config --quiet` | 0 | Compose parses | PASS — Local CLI only |
| Backend build/tests | — | no tracked `mvnw`/`gradlew`, no system `mvn` | BLOCKED |
| Docker daemon / full-stack E2E | — | daemon unreachable at `npipe:////./pipe/dockerDesktopLinuxEngine` | BLOCKED |
| Firefox/WebKit local Playwright | — | only Chromium binaries installed locally | BLOCKED locally |
| Hosted CI, run `46170313377`, ZAP, Nginx runtime header, scanners, field INP | — | no local artifact / tool unavailable | NOT VERIFIED or BLOCKED |

### Reported defect verification and current disposition

| ID | Current status | Finding and evidence |
|---|---|---|
| F1 | **FIXED locally**; hosted run **NOT VERIFIED** | `.github/workflows/ci.yml` now installs `chromium firefox webkit` and sets `E2E_BROWSERS: chromium,firefox,webkit`; `apps/web/package.json` installs all three. `apps/web/e2e/shopper.spec.ts` now uses `getByLabel('Password', { exact: true })`, removing the strict-mode ambiguity with `Show/Hide password`. No local artifact exists for hosted run `46170313377`. |
| F2a | **FIXED** | `apps/web/e2e/keyboard-motion.spec.ts` now asserts the skip link is first, focus is visible, the forward cycle closes, and `Shift+Tab` from the brand returns to the skip link. Chromium result: 6/6 passed. Firefox/WebKit runtime remains BLOCKED locally. |
| F2b | **FIXED** (“weak verification/preload gap”); original “fonts absent” claim **REFUTED** | `apps/web/index.html` preloads all three self-hosted variable fonts. `apps/web/e2e/links-assets.spec.ts` awaits `document.fonts.ready`, asserts six family/weight checks (`400/700` Inter, `600/800` Space Grotesk, `400/700` JetBrains Mono), and asserts `CSS.supports('color', 'color-mix(in oklab, red, blue)')`. Font files exist in `apps/web/public/fonts/`. |
| F2c | **REFUTED** | 54 token pairs pass `npm run check:contrast`; Phase D Lighthouse reports no `color-contrast` items. Historical Phase-A failures remain historical. A new motion-off transition defect was found and fixed separately (see below). |
| F2d | **FIXED** | `apps/web/public/favicon.svg` and the mock SVG now declare root `width="64" height="64"`. No production `data:image/svg+xml` had been found. |
| F2e | **FIXED** | `.github/workflows/ui-redesign-verification.yml` job was renamed `ui-smoke-mocked`; the misleading “full-stack” checkout step was replaced by a non-gating mocked Chromium smoke. The gating full-stack path remains in `.github/workflows/ci.yml`. |
| F3 | **CONFIRMED** locally; hosted run and INP **BLOCKED/NOT VERIFIED** | `docs/qa/evidence/phase-d/lighthouse/summary.json:24,42-43,61-62` still records mobile LCP failures on `/` (3079.7892 ms), `/platform` (3556.6545 ms, performance 80) and `/catalog` (3462.4218 ms, performance 78). LCP keyframes now keep content painted from the first frame, but no new Lighthouse run was executed; these rows are not converted to PASS. |
| F4 | **FIXED** | `apps/web/src/content/projectStatus.ts` is the single source for truthful status copy; `AppShell.tsx`, `MobileNav.tsx`, `Footer.tsx`, `Architecture.tsx`, `PlatformShowcase.tsx`, `Diagrams.tsx` and `OverviewShowcase.tsx` now use it. |
| F5 | **CONFIRMED / handled by labelling** | Historical documents retain their original commit/date and receive additive “Current verification” sections. `docs/09-testing/FINAL_VALIDATION_MATRIX.md` was pre-existing user work and was preserved. |
| F6 | **Configuration VERIFIED in source; current scan results NOT VERIFIED** | Backend/infra scanner configuration and base images were inventoried for `docs/migration/00-baseline-audit.md`. No scanner binary or hosted report is available locally. |
| F7 | **Configuration VERIFIED in source; current scan results NOT VERIFIED** | Web builder `node:24.22.0-alpine3.24`, production `nginx:1.31.8-alpine3.24`, API builder `maven:3.9.11-eclipse-temurin-25`, runtime `eclipse-temurin:25.0.5_8-jre-alpine-3.24` are tag-pinned in source, not digest-pinned. A fresh Trivy/ZAP result was not run locally. |
| F8 | **REFUTED** for public web copy | Case-insensitive search under `apps/web` found no `hcl` matches. `HCL` remains only in developer documentation; `.tf` files were not deleted or renamed. Public copy says “Terraform infrastructure as code”. |

### Additional defects found and fixed during this task

| Defect | Root cause | Fix | Regression evidence |
|---|---|---|---|
| Horizontal overflow at 320 px on all five swept routes in `chromium-desktop` | `.breadcrumb` could not shrink, so the fixed-width `.env-pill` pushed `document.scrollWidth` past the viewport | `.breadcrumb { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }` and `.env-pill { flex: 0 0 auto; }` in `apps/web/src/styles/components.css` | `e2e-sweeps-320-rerun.log`: 20/20 passed; final full sweep 140/140 |
| Intermittent axe color-contrast failures at 2560 px dark | `html[data-motion='off'] *` used `animation-duration: 0.01ms` instead of fully stopping animations, leaving a transient inherited black during animation sampling | `html[data-motion='off'] *` now uses `animation: none !important; transition: none !important` in `apps/web/src/styles/base.css`; keyboard test requires `animationName === 'none'` and duration `0` | `e2e-sweeps-2560-rerun.log`: 20/20 passed; `e2e-keyboard-final.log`: 6/6 passed; final full sweep 140/140 |
| LCP-related keyframes could hide content from the first frame | `route-in`, `reveal-in`, `cr-visual-reveal` and `cr-visual-image-in` started at `opacity: 0` | Keyframes now stay at `opacity: 1` while moving/clipping; no new LCP measurement is claimed | Static source review; Phase D performance numbers remain BLOCKED/failed as recorded |
| Lenis used a private `requestAnimationFrame` loop while GSAP had no shared ticker integration | `useLenis.ts` created its own RAF loop and never called `gsap.ticker` or `ScrollTrigger.update` | `useLenis.ts` now drives Lenis from the single global `gsap.ticker`, maps GSAP seconds to Lenis milliseconds, forwards Lenis scroll to `ScrollTrigger.update`, and removes the ticker callback/scroll listener on cleanup; page-level Lenis mocks were updated with `on/off` | `motion-ticker-unit.log`: 7/7 passed; full `unit.log`: 98/98 passed; guarded E2E 22/22; full sweep 140/140 |

All fixes are uncommitted on the feature branch. No defect status above implies a commit hash because no commit was created in this task.
