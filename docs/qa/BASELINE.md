# Phase A — Baseline Evidence

Branch: `feat/frontend-redesign`  
Baseline commit: `72bb4c8` (`docs(ui): frontend audit and baseline`)  
Working tree note: pre-existing modification to `docs/09-testing/FINAL_VALIDATION_MATRIX.md` is preserved and excluded from all redesign commits.

## 1. Commands and results

All commands were run from `apps/web` unless stated otherwise.

### `npm ci`

```text
added 231 packages, and audited 232 packages in 8s

56 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
```

### `npm run lint`

```text
> @cloudresilience/web@0.1.0 lint
> eslint .
```

Exit code `0`; no warnings or errors.

### `npm run typecheck`

```text
> @cloudresilience/web@0.1.0 typecheck
> tsc -b --pretty false
```

Exit code `0`; no warnings or errors.

### `npm test`

```text
> @cloudresilience/web@0.1.0 test
> vitest run

 RUN  v5.1.0 C:/Users/karka/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9/apps/web

 Test Files  6 passed (6)
      Tests  21 passed (21)
   Start at  20:30:12
   Duration  3.61s (environment 63%, setup 14%, tests 10%, transform 5%, import 5%)
```

### `npm run build`

```text
> @cloudresilience/web@0.1.0 build
> tsc -b && vite build

vite v8.3.8 building client environment for production...
transforming...
✓ 29 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.53 kB │ gzip:  0.31 kB
dist/assets/index-Da2tWpiK.css   18.90 kB │ gzip:  4.93 kB
dist/assets/index-BuFKonb-.js   310.29 kB │ gzip: 93.75 kB
✓ built in 132ms
```

### `npm run test:e2e`

The Playwright web server started successfully on `http://127.0.0.1:5174`, but the API was unavailable because the Docker daemon is not running locally.

```text
[WebServer] AggregateError [ECONNREFUSED]:
[WebServer]     at internalConnectMultiple (node:net:1339:18)
  x  1 e2e\shopper.spec.ts:21:1 › customer can register, authenticate, browse the live catalog, and inspect their cart (10.8s)
  -  2 e2e\shopper.spec.ts:33:1 › customer can add a seeded product and complete simulated checkout
  -  3 e2e\shopper.spec.ts:52:1 › checkout rejects a cart quantity that exceeds currently available stock

  1 failed
    e2e\shopper.spec.ts:21:1 › customer can register, authenticate, browse the live catalog, and inspect their cart
  2 skipped
```

Failure detail:

```text
Error: expect(locator).toBeVisible() failed
Locator: getByText('Account created. Sign in to continue.')
Expected: visible
Timeout: 10000ms
Error: element(s) not found
```

The browser received a raw `Request failed (502)` from the absent API. This is an environment failure, not a UI assertion failure. Exact command to reproduce after Docker is available:

```powershell
cd apps/web
docker compose up -d --build --wait --wait-timeout 180 api
$env:E2E_CHECKOUT = '1'
npm run test:e2e
```

### Docker / Compose

```text
docker --version  → Docker version 29.7.2, build a7dcaa6
docker compose version → Docker Compose version v5.4.0
docker compose config --quiet → exit 0
docker compose --profile observability --profile load-test --profile two-api config --quiet → exit 0
docker info → failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine
docker ps → same failure
```

Compose configuration is valid, but the daemon is unavailable, so full-stack browser journeys, Nginx header assertions and OWASP ZAP cannot be executed locally.

### Lighthouse (dev server, mobile emulation)

| Route | Performance | Accessibility | Best Practices | LCP | CLS | TBT |
|---|---:|---:|---:|---:|---:|---:|
| `/` | 81 | 95 | 96 | 0.6 s | 0 | 800 ms |
| `/catalog` | 86 | 96 | 96 | 0.6 s | 0 | 560 ms |
| `/cart` | 67 | 95 | 96 | 29.7 s | 0 | 360 ms |

Failing Best Practices audits on all three routes: `errors-in-console`, `color-contrast`, `label-content-name-mismatch`. Raw JSON: `docs/qa/evidence/phase-a/lighthouse-{home,catalog,cart}-before.json`. Gate logs and the failed E2E log are in `docs/qa/evidence/phase-a/`. These are dev-server numbers and are directional only.

## 2. Screenshots

102 screenshots were captured before implementation:

- `docs/qa/screenshots/before/light/` — 51 PNGs
- `docs/qa/screenshots/before/dark/` — 51 PNGs

Each set covers all 17 audited routes plus `/does-not-exist` at 390×844, 820×1180 and 1440×900. The baseline app has **no theme system**, so `data-theme="light"` and `data-theme="dark"` screenshots are visually identical; this is recorded as a defect and the dark-theme screenshots are retained for traceability rather than presented as a real dark mode.

## 3. Baseline defects carried into the redesign

See `docs/ui-redesign/AUDIT.md` for the full 38-row defect register. The highest-priority baseline defects are:

1. 310.29 kB un-split initial JS bundle.
2. No token layer, dark mode, self-hosted fonts or reduced-motion handling.
3. Uncancellable fetches and StrictMode double effects.
4. Cart quantity PATCHes on every keystroke; checkout idempotency key never rotates after failure.
5. Missing loading/error/retry states on admin orders, checkout, product detail and overview health.
6. No skip link, route focus management, global focus ring or 404 page.
7. One static document title; raw HTTP errors shown to users.
8. No favicon, manifest or Open Graph image.
9. E2E baseline fails locally because the API/Docker daemon is unavailable.

## 4. Gate summary

| Gate | Result | Evidence |
|---|---|---|
| `npm ci` | PASS | output above |
| `npm run lint` | PASS | output above |
| `npm run typecheck` | PASS | output above |
| `npm test` | PASS — 21/21 | output above |
| `npm run build` | PASS | output above |
| `npm run test:e2e` | FAIL locally — 1 failed, 2 skipped; API unavailable | output above |
| Lighthouse `/` | Perf 81, A11y 95, BP 96 | JSON in temp evidence |
| Lighthouse `/catalog` | Perf 86, A11y 96, BP 96 | JSON in temp evidence |
| Lighthouse `/cart` | Perf 67, A11y 95, BP 96 | JSON in temp evidence |
| Nginx CSP / ZAP | NOT RUN locally — Docker daemon unavailable | `docker info` failure above |
