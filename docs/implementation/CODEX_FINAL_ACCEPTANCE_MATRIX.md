# CloudResilience final acceptance matrix

> **Latest M2 status:** The matrix below is the prior validation snapshot. Since it was recorded, the user approved M2 and additive Mongo persistence changes were implemented and verified locally. PostgreSQL remains authoritative; no M3/M4/GATE-2 action occurred. See [`../migration/05-m2-implementation-report.md`](../migration/05-m2-implementation-report.md) for exact updated checks and scope.

Date: 2026-12-01  
Branch: `feat/mongodb-premium-redesign`  
HEAD: `b932a947ededdccd1d209f85e7c2ff4cba849087`

| Requirement | Result | Evidence / limitation |
| --- | --- | --- |
| MongoDB is active for business persistence | FAIL / NOT IMPLEMENTED | PostgreSQL JPA/JDBC remains authoritative; Mongo is disabled by default and has no complete domain read/write cutover. |
| PostgreSQL-to-MongoDB migration utility | IMPLEMENTED, NOT EXECUTED | Explicitly gated batched shadow snapshot runner covers 21 allowlisted tables. It writes generic row projections, not final aggregates. |
| Data reconciliation | IMPLEMENTED, NOT EXECUTED AGAINST REAL DATA | JSON/Markdown report compares source/destination per-table counts, IDs and full normalized row hashes, and lists record-level mismatches. |
| Mongo replica-set transaction tests | PARTIAL PASS | Inventory repo Testcontainers replica-set tests and Mongo runtime verifier tests pass; not all application workflows use Mongo transactions. |
| Backend verification | PASS | `apps/api`: `-o -B -DrunIntegrationTests=true verify`; 99 tests, 0 failures, 0 errors, 0 skipped after readiness config fix; PostgreSQL/Redis/RabbitMQ plus Mongo replica-set tests via Testcontainers. |
| MongoDB-focused verification | PASS (partial scope) | Latest `-o -B -Dtest=*Mongo* test`; 24 tests, 0 failures, 0 errors, 0 skipped. Includes isolated PostgreSQL/MongoDB real-schema migration/reconciliation fixture; not full service cutover parity. |
| Redis behavior | PASS (existing PostgreSQL-backed app) | Included in integration run; does not establish Mongo cutover. |
| RabbitMQ/outbox behavior | PASS (existing PostgreSQL-backed app) | Included in integration run; no Mongo transactional outbox verification. |
| Frontend lint | PASS | `npm run lint`, exit 0. |
| Frontend typecheck | PASS | `npm run typecheck`, exit 0. |
| Frontend tests | PASS | `npm test`, 31 files / 102 tests. |
| Frontend build | PASS | `npm run build`, exit 0. |
| CSP and bundle budget | PASS | `npm run check:csp`; `npm run check:bundle`, budget 184,320 bytes, measured initial route gzip 97,630 bytes. |
| Frontend npm dependency audit | PASS | `npm audit`, 0 advisories after `cross-spawn` lock update. This is not a full security assessment. |
| HCL visitor-copy cleanup | PASS | Search found no HCL/HashiCorp language references in `apps/web/src` and `apps/web/index.html`; `.tf` files preserved. |
| Browser E2E | PARTIALLY VERIFIED / BLOCKED | `CI=true E2E_WEB_PORT=5176 E2E_API_TARGET=http://127.0.0.1:18082 npm run test:e2e` did not produce a completed summary. Chromium/WebKit tests ran; Firefox tab subprocess crashed, including standalone `about:blank` reproduction. |
| Responsive matrix | PARTIALLY VERIFIED | Existing artifacts/test coverage; not every requested viewport independently reverified in this pass. |
| Lighthouse targets | FAIL / NOT RE-MEASURED | Existing medians: `/` Performance 86, LCP 3095.726 ms, TBT 356 ms; `/platform` LCP 3023.390 ms; `/catalog` targets met. No new run due reported exhausted measurement allowance. |
| Docker Compose syntax and services | PASS (limited) | YAML parsing plus isolated local stack/API health verified. Follow-up Docker inspection confirmed API, PostgreSQL, Redis and RabbitMQ healthy; only the isolated project was stopped, retaining containers and volumes. No Mongo replica set. |
| Docker current isolated test stack | PASS (inspection/shutdown) | `docker ps -a`, `docker volume ls`; `docker compose -p cloudresilience-codex-e2e stop`. Four isolated services stopped; no volume removal. |
| Terraform formatting | PASS | Terraform 1.11.4: `fmt -check -recursive`. |
| Terraform validation | PASS | `init -backend=false` and `validate` for dev environment. No apply/destroy/cloud resources. |
| Git whitespace | PASS | `git diff --check`, exit 0. |
| Full security suite | NOT RUN | Gitleaks, complete backend dependency scan, container scan, DAST and IaC security scan not all executed. |
| No cloud provisioning | PASS | No real cloud account operations, apply, or destroy. |

Status key: PASS means executed and passed. FAIL means a required criterion is unmet. PARTIALLY VERIFIED means only the stated subset ran. BLOCKED means environment/tool prevented completion. NOT RUN means no execution/evidence.
