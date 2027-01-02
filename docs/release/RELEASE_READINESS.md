# Release readiness — 2026-12-30

## Current V31 candidate checkpoint - 2027-01-02

**NOT RELEASE READY.** Web `sha256:3dadf623036f35a9c57a71a8c7288c9d4530b46424c3acfba586eb7e38490ce1` / API `sha256:48a6f6956d893080346a8c36e33dbe66976685b86a535660c7dce0262191c916`, database V31. Working-tree source fingerprint: `ba4760d1dd22b3191f637df8d0d09b897ea50884dbd3de845d4a8dd63543f0dc`.

- Frontend regression passed **237/237** across 62 files in 455.20 seconds; current lint, typecheck and production build passed. Contrast is 58/58, CSP passed, and initial-route JavaScript gzip is 107,434/184,320 bytes.
- Backend verification remains the latest valid **156/156** Maven/Testcontainers result. No backend runtime source changed after it.
- Current 3dad/48a browser matrix: **342 total, 280 passed, 61 skipped, 1 failed, 0 interrupted** across six projects. The Firefox desktop failure is a page crash during axe evaluation, not a reported axe violation. Focused axe suite passed 30/30. The 61 skips remain unverified or structurally scoped.
- Current-image Trivy: 0 HIGH/CRITICAL findings for both web and API. Current passive ZAP: exit 0, 33 URLs, 65 PASS, 0 FAIL, 3 informational warning types/8 instances. npm audit: 0 vulnerabilities. Gitleaks staged scan and 173-commit history scan found 0 leaks; the full working-tree scan timed out after scanning 2.92 GB and is incomplete.
- Lighthouse acceptance remains **FAILED**: the last controlled 36-run batch is for predecessor web 3c/48a and five mobile routes failed performance and/or LCP thresholds. There is no exact-3dad rerun; the old result is not relabeled as current.
- Authenticated administrator review and formal recovery acceptance remain blocked by owner-authorized synthetic access and recovery-policy decisions. Existing local recovery observations are not formal RTO/RPO acceptance.
- Sanitized package preflight passed for 2,105 files / 179.8 MiB. Archive generation, independent extraction/build, final evidence reconciliation, commit and push remain to be completed. The 29-area checklist is 5 VERIFIED / 21 PARTIAL / 1 FAILED / 1 BLOCKED / 1 NOT RUN.

The dated sections below retain earlier candidate evidence and must not be treated as current V31 acceptance.

**NOT RELEASE READY.** Local frontend, backend, dependency, secret-scan, evidence, basic HTTP and isolated container startup gates passed. The WebKit live checkout matrix failed and was interrupted; DAST strict exit is 2 for three informational rules; media galleries, performance, resilience, visual sweep and exact-candidate remote CI are open. The uncommitted branch must remain unpublished until mandatory gates close and the owner separately authorizes publication. See `MASTER_RELEASE_TRACKER.md` and `FINAL_RELEASE_REPORT.md` for exact evidence and limitations.

## Continuation — 2026-12-31

Actual branch and HEAD remain `release/hardening` / `ff6530987c4e01c7ba2e9f3addd34248b548a2d7`; the candidate is uncommitted. The current CSS source passed `npm.cmd run build` (exit 0), `npm.cmd run test -- --reporter=dot` (189/189, 50 files), `npm.cmd run check:csp` (1,554 source files), `npm.cmd run check:bundle` (105,292/184,320 initial JS gzip bytes), and `git diff --check` (exit 0). Lint and typecheck also passed earlier on this CSS source. `npm.cmd run check:evidence` correctly failed (exit 1) because the manifest source fingerprint differs from the worktree; no stale evidence was relabeled as current. A fresh `npm.cmd audit --json` attempt failed because the npm registry audit endpoint was unreachable from this shell, so the earlier zero-vulnerability result has not been revalidated against this candidate. The Gitleaks 8.30.1 executable failed to start here with `Access is denied`; no fresh scan is claimed.

Read-only media audit decoded and hash-checked 1,216/1,216 file records for 304 mappings with zero errors, zero exact duplicate primary groups and one visually classified similarity pair. `media-sku-register-20261231.json` contains per-SKU technical records; `media-contact-sheet-20261231.html` groups 304 primary views into 13 sections but has not been visually inspected in a browser. Distinct galleries remain 0/304. Four legacy SKUs lack a seed product ID/category. The contact sheet is a review aid, not semantic approval. See `MEDIA_AUDIT_REPORT.md`.

