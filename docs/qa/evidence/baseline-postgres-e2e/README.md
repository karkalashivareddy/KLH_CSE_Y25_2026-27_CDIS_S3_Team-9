# Full-stack PostgreSQL E2E baseline

**Result: PASS — 54 passed, 0 failed, 0 skipped, 0 flaky** on commit `76230c5`, branch `feat/mongodb-premium-redesign`, 2026-11-30.

Command executed:

```powershell
$env:E2E_CHECKOUT='1'
$env:E2E_BROWSERS='chromium'
$env:E2E_API_TARGET='http://127.0.0.1:18090'
npm run test:e2e -- --reporter=list,json
```

The API was the isolated Compose project `cr-e2e-baseline`, published on host port `18090`, with its own PostgreSQL volume. The fixture `apps/web/e2e/fixtures/seed-catalog.sql` was applied immediately before the passing run; it restored the synthetic product to 5 available units.

## Evidence files

- `run.txt` — full list-reporter output, environment, commit SHA and exit code (`0`).
- `results.json` — raw Playwright JSON report.
- `summary.txt` — all 54 executed test names, projects, statuses and aggregate counts.
- `seed-final.txt` — seeding output for the passing run.
- `typecheck.txt` — `npm run typecheck` exit `0` after the E2E fixes.
- `seed-catalog.txt`, `seed-rerun.txt`, `seed-isolated.txt` — earlier fixture applications.

## Failures found and fixed during baseline setup

| Observed failure | Root cause | Resolution |
| --- | --- | --- |
| 3 failures on first two runs: over-stock warning absent; one registration timeout | Host port `8080` was occupied by a pre-existing `cloudresilience` stack, so Vite proxied to a different database; the cart test also filled the quantity without committing it | Added `E2E_API_TARGET` override in `vite.config.ts`; ran the isolated API on `18090`; pressed Enter after filling quantity (`shopper.spec.ts`) |
| 6 registration/checkout failures with `403 Invalid CORS request` | The newly built API's default `APP_CORS_ALLOWED_ORIGINS` was empty, so the Vite origin `http://127.0.0.1:5174` was rejected | Added local dev origins to `compose.yaml`; recreated API and reran |
| Stock availability drift between repeated runs | Checkout tests consume the shared synthetic inventory | Reapplied the seed fixture before the final run; seed output retained |

No application-level rate limiting, new dependency, or persistence change was introduced. The earlier `FINAL_VALIDATION_MATRIX.md` was not modified.

## Scope

This is a **full-stack baseline on Chromium desktop and mobile only**. Firefox/WebKit matrix, scanners, Lighthouse, screenshots, S5 design and M2 prerequisites are separate steps.
