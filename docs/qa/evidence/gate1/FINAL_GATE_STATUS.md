# Final gate status — `feat/mongodb-premium-redesign`

Date: 2026-12-01. This file is a working gate record, not the protected `docs/09-testing/FINAL_VALIDATION_MATRIX.md`, which remains modified/uncommitted by the user and untouched here.

**Current scope update:** Following this historical gate snapshot, the project owner explicitly authorized removing cloud infrastructure code and its CI validation. The current working tree removes that implementation; the dated results below remain historical evidence.

| Step | Gate | Evidence | Status |
| --- | --- | --- | --- |
| 1 | Nginx client-address fix | Step 1 commit `9213f6b`; historical local verification | **PASS with documented design gap at that time**: effective locally; cloud behavior was not verified |
| 2 | Full-stack E2E | `final-e2e.txt` | **PASS**: 54 expected, 0 unexpected, 0 skipped, 0 flaky against `cr-e2e-baseline` / `http://127.0.0.1:18090` after reseeding the isolated TEST catalog fixture |
| 3 | Real browser matrix | commit `a964022`, `docs/qa/evidence/browser-matrix/SUMMARY.md` | **PASS**: guards 55 passed; sweeps chromium 20 / firefox 10 / webkit 20 |
| 4 | Scanners via Docker | `docs/qa/evidence/scans/SCAN_SUMMARY.md`, commit `409aada` | **PASS**: Trivy fs/API image/web image 0 findings, OSV 0, one Gitleaks false positive reviewed |
| 5 | Lighthouse root cause | `lighthouse-median/ROOT_CAUSE.md`, `lh-final-median.txt` | **NOT PASSED**: medians home 62 / 3889.814 ms / 1460.373 ms, platform 69 / 3430.080 ms / 819.375 ms, catalog 81 / 1049.353 ms / 809.488 ms vs targets >=90 / <=2500 ms / <=200 ms |
| 6 | Missing flow screenshots | `docs/ui-redesign/screenshots/current/INDEX.md`, `flow-manifest.json`, commit `d1d28a0` | **PASS**: 60 viewport screenshots, exact PNG dimensions verified; customer registered through real UI in TEST DB, admin explicitly mocked |
| 7 | S5 design | `docs/security/S5_IMAGE_URL_ALLOWLIST.md`, commit `a98f707` | **PASS (design only)**: CSP remains exactly `img-src 'self' https: data:`; `npm run check:csp` passed |
| 8 | M2 prerequisites | `docs/migration/04-m2-prerequisites.md`, commit `a8a930e` | **PASS (design only)**: implementation remains NOT APPROVED; explicit decision on 2026-12-01 kept design-only |

Final static gates, executed after the last source change and recorded in `final-checks.txt`: `npm audit --audit-level=moderate`, lint, typecheck, Vitest (100 passed), contrast, build, bundle budget, CSP, dependency pins, traceability and evidence checks all exit 0 after removing one unused exploratory script.

## Explicit user decisions (2026-12-01)

- M2 remained **design-only** under the earlier decision; a later project-scope update removed cloud infrastructure.
- The branch stays **local**; do not push or claim hosted CI success while the Lighthouse gate fails.
- WAF and trusted-proxy decisions were **accepted as documented** at that time: 60/1000 requests per IP per 300 s, dev CIDR `10.42.0.0/16`, deployed value `NOT VERIFIED`.

## Not done

- No push to `origin` and no hosted CI verification, per the explicit keep-local decision above.
- No cloud deployment, persistence change, new repository dependency, or app-level rate limiting occurred in the historical gate task.
- No change to `docs/09-testing/FINAL_VALIDATION_MATRIX.md`.

## Deployment/topology caveat

The WAF/Nginx S1 fix is statically validated only. Dev VPC CIDR `10.42.0.0/16` is the documented trusted proxy range; the deployed value is `NOT VERIFIED`. AWS ALB sends `/api/*` directly to the API target group, so Nginx `limit_req` protects the local/Compose topology only. WAF thresholds are 60 requests/IP/300 s on auth/checkout and 1000 requests/IP/300 s globally; aggregation is on the WAF-seen source IP with no `forwarded_ip_config`.
