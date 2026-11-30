# Premium frontend baseline and prompt reconciliation

**Current verification date:** 2026-11-30  
**Branch / HEAD:** `feat/mongodb-premium-redesign` @ `2357e5147485a634d983e536b12233d712ecac35`  
**Status:** source-verified baseline; no commit, push, merge or deploy on this branch.

## 1. Prompt reconciliation

- The full-stack prompt remains authoritative for **scope**: PostgreSQL-to-MongoDB migration planning, backend/API contracts, infrastructure, CI and gate discipline.
- The premium frontend prompt supplies **detail only** for design, motion, assets, responsive behavior and accessibility. It does not authorize backend, persistence, database or deployment changes.
- Execution order remains: GATE-1 baseline and plan → explicit approval → M1–M6 migration → GATE-2 cutover → premium frontend → responsive/a11y/motion/perf → security → docs/screenshots/final verification.
- This document records the current frontend baseline before that later premium work. No premium redesign is claimed as complete here.

## 2. Design system

**VERIFIED IN SOURCE — tokens are centralized.** Dark/light colors, typography scale, 4 pt spacing rhythm, geometry, motion durations/easings/stagger and z-index are defined in `apps/web/src/styles/tokens.css:1-125` (colors `:3-62`, typography `:64-81`, spacing `:83-95`, geometry `:97-105`, motion `:107-116`, z-index `:118-124`). Stylesheet import order is in `apps/web/src/main.tsx:5-13`.

**VERIFIED IN SOURCE — fonts are self-hosted.** Variable WOFF2 files and weights are declared in `apps/web/src/styles/fonts.css:1-24`: Inter `100 900`, Space Grotesk `300 700`, JetBrains Mono `100 800`, all with `font-display: swap`. All three are preloaded in `apps/web/index.html:18-20`. `apps/web/e2e/links-assets.spec.ts:19-39,69-80` asserts actual loading for Inter 400/700, Space Grotesk 600/800 and JetBrains Mono 400/700.

**VERIFIED IN SOURCE — contrast is mechanical.** `apps/web/scripts/check-contrast.mjs:5-18,20-76` parses `tokens.css`, computes WCAG ratios and fails on violations; the script is wired at `apps/web/package.json:21`. Final local run: 54 pairs, 0 failures.

**VERIFIED IN SOURCE — layout and responsive system.** Shell/grid/container rules are in `apps/web/src/styles/components.css:153-155,245,291-299`, with breakpoints at `:469-492`. Commerce grids break at `routes-commerce.css:20-41,65-93,165-190`; marketing/showcase breakpoints are in `visuals.css:525-540` and `showcase.css:274-299`. Body base is in `base.css:1-44`.

**VERIFIED IN SOURCE — glass/gradient primitives.** `.gradient-text`, `.glass`, `.gradient-border` and aurora gradients are defined progressively in `base.css:204-262`. `VisualFrame` provides labelled, aria-described decorative containers and `Aurora` visuals in `components/showcase/Effects.tsx:16-28`; usages appear in `OverviewShowcase.tsx:100,114,124,142,212` and `PlatformShowcase.tsx:63`.

## 3. Motion system

**VERIFIED IN SOURCE — dependencies are pinned and non-duplicated.** `@gsap/react 2.1.2`, `gsap 3.15.1`, `lenis 1.3.27` and `motion 14.14.0` are exact pins in `apps/web/package.json:29-43`.

**VERIFIED IN SOURCE — one GSAP/ScrollTrigger implementation.** The only production GSAP story is `apps/web/src/components/showcase/OrderStory.tsx:1-3,15-18`: one `gsap.matchMedia` (`:31`), one paused timeline (`:34`), one `ScrollTrigger.create` (`:40-48`), and `media.revert()` cleanup (`:50-57`). Tests assert one desktop trigger and zero leaks after 20 mount/unmount cycles (`OrderStory.test.tsx:105-141`).

**VERIFIED IN SOURCE — one Lenis factory with route-scoped call sites.** `apps/web/src/hooks/useLenis.ts:8-39` is the only Lenis constructor. Smooth scrolling is limited to `/` and `/platform` (`:8-14`). Call sites are `PlatformShowcase.tsx:2,21` and `OverviewShowcase.tsx:13,150`; route/motion scoping is asserted in `useLenis.test.tsx`.

**VERIFIED IN SOURCE — single global GSAP ticker restored.** `useLenis.ts:27-38` drives Lenis from `gsap.ticker.add(onTick)`, converts GSAP seconds to Lenis milliseconds (`:29`), forwards Lenis scroll to `ScrollTrigger.update()` (`:30-31`), and removes the ticker callback and scroll listener on cleanup (`:34-37`). There is no private `requestAnimationFrame` loop in this hook. `useLenis.test.tsx` asserts no private RAF use, a `1.5 s` tick becomes `1500 ms` for Lenis, scroll updates reach ScrollTrigger, and 20 route changes leave zero ticker callbacks/listeners. Focused command: `npx vitest run src/hooks/useLenis.test.tsx src/components/showcase/OrderStory.test.tsx` → 7 passed, exit 0 (`docs/qa/evidence/gate1/motion-ticker-unit.log`).

**VERIFIED IN SOURCE — reduced motion is applied before React.** The same-origin external script `apps/web/public/theme-init.js:1-33` reads stored theme/motion and `prefers-reduced-motion` and sets `data-theme`, `data-theme-setting` and `data-motion` before the app module. It is loaded first in `index.html:21-26`. React state follows in `ThemeProvider.tsx:43-44,67-68,85-87`; `MotionProvider.tsx:5-8` uses `MotionConfig reducedMotion="always"` when paused; eligibility is gated in `motion/useMotionAllowed.ts:3-5` and `hooks/useMotionGate.ts:16-47`.

**VERIFIED IN SOURCE — Pause Motion really stops motion.** `base.css:344-366` now uses `animation: none !important; transition: none !important` under `html[data-motion='off']`; visuals-specific suppression is at `visuals.css:542-561`; the control is at `components/layout/MotionToggle.tsx:5-21`. `e2e/keyboard-motion.spec.ts:104-138` requires `animationName === 'none'` and duration `0`, plus visible content. Chromium result: 6/6 passed.

**VERIFIED IN SOURCE — LCP-safe keyframes and no overflow masking.** `visuals.css:186-194` keeps reveal/image keyframes at `opacity: 1` from the first frame. `base.css:44` explicitly forbids body `overflow-x` hidden/clip; `e2e/sweeps.spec.ts:61-72,100-101` detects real overflow and asserts computed body `overflow-x` is `visible`. Local 320 px and 2560 px regressions passed (20/20 each); the final full 140-test sweep passed.

**NOT VERIFIED / BLOCKED — performance.** Existing `docs/qa/evidence/phase-d/lighthouse/summary.json:24,42-43,61-62` still records mobile LCP failures on `/` (3079.7892 ms), `/platform` (3556.6545 ms, performance 80) and `/catalog` (3462.4218 ms, performance 78). INP is explicitly `BLOCKED locally / CI required` (`:110-119`; `apps/web/scripts/run-lighthouse.mjs:113-118`). No new Lighthouse run was executed; no failed row was converted to PASS.

## 4. CSP-safe implementation

**VERIFIED IN SOURCE — exact policy location.** `apps/web/nginx.conf:7` sets: `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self'; img-src 'self' https: data:; font-src 'self' data:; connect-src 'self'`. Headers are copied into the production image at `apps/web/Dockerfile:13-18`. Runtime header parity is **NOT VERIFIED** locally because the Docker daemon is unavailable.

**VERIFIED IN SOURCE — checker and same-origin assets.** `apps/web/scripts/check-csp-source.mjs:8-20,54-63,76,97-105` scans `src`, `index.html` and `dist`, rejects inline scripts/styles, event handlers, `javascript:`, `eval`, `new Function`, `unsafe-inline`/`unsafe-eval`, external hosts and non-exempt external scripts. `index.html:21-26` loads only `/theme-init.js` and `/src/main.tsx`; `theme-init.js:1` is the explicit exception. `links-assets.spec.ts:10-17,45-67` checks links, images, manifest, icon and OG image are same-origin. `console-network.spec.ts:5-22` guards runtime console/page/request/CSP/external-origin violations.

**VERIFIED IN SOURCE — no unsafe HTML injection.** A read-only source scan found no `dangerouslySetInnerHTML`, inline `style={{`, `javascript:`, `onclick=`, `onload=`, `unsafe-inline` or `unsafe-eval` in `apps/web/src`. Static SVG evidence is `public/favicon.svg:1-5`; the fixture SVG now also has root `width="64" height="64"`. Local CSP check: 105 source files plus `dist` scanned, exit 0.

## 5. Accessibility

**VERIFIED IN SOURCE — keyboard invariants.** Skip link and focusable main target are at `components/layout/AppShell.tsx:39-40,84`; focus style at `base.css:138-153`. `keyboard-motion.spec.ts:29-47` asserts skip-link-first, Enter-to-main, visible focus, full forward cycle and `Shift+Tab` from brand back to skip link. Chromium: 6/6 passed.

**VERIFIED IN SOURCE — dialog focus management.** `components/ui/Dialog.tsx:3-57` implements focusable selection, initial focus, Tab/Shift+Tab wrapping, Escape, body overflow restoration and focus restore; semantics are at `:62`. `MobileNav.tsx:24-29` uses it; `keyboard-motion.spec.ts:76-102` verifies trap/Escape/restore.

**VERIFIED IN SOURCE — labels and roles.** Sidebar/nav labels and `aria-current` are in `AppShell.tsx:44-57`; alerts at `:74`; mobile labels at `MobileNav.tsx:27,29,36,53`; theme/motion controls at `ThemeToggle.tsx:10-15` and `MotionToggle.tsx:8-21`; decorative diagrams at `Effects.tsx:16-24`. Earlier unnecessary public-copy churn was reverted: header label remains `CloudResilience overview` and toggle labels remain their originals.

**VERIFIED IN SOURCE — axe sweep matrix.** `e2e/sweeps.spec.ts:13-37` defines five routes, seven viewports (`320x700`, `390x844`, `768x1024`, `1024x768`, `1280x720`, `1920x1080`, `2560x1440`), dark/light themes and two Chromium projects. `:74` uses WCAG 2 A/AA and WCAG 2.2 A/AA tags; `:75-107` and `e2e/fixtures/evidence.ts:5-33` record and assert overflow, console, page, request, CSP and axe results. Final local run: 140/140 passed, exit 0. Firefox/WebKit local runs remain BLOCKED; CI installs all three browsers.

## 6. Truthful public copy

**VERIFIED IN SOURCE — one status source.** `apps/web/src/content/projectStatus.ts:1-22` is marked as a snapshot, not live telemetry, and states phases 1–8 implemented, 9–10 in progress, no cloud/AWS resources deployed, payments simulated, and RTO/RPO not measured. All public usages import it: `AppShell.tsx:6,75,82`, `Footer.tsx:3,13`, `MobileNav.tsx:6,55`, `Architecture.tsx:4,12-14`, `PlatformShowcase.tsx:4,29`, `Diagrams.tsx:1,112,114`, `OverviewShowcase.tsx:14,181,184,222`.

**VERIFIED IN SOURCE — no fake claims.** Checkout states simulated payment/no real charge/no real refund (`orders.tsx:154,162,213-214,226-227`; `OrderStory.tsx:12,65`). Meta description says no cloud resources and simulated payments (`index.html:8`). Architecture says local API/engineering demo, no deployed cloud and no availability claim (`Architecture.tsx:10,17,21`). Platform says no live cloud telemetry (`PlatformShowcase.tsx:28,40`). Overview scopes live signal to `GET /api/v1/health` and shows zero AWS resources/unmeasured RTO/RPO (`OverviewShowcase.tsx:47,126,180-187,192,215`). No HCL/Terraform files exist under `apps/web`; remaining Terraform mentions are explanatory developer/public copy only.

## 7. CI browser coverage and gating

- `ci.yml:57-59` installs `chromium firefox webkit`; `:64-69` runs gating full-stack shopper/checkout/insufficient-stock journeys with `E2E_BROWSERS: chromium,firefox,webkit`; `:70-78` uploads browser artifacts.
- `ui-redesign-verification.yml:57-63` runs mocked sweeps/guards; `:109-110,123-129` names the smoke `ui-smoke-mocked` / `UI smoke (mocked API, non-gating)` with `continue-on-error: true`. The misleading “full-stack” smoke label was removed; gating full-stack coverage stays in `ci.yml`.
- `apps/web/package.json:17` installs all three browsers for `test:e2e:install`; `playwright.config.ts:6-10,22-43,57-60` defines the project filter/fallback.
- Hosted GitHub Actions results for this branch are **NOT VERIFIED** locally.

## 8. Local verification results

| Command | Exit | Output | Status |
|---|---:|---|---|
| `npm ci` | 0 | 247 packages; 0 vulnerabilities | PASS — Local |
| `npm run lint` | 0 | no findings | PASS — Local |
| `npm run typecheck` | 0 | no findings | PASS — Local |
| `npm test` | 0 | 29 files / 98 tests passed | PASS — Local |
| `npm run check:contrast` | 0 | 54 pairs; 0 failures | PASS — Local |
| `npm run build` | 0 | built in 1.39 s | PASS — Local |
| `npm run check:bundle` | 0 | 96,456 / 184,320 gzip bytes | PASS — Local |
| `npm run check:csp` | 0 | 105 source files + `dist` scanned | PASS — Local |
| `npm run check:deps` | 0 | exact pins present | PASS — Local |
| `npm run check:traceability` | 0 | Pass=58, Blocked=5 | PASS — Local |
| `npm run check:evidence` | 0 | phase C/D evidence present | PASS — Local |
| Guard E2E, Chromium | 0 | 22 passed | PASS — Local |
| Keyboard/motion E2E, Chromium | 0 | 6 passed | PASS — Local |
| Full responsive/axe sweep, Chromium | 0 | 140 passed | PASS — Local |
| `docker compose config --quiet` | 0 | Compose parses | PASS — Local CLI only |

Full commands, exit codes and logs are indexed in `docs/qa/evidence/gate1/README.md`. Blocked/not-verified items: backend build/tests (no Maven wrapper/binary), Docker daemon and full-stack E2E, Nginx runtime CSP header parity, ZAP/scanners, Firefox/WebKit local Playwright, hosted CI, Lighthouse LCP gate and field INP.

## 9. Design-system consolidation pass (2026-11-30, Step 3a)

**Hard-coded colour scan of `apps/web/src`:** no palette literal (`#rrggbb`, `rgb()`) appears in any `.tsx`/`.ts` component. All component colour usage already resolves through `tokens.css`. The master-prompt token values are present verbatim: dark `--bg-void #070B12`, `--bg-base #0A0F1A`, `--surface-1 #0F1626`, `--surface-2 #141C30`, `--surface-3 #1B2540`, `--border #243049`, `--text #E8EEF9`, `--text-2 #A3B1CC`, `--primary #2DD4BF`, `--secondary #4F8CFF`, `--violet #8B7CFF`, `--success #34D399`, `--warning #F5B544`, `--danger #FF5C7A`; light equivalents are at `tokens.css:37-57`. Spacing (4 pt rhythm), type scale, radii, z-index and motion durations/easings/stagger are at `tokens.css:64-124`.

**Four remaining literal colour tokens** were mask paint values in CSS, not theme colours: `base.css:248,285` and `visuals.css:54,153` used bare `#000`. They now use the single `--mask-solid: #000000` token defined in `tokens.css:107-108`. No visual change is intended.

**Verification after the pass:** `npm run lint` 0, `npm run typecheck` 0, `npm test` 29 files / 98 tests, `npm run check:contrast` 54 pairs / 0 failures (dark and light), `npx playwright test e2e/keyboard-motion.spec.ts e2e/links-assets.spec.ts --project=chromium-desktop --project=chromium-mobile` 8/8 passed. No dependency, route, guard, API contract or E2E hook was changed.
