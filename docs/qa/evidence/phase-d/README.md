# Phase D QA Evidence Harness

This directory holds deterministic evidence produced by the Phase D frontend QA harness owned by the QA/evidence worker. Files in this directory should be created by scripts/tests, not hand-edited.

## Ownership

Owned files:
- `apps/web/playwright.config.ts`
- `apps/web/e2e/**/*` (preserving `apps/web/e2e/shopper.spec.ts` behavior/assertions)
- `apps/web/scripts/**/*` except `apps/web/scripts/check-contrast.mjs`
- `docs/qa/evidence/phase-d/README.md`

## Local / Mocked Checks (can run without Docker/API)

Run from `apps/web` unless noted.

```powershell
# Install Playwright Chromium only for local default runs
npm run test:e2e:install

# Parse/collect all E2E specs (no full run required while other workers edit)
npx playwright test --list

# Default local sweep (Chromium, representative routes/viewports/themes)
$env:E2E_BROWSERS='chromium'
npx playwright test e2e/sweeps.spec.ts --project=chromium-desktop

# Full matrix sweep (use in CI or dedicated local run)
$env:E2E_BROWSERS='chromium,firefox,webkit'
$env:E2E_FULL_SWEEP='1'
npx playwright test e2e/sweeps.spec.ts

# Console/network/request/CSP guard
$env:E2E_BROWSERS='chromium'
npx playwright test e2e/console-network.spec.ts --project=chromium-desktop

# Keyboard/focus/motion/reduced-motion checks
$env:E2E_BROWSERS='chromium'
npx playwright test e2e/keyboard-motion.spec.ts --project=chromium-desktop

# Links/assets/same-origin/fonts/manifest checks
$env:E2E_BROWSERS='chromium'
npx playwright test e2e/links-assets.spec.ts --project=chromium-desktop

# Resilience/error-state/idempotency-observable checks (mocked)
$env:E2E_BROWSERS='chromium'
npx playwright test e2e/resilience.spec.ts --project=chromium-desktop

# Source + dist CSP/policy scan
node scripts/check-csp-source.mjs --dist=dist

# Initial route JS gzip budget (<=180 kB gzip)
node scripts/check-bundle-budget.mjs dist

# Dependency exact-pin + docs reference check
node scripts/check-dependencies.mjs

# Lighthouse (programmatic; writes JSON/HTML reports here)
node scripts/run-lighthouse.mjs http://127.0.0.1:5174 --routes=/,/platform,/catalog,/cart,/checkout
```

## Observed local results

All commands below were run from `apps/web` on branch `feat/frontend-redesign` with the final source tree.

| Check | Observed result | Log or artifact |
|---|---|---|
| `npm run lint` | PASS, exit 0 | `lint.log` |
| `npm run typecheck` | PASS, exit 0 | `typecheck.log` |
| `npm test` | PASS, 97 tests | `test.log` |
| `npm run check:contrast` | PASS, 54 pairs / 0 failures | `contrast.log` |
| `npm run build` | PASS, exit 0 | `build.log` |
| `npm audit` | PASS, 0 vulnerabilities | `audit.log` |
| `npm run check:csp` | PASS, exit 0 | `csp.log` |
| `npm run check:bundle` | PASS, 96283 bytes gzip initial JS of 184320 budget | `bundle.log` |
| `npm run check:deps` | PASS, exact pins documented | `dependencies.log` |
| `E2E_BROWSERS=chromium E2E_FULL_SWEEP=1 npm run test:e2e:sweeps` | PASS, 140 cases | `e2e-full-sweep.log`, `sweep-*.json` |
| `E2E_BROWSERS=chromium npm run test:e2e:guards` | PASS, 22 cases | `e2e-guards.log` |
| `npm run check:traceability` | PASS, 58 Pass / 5 Blocked | root `docs/qa/TRACEABILITY.md` |
| `npm run check:evidence` | PASS, required artifacts present | this directory |
| `npm run check:lighthouse` | BLOCKED locally / CI required as final gate; diagnostics captured | `lighthouse/summary.json`, `lighthouse-production.log` |

The Lighthouse script now uses the desktop throttling preset for desktop runs and records `interaction-to-next-paint` as `BLOCKED locally / CI required` because a lab run has no user interaction trace. Local LCP remained above 2500 ms on `/`, `/platform`, and `/catalog`; scores are diagnostic only and are not a pass.

## CI-Required / Blocked Locally Checks

These checks must **not** be faked as passing locally. They are **BLOCKED locally / CI required** unless the stated environment is available.

| Check | Status | Requirement | Evidence |
|---|---|---|---|
| Full-stack shopper E2E (`e2e/shopper.spec.ts` checkout flows) | BLOCKED locally / CI required | Docker Compose + live backend API + seeded disposable data; set `E2E_CHECKOUT=1` only in that environment. Default local runs must keep checkout tests skipped. | Playwright report/artifacts in CI |
| Firefox/WebKit browser binaries | BLOCKED locally / CI required when not installed | Install with `npx playwright install firefox webkit` or run in CI image with browsers preinstalled. | Playwright project logs |
| Nginx CSP headers / production header parity | BLOCKED locally / CI required | Run against built web served by Nginx config (`nginx.conf`/Docker). Vite dev server headers are not authoritative. | Header capture / ZAP report |
| OWASP ZAP baseline/active scan | BLOCKED locally / CI required | Running app + ZAP tooling in CI/security environment. | `docs/qa/evidence/phase-d/zap/` (CI) |
| Lighthouse final performance gate | BLOCKED locally / CI required | Local diagnostics ran but LCP stayed above 2500 ms on three routes and INP cannot be measured without a CI/field interaction trace. Do not convert the diagnostic run into a pass. | `docs/qa/evidence/phase-d/lighthouse/*.json,*.html,summary.json` and `lighthouse-production.log` |
| Docker daemon / full backend API | BLOCKED locally / CI required | Not available in this workspace; do not fake passes. | CI logs |

## Evidence Naming

- Sweep evidence: `sweep-<route>-<theme>-<width>x<height>-<project>.json`
  - Example: `sweep-catalog-dark-390x844-chromium-desktop.json`
- Console/network: `console-network-<project>.json` (if emitted by future runner)
- Keyboard/motion: `keyboard-motion-<project>.json`
- Links/assets: `links-assets-<project>.json`
- Resilience: `resilience-<project>.json`
- Lighthouse: `lighthouse/<route>-<mobile|desktop>.json|html` and `lighthouse/summary.json`
- CSP/budget/deps checks: attach terminal logs in CI artifacts; local runs may store `csp-source.log`, `bundle-budget.log`, `deps.log`.

## Notes

- The harness uses Playwright route mocks for deterministic local runs. It does not require Docker.
- `shopper.spec.ts` remains full-stack oriented and keeps its existing skip conditions; it is not a local-mocked pass substitute.
- Do not weaken `scripts/check-contrast.mjs`; it remains owned by foundation/shell work.
- Do not edit `package.json`, `src/*`, `docs/qa/TRACEABILITY.md`, or `docs/qa/SPEC.md`. Coordinator should wire scripts/CI commands.