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

## CI-Required / Blocked Locally Checks

These checks must **not** be faked as passing locally. They are **BLOCKED locally / CI required** unless the stated environment is available.

| Check | Status | Requirement | Evidence |
|---|---|---|---|
| Full-stack shopper E2E (`e2e/shopper.spec.ts` checkout flows) | BLOCKED locally / CI required | Docker Compose + live backend API + seeded disposable data; set `E2E_CHECKOUT=1` only in that environment. Default local runs must keep checkout tests skipped. | Playwright report/artifacts in CI |
| Firefox/WebKit browser binaries | BLOCKED locally / CI required when not installed | Install with `npx playwright install firefox webkit` or run in CI image with browsers preinstalled. | Playwright project logs |
| Nginx CSP headers / production header parity | BLOCKED locally / CI required | Run against built web served by Nginx config (`nginx.conf`/Docker). Vite dev server headers are not authoritative. | Header capture / ZAP report |
| OWASP ZAP baseline/active scan | BLOCKED locally / CI required | Running app + ZAP tooling in CI/security environment. | `docs/qa/evidence/phase-d/zap/` (CI) |
| Lighthouse against deployed/CI-stable app | BLOCKED locally / CI required when app/API unavailable or Lighthouse unresolved | Resolvable Lighthouse 13.6.0 + Chrome + reachable app routes; script exits code 2 with exact reason when blocked. | `docs/qa/evidence/phase-d/lighthouse/*.json,*.html,summary.json` |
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