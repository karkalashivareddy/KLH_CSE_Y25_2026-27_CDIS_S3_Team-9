# GATE-1 local evidence index

Branch: `feat/mongodb-premium-redesign` · base/current HEAD: `2357e5147485a634d983e536b12233d712ecac35` · no commit, push, merge, PR or deploy on this branch.

All commands below were run from `apps/web` unless stated otherwise. Each status records the actual local result. Nothing here is a hosted CI result.

## Commands executed locally

| Command | Exit | Output summary | Status | Locality |
|---|---:|---|---|---|
| `npm ci` | 0 | 247 packages; 0 vulnerabilities | PASS | Local |
| `npm run lint` | 0 | no findings | PASS | Local — `lint.log` |
| `npm run typecheck` | 0 | no findings | PASS | Local — `typecheck.log` |
| `npm test` | 0 | 29 files / 98 tests passed | PASS | Local — `unit.log` |
| `npm run check:contrast` | 0 | 54 pairs; 0 failures | PASS | Local — `contrast.log` |
| `npm run build` | 0 | built in 1.39 s | PASS | Local — `build.log` |
| `npm run check:bundle` | 0 | initial route JS 96,456 / 184,320 gzip bytes | PASS | Local — `bundle.log` |
| `npm run check:csp` | 0 | 105 source files + `dist` scanned | PASS | Local — `csp.log` |
| `npm run check:deps` | 0 | exact pins and docs reference present | PASS | Local — `deps.log` |
| `npm run check:traceability` | 0 | Pass=58, Blocked=5 | PASS | Local — `traceability.log` |
| `npm run check:evidence` | 0 | phase C gate logs and phase D evidence present | PASS | Local — `evidence.log` |
| `$env:E2E_BROWSERS='chromium'; npx playwright test e2e/console-network.spec.ts e2e/keyboard-motion.spec.ts e2e/links-assets.spec.ts e2e/resilience.spec.ts --workers=2` | 0 | 22 passed | PASS | Local Chromium — `e2e-guards-final.log` |
| `$env:E2E_BROWSERS='chromium'; npx playwright test e2e/keyboard-motion.spec.ts --workers=2` | 0 | 6 passed | PASS | Local Chromium — `e2e-keyboard-final.log` |
| `$env:E2E_BROWSERS='chromium'; $env:E2E_FULL_SWEEP='1'; npx playwright test e2e/sweeps.spec.ts --workers=2` | 0 | 140 passed (5 routes × 2 themes × 7 viewports × 2 projects) | PASS | Local Chromium — `e2e-sweeps-final.log` |
| `docker compose config --quiet` | 0 | Compose file parses | PASS | Local CLI only; daemon not required |

### Targeted regression reruns

| Command | Exit | Result | Evidence |
|---|---:|---|---|
| `... npx playwright test e2e/sweeps.spec.ts --grep '320x700' --workers=2` | 0 | 20 passed after topbar breadcrumb shrink fix | `e2e-sweeps-320-rerun.log` |
| `... npx playwright test e2e/sweeps.spec.ts --grep '2560x1440' --workers=2` | 0 | 20 passed after motion-off fix | `e2e-sweeps-2560-rerun.log` |
| `npx vitest run src/hooks/useLenis.test.tsx src/components/showcase/OrderStory.test.tsx` | 0 | 7 passed after restoring the single global GSAP ticker | `motion-ticker-unit.log` |

The first full unit run after the ticker change failed with 7 tests because two page-level mocks lacked `Lenis.on/off`. Those mocks were corrected and the full suite was rerun cleanly (`unit.log`, 98 passed). No failed run is represented as PASS.

Earlier failed runs are retained as `e2e-sweeps.log` (10 × 320 px overflow), `e2e-guards-rerun.log` (keyboard cycle follow-up), and earlier full-sweep failures were overwritten only after clean reruns. Failures are documented in `docs/qa/DEFECTS.md`; no failed status was converted to PASS without a passing rerun.

## Not locally verified / blocked

| Check | Status | Reason |
|---|---|---|
| Hosted GitHub Actions run `46170313377` and current hosted CI | NOT VERIFIED | No local artifact for that run; nothing was pushed in this task |
| Backend build/tests | BLOCKED | No tracked `mvnw`/`gradlew` and no system `mvn`; Java 25 present |
| Docker daemon, full-stack Compose E2E, `shopper.spec.ts` | BLOCKED | `failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine`; no container, network or volume was created or deleted |
| Firefox / WebKit Playwright projects | BLOCKED locally | Only Chromium browser directories exist under `C:\Users\karka\AppData\Local\ms-playwright`; CI installs all three |
| Nginx production CSP header parity | NOT VERIFIED locally | Requires hosted/production-like Nginx; source policy is verified, runtime header is not |
| ZAP baseline/full scan | NOT VERIFIED locally | Scanner configuration is in source; no local ZAP result |
| Trivy / TFLint / Checkov / Gitleaks / OSV current results | NOT VERIFIED locally | Binaries NOT FOUND locally; scanner configuration was verified in source only |
| Lighthouse performance/LCP gate | BLOCKED locally | `docs/qa/evidence/phase-d/lighthouse/summary.json` records mobile LCP failures on `/` (3079.7892 ms), `/platform` (3556.6545 ms) and `/catalog` (3462.4218 ms) |
| Field INP | BLOCKED locally / CI required | `apps/web/scripts/run-lighthouse.mjs:113-118` explicitly marks it blocked locally |
| `cdis webpage.docx` filename/content search | NOT FOUND | Case-insensitive repository search completed; not a blocked check |

## Evidence-handling note

`apps/web/e2e/fixtures/evidence.ts:27-32` writes sweep JSON into `docs/qa/evidence/phase-d`. Those tracked historical snapshots were restored to `HEAD` after the final sweep; current GATE-1 evidence is the log set in this directory plus Playwright artifacts under `apps/web/test-results/artifacts`. Do not replace historical Phase D evidence with current run output.

`docs/09-testing/FINAL_VALIDATION_MATRIX.md` contained a pre-existing uncommitted user edit at task start. It was preserved and is excluded from any commit.
