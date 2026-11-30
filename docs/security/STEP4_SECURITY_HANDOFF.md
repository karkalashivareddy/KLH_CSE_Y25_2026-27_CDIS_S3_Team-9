# Step 4 — security quick-win handoff

**Date:** 2026-11-30. **Branch:** `feat/mongodb-premium-redesign`. **Decision base:** S1–S4 were explicitly approved after the backend build was unblocked; S5 remains accepted risk. This is a handoff record, not a claim that hosted CI or scanners passed.

## Outcome

| ID | Status | Change actually made | Local verification | Commit |
| --- | --- | --- | --- | --- |
| S1 | **Implemented and locally verified** | Nginx `limit_req` zones for login/register, csrf and checkout in `apps/web/nginx.conf` | `nginx -t` exit `0`; burst test login `403=6,429=14`, csrf `200=22,429=8`, checkout `403=11,429=9`, health `200`; temporary container removed | `3b891cf` |
| S2 | **Implemented and locally verified** | Empty-by-default CORS allow-list from `APP_CORS_ALLOWED_ORIGINS`; existing path guards unchanged | `.\mvnw.cmd -B -ntp clean verify` and `-DrunIntegrationTests=true test`; 2 CORS unit tests | `7d15014` |
| S3 | **Implemented and locally verified** | `@EnableMethodSecurity` plus `@PreAuthorize` on admin/customer/catalog/auth handlers; URL deny-by-default retained | 5 annotation-inventory tests and 3 runtime enforcement tests; full suites rerun | `9c0e81d` |
| S4 | **Implemented and locally verified** | All 15 external image references pinned to `sha256` manifest digests; tags kept as comments | 15/15 registry digest checks, all-profile Compose config, two `docker build --check`, CI YAML parse | `d28f551` |
| S5 | **ACCEPTED RISK - pending owner decision** | No change. CSP directive remains `img-src 'self' https: data:` | `npm run check:csp` exit `0` recorded in the S5 register; runtime header parity still NOT VERIFIED | `d8dc11b` |

## Latest backend verification

Run from `apps/api` with the committed Maven wrapper (`Apache Maven 3.9.11`):

| Command | Exit | Result |
| --- | ---: | --- |
| `.\mvnw.cmd -B -ntp clean verify` | `0` | `Tests run: 76, Failures: 0, Errors: 0, Skipped: 36` |
| `.\mvnw.cmd -B -ntp -DrunIntegrationTests=true test` | `0` | `Tests run: 76, Failures: 0, Errors: 0, Skipped: 0` (Docker/Testcontainers active) |

No dependency was added. `docs/migration/03-security-findings.md` remains the original report-only source; the implementation records are `S1_RATE_LIMITING.md`, `S2_CORS.md`, `S3_METHOD_AUTHORIZATION.md` and `S4_DIGEST_PINNING.md` in this directory.

## Still not verified or blocked

| Item | Status |
| --- | --- |
| Hosted GitHub Actions results for these commits | NOT VERIFIED locally |
| Current Trivy / TFLint / Checkov / Gitleaks / OSV results | NOT VERIFIED locally (configuration only) |
| OWASP ZAP baseline result | NOT VERIFIED locally (image now digest-pinned, scan not rerun) |
| Runtime Nginx CSP/security-header parity | NOT VERIFIED locally |
| Per-client rate limiting behind a trusted ALB | NOT VERIFIED locally; deployment must supply a validated client address |
| Firefox/WebKit local Playwright | BLOCKED locally — only Chromium installed |
| Lighthouse overall PASS | No: LCP medians failed `/`, `/platform`, `/catalog`; INP remains CI-required |
| Checkout E2E | Skipped locally pending `E2E_CHECKOUT=1` disposable seeded environment |
| MongoDB migration M2 | Not implemented; design documents only |
| Real payments, cloud deployment, measured RTO/RPO | Not implemented / not measured |

`docs/09-testing/FINAL_VALIDATION_MATRIX.md` is intentionally left as a pre-existing uncommitted user edit and was not modified by these security steps. No push, merge, PR or deployment was performed.