Runtime access is currently blocked: `docker info --format '{{.ServerVersion}}'` failed because the Docker Desktop Linux engine named pipe was missing, and neither Docker Desktop nor its backend process was running. The last escalated runtime attempt was rejected by automatic approval review because its usage limit was reached; no new escalated command was attempted. The unverified static WebKit CSS fix still needs a rebuilt isolated-stack A/B and repeat checkout run. Full browser matrix, authenticated DAST, Lighthouse, formal isolated recovery and exact-candidate remote CI remain open. Verdict: **NOT RELEASE READY**.

## Final closure results — 2026-12-31

This section supersedes the prior shell-unavailable statements above. The isolated Docker stack is reachable and remains healthy at `http://127.0.0.1:15180/`.

- Frontend lint, typecheck, 189 unit tests, contrast, build and npm audit passed in the refreshed evidence run. npm audit reports 0 vulnerabilities. Evidence checker regression tests passed 5/5 and the evidence gate passed.
- Maven unit and Testcontainers verification exited 0; see `evidence/maven-verify.log`.
- Chromium, Firefox and WebKit suites ran against the isolated candidate in desktop and mobile projects. Chromium 67/23, Firefox 66/24, WebKit 65/25 passed/skipped. Gated skips remain unverified.
- Gitleaks 8.30.1 found zero current-tree findings and zero findings across 173 commits.
- Fresh Lighthouse still fails mobile catalog/cart/checkout budgets: cart 88 / 2.659 s LCP; checkout 76 / 2.986 s; catalog had a `NO_NAVSTART` trace error. INP was not measured.
- PostgreSQL backup/restore matched schema V24 and counts (300 products, 40 orders). RabbitMQ outage/recovery completed one real isolated guest checkout and its outbox event reached PUBLISHED after restart. Redis session outage behavior remains unverified.
- Authenticated DAST remains unverified. The retained anonymous strict ZAP run has three informational alerts and exit 2.
- Gallery coverage remains 0/304. No media was fabricated. Remote CI was not run because the candidate remains unpublished.

**Verdict: NOT RELEASE READY.** The current local review site is available at `http://127.0.0.1:15180/`.

## Mobile Lighthouse closure attempt — 2026-12-31

This is the latest measured result after reducing the runtime product-media module and adding route-specific module preloads to the prerendered catalog/cart/checkout shells. The exact command was `node scripts/run-lighthouse.mjs http://127.0.0.1:15180 --routes=/catalog --runs=3 --form-factor=mobile` from `apps/web`; Lighthouse 13.6.0 wrote raw JSON and HTML under `apps/web/docs/release/evidence/lighthouse-routepreload-catalog-20261231/`. All three catalog traces were valid, but the gate **failed**: performance 82, 85, 84; LCP 4,449.0, 4,447.3, 4,438.4 ms; median LCP 4,447.3 ms; CLS 0.0000022. The required thresholds remain performance >=90, LCP <2,500 ms, CLS <0.1. Lab INP remains unmeasured and is not inferred from these results.

Trace diagnosis: TTFB was 4.8 ms and the LCP node was the actual catalog heading (`Explore products`), not an image. Its LCP breakdown reported 462 ms element render delay; main-thread work was 570 ms style/layout and 422 ms script evaluation, with the React vendor accounting for about 394 ms scripting. The 1,216-record source media register is retained for provenance; a compact 304-SKU runtime map lowered the emitted media JavaScript from 422 KB to 172 KB (17.01 KB gzip). That change passed the two focused media/header suites (9/9), but it did not close the mobile LCP budget. Route-chunk preloading also did not improve the measured catalog LCP. An Inter font preload was tried, measured worse, and removed.

`NO_NAVSTART` is a Lighthouse trace-capture failure, not an application pass or a measurement. Earlier attempts showed this error intermittently alongside a high count of Chrome processes and elevated memory use. The Lighthouse driver records invalid attempts and does not include them in medians. The latest catalog set has 3/3 valid traces, but still fails both performance and LCP. The next engineer must profile the route’s post-FCP startup/React hydration and style/layout work using the raw trace; do not tune Lighthouse thresholds, infer an improvement from bundle size alone, or report a release pass until at least three repeatable valid runs for every affected route meet the original budgets. Cart and checkout have not yet been rerun on the exact route-preload candidate.

Correction to the prior paragraph: cart and checkout were subsequently rerun on that exact route-preload image with `node scripts/run-lighthouse.mjs http://127.0.0.1:15180 --routes=/cart,/checkout --runs=3 --form-factor=mobile` (exit 1; artifacts in `evidence/lighthouse-cart-checkout-20261231/`). Each route had 3/3 valid runs and median performance 97, CLS 0.0000022. Cart LCPs were 2,532.6, 2,564.5, 2,535.0 ms (median 2,535.0 ms); checkout LCPs were 2,529.5, 2,535.5, 2,544.1 ms (median 2,535.5 ms). Both still fail the 2,500 ms LCP budget by about 35 ms. Their LCP candidates are empty-state explanatory paragraphs and breakdowns report 4“5 ms TTFB with 388“564 ms element render delay. Catalog remains substantially over budget at 4,447.3 ms median. This is not a threshold pass, and authenticated route/interaction performance is not established.

**Current status: NOT RELEASE READY.** This section supersedes earlier mobile Lighthouse claims for this candidate.

### Exact rebuilt candidate revalidation

The runtime manifest was corrected to retain the original reviewed SKU provenance, then the web image was rebuilt and served at port 15180. The final fresh command was `node scripts/run-lighthouse.mjs http://127.0.0.1:15180 --routes=/catalog,/cart,/checkout --runs=3 --form-factor=mobile` (exit 1). Raw reports and `summary.json` are in `evidence/lighthouse-final-20261231/`.

| Route | Valid | Individual performance | Individual LCP | Median LCP | Result |
|---|---:|---|---|---:|---|
| Catalog | 2/3 | 84, 84; one `NO_NAVSTART` | 4,441; 4,457 ms; one invalid | 4,449 ms | FAIL |
| Cart | 3/3 | 97, 96, 96 | 2,565; 2,618; 2,640 ms | 2,618 ms | FAIL |
| Checkout | 2/3 | 97, 96; one `NO_NAVSTART` | 2,540; 2,605 ms; one invalid | 2,573 ms | FAIL |

CLS stayed about 0.000002 on valid runs. Catalog is not closed: it is roughly 1.95 seconds beyond the LCP budget and misses performance by 6 points. Cart and checkout meet performance score but miss LCP by 118 ms and 73 ms at the medians. The current runtime media chunk is 241.68 KB raw / 24.39 KB gzip, retains actual per-SKU provenance, and represents 304 mapped SKUs. The complete 189-test frontend suite passed before the provenance-preserving adjustment; after that final adjustment, typecheck and the focused media/header tests passed (9/9), but the full suite must be rerun. A run temporarily reached 100 Chrome processes / about 5.1 GiB during Lighthouse; after it exited, the observed count returned to 18 / about 1.5 GiB. That resource pressure correlates with intermittent `NO_NAVSTART`, but the exact trigger is not proven. Do not claim the error is fixed.

**Final mobile performance gate: FAIL.** Do not proceed to or mark other release gates as resolved on the strength of these measurements.

### Lighthouse measurement forensics

The raw reports in `evidence/lighthouse-final-20261231/` identify Lighthouse 13.9.1 and Headless Chrome 159.0.0.0. Mobile uses `throttlingMethod: simulate`, 150 ms RTT, 1,638.4 Kbps throughput and a 4× CPU multiplier. The `largest-contentful-paint`, `first-contentful-paint`, `speed-index` and `total-blocking-time` audit values are simulated estimates. `lcp-breakdown-insight` describes observed trace subparts. Its 460 ms catalog render delay must not be added to the simulated 4,449 ms LCP.

The first valid catalog run shows this observed dependency order: document; entry JavaScript (20,024 transferred bytes), core CSS (22,929), React vendor (66,163), route module (21,506); then fonts (49,014 and 23,046); then comparison/media modules and route CSS; then `/api/v1/auth/me`, categories and products. The catalog media module transfers 25,281 bytes. Cart and checkout use the same entry, core CSS, React vendor and fonts; their route modules transfer 3,564 and 1,867 bytes. Guest-cart and auth requests begin after those modules. The network dependency audit estimates a longest observed chain of roughly 187 ms for catalog, 192 ms for cart and 175 ms for checkout. The render-blocking audit estimates roughly 305“307 ms potential savings for core CSS. These are audit estimates, not proven LCP savings. The CSS audit and request order are the strongest shared hypotheses; the evidence does not isolate a single cause of the 2.5“4.5 s simulated LCP.

The catalog LCP element is the actual `Explore products` heading; cart and checkout LCP elements are their empty-state paragraphs. The observed request timeline does not establish that API responses, product images or font loading block those text elements. No application code was changed during this forensics step. Two `NO_NAVSTART` attempts remain invalid; Chrome process count and memory rose during the run, but no per-attempt browser PID/startup/trace data was retained, so the cause is undetermined. A controlled runner with process and navigation logging is required before attributing those errors to resource pressure.
