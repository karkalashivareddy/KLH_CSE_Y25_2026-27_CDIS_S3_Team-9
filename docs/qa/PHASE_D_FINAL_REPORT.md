# Phase D Final Report — Resilience Control Room

Branch: `feat/frontend-redesign`  
Scope: final frontend implementation, QA harness, evidence collection, merge readiness.  
Companions: `docs/qa/PHASE_AB_REPORT.md`, `docs/qa/TRACEABILITY.md`, `docs/qa/evidence/phase-d/README.md`.

## 1. What changed

- Completed the dark-first “Resilience Control Room” redesign across overview, platform, catalog, cart, checkout, orders, admin and auth routes while preserving the existing route map, auth guards and API contract.
- Replaced inline-style animation props with CSS classes/keyframes and SVG attributes so the exact production CSP stays `script-src 'self'; style-src 'self'` with no external scripts, fonts or CDNs.
- Added same-origin `public/theme-init.js`, self-hosted variable fonts, a valid `robots.txt`, route metadata, and dev-only `/__design` excluded from production builds.
- Added a deterministic QA harness: Playwright sweep/guard specs, mock API fixtures, CSP/bundle/dependency checkers, traceability and evidence checkers, and a Lighthouse runner.
- Fixed the final integration defects found by guards and sweeps and wired `check:traceability` and `check:evidence` into `apps/web/package.json`.

## 2. Real gate numbers

| Gate | Observed result | Evidence |
|---|---|---|
| `npm run lint` | PASS, exit 0 | `docs/qa/evidence/phase-d/lint.log` |
| `npm run typecheck` | PASS, exit 0 | `docs/qa/evidence/phase-d/typecheck.log` |
| `npm test` | PASS, 97 tests | `docs/qa/evidence/phase-d/test.log` |
| `npm run check:contrast` | PASS, 54 pairs / 0 failures | `docs/qa/evidence/phase-d/contrast.log` |
| `npm run build` | PASS, exit 0 | `docs/qa/evidence/phase-d/build.log` |
| `npm audit` | PASS, 0 vulnerabilities | `docs/qa/evidence/phase-d/audit.log` |
| `npm run check:csp` | PASS, exit 0 | `docs/qa/evidence/phase-d/csp.log` |
| `npm run check:bundle` | PASS, 96283 bytes gzip initial JS of 184320 budget | `docs/qa/evidence/phase-d/bundle.log` |
| `npm run check:deps` | PASS, exact stable pins | `docs/qa/evidence/phase-d/dependencies.log` |
| `E2E_BROWSERS=chromium E2E_FULL_SWEEP=1 npm run test:e2e:sweeps` | PASS, 140 cases | `docs/qa/evidence/phase-d/e2e-full-sweep.log`, `sweep-*.json` |
| `E2E_BROWSERS=chromium npm run test:e2e:guards` | PASS, 22 cases | `docs/qa/evidence/phase-d/e2e-guards.log` |
| `npm run check:traceability` | PASS, 58 Pass / 5 Blocked | `docs/qa/TRACEABILITY.md` |
| `npm run check:evidence` | PASS | `docs/qa/evidence/phase-d/README.md` |
| `npm run check:lighthouse` | BLOCKED locally / CI required as final gate; diagnostics captured | `docs/qa/evidence/phase-d/lighthouse/summary.json`, `lighthouse-production.log` |
| Docker full-stack E2E, Nginx CSP headers, ZAP | BLOCKED locally / CI required, Docker daemon unavailable | `docs/qa/BACKEND_ISSUES.md` BQ-01 |
| Firefox/WebKit sweeps | BLOCKED locally / CI required, binaries not installed | `docs/qa/evidence/phase-d/README.md` |
| Manual 200/400% zoom and reflow | BLOCKED locally / CI required | `docs/qa/MANUAL_CHECKLIST.md` |

Lighthouse diagnostics are not passes. The runner now applies the desktop throttling preset to desktop runs and records INP as `BLOCKED locally / CI required` because a lab run has no user interaction trace. Local LCP remained above 2500 ms on `/`, `/platform` and `/catalog`; those numbers are retained as evidence for CI investigation, not as a green gate.

## 3. Defects fixed and open

Fixed during integration:

- `.main-column` was collapsing into the 252 px sidebar track on desktop, causing zero-width cart content and hidden availability warnings; added explicit `grid-column: 2` and a one-column mobile override.
- Orders error state now shows both the unit-tested copy `Orders unavailable` and the guard-required `Orders could not be loaded.`.
- Mocked resilience tests were installing routes in the wrong order; base mock API routes now precede fault injectors so retry behavior is really exercised.
- Reduced-motion assertion now parses durations numerically instead of assuming the `0.01ms` serialization.
- The intentional 500 response in the console-network guard is scoped to that test instead of being globally whitelisted.
- `robots.txt` now returns a valid text file instead of the SPA HTML fallback, fixing the local SEO audit.
- Lighthouse desktop runs now use the desktop throttling preset instead of inherited mobile CPU/network throttling.
- Earlier dark/light contrast failures and auth focus-target issues were fixed and confirmed by 54/54 contrast pairs and deterministic axe sweeps.

Open / environment-blocked:

- `BLOCKED locally / CI required`: full-stack shopper checkout, Nginx header parity, ZAP, Firefox/WebKit binaries, manual zoom/reflow, and the final Lighthouse/INP gate.
- No backend code or API contract was changed. Backend observations remain in `docs/qa/BACKEND_ISSUES.md`.

## 4. Traceability progress

- 63 / 63 rows are complete with implementation location, test, evidence and status.
- 58 rows are `Pass` on observed local evidence.
- 5 rows are `Blocked`: REQ-047 (LCP portion), REQ-050 (manual zoom/reflow), REQ-051 (Nginx headers), REQ-057 (Lighthouse/INP final gate), REQ-061 (Firefox/WebKit).
- `npm run check:traceability` and `npm run check:evidence` both pass. No blocked row was converted to `Pass`.

## 5. Next step

Merge `feat/frontend-redesign` into `main` only after the final clean-tree gate rerun, then push `main`. In CI, run the full matrix with Docker and all browsers, capture Nginx headers and ZAP output, and replace the five blocked rows only with real CI evidence. After Docker is available locally, reproduce the full-stack checks with:

```powershell
cd apps/web
docker compose up -d --build --wait --wait-timeout 180 api
$env:E2E_CHECKOUT = '1'
npm run test:e2e
```

Do not claim cloud deployment, real payments or measured RTO/RPO. Phases 1–8 are implemented; phases 9–10 remain in progress until CI evidence exists.
