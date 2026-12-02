# CloudResilience final execution report

Date: 2026-12-01  
Branch: `feat/mongodb-premium-redesign`  
Starting and final HEAD: `b932a947ededdccd1d209f85e7c2ff4cba849087`  
Git state: pre-existing modified and untracked files remain. No commit, push, merge, PR, deployment, cloud provisioning, reset, clean, or volume deletion was performed. This follow-up added MongoDB shadow/migration preparation and tests; it did not modify PostgreSQL data or persistent Docker volumes.

## Outcome

The prior pass verified frontend checks, backend integration, Terraform, and partial browser evidence. This follow-up added MongoDB shadow persistence primitives and a gated Postgres snapshot/reconciliation utility, fixed a readiness configuration regression, and reran backend verification. It did not complete a domain-model PostgreSQL-to-MongoDB migration. PostgreSQL remains the active business database. The project must not be described as MongoDB migrated or fully accepted.

## Implementation and verified scope

- Frontend route/lazy-load test timing was corrected; registration E2E expectation now matches the actual redirect-to-login flow.
- Visitor-facing architecture copy explicitly states PostgreSQL is authoritative and MongoDB shadow primitives are not a verified migration. The visitor-facing HCL search returned no matches; Terraform files were preserved.
- Updated frontend dependency lock resolution to `cross-spawn` 7.1.2 after npm audit surfaced an advisory.
- Existing premium design, routes, motion, and real API-backed interactions were retained; this pass did not replace application flows with mock data.
- Backend Maven verification executed with integration tests enabled: 76 tests, 0 failures, 0 errors, 0 skipped. Testcontainers exercised PostgreSQL 17.7, Redis 8.4, and RabbitMQ 4.0. No MongoDB domain tests exist.
- Follow-up backend verification: `apps/api` command `$env:MAVEN_OPTS='-Duser.home=C:/Users/karka -Dmaven.repo.local=C:/Users/karka/.m2/repository'; .\mvnw.cmd -o -B -DrunIntegrationTests=true verify` passed 99 tests, 0 failures, 0 errors, 0 skipped. The first post-fix Mongo-focused run passed 23/23; the subsequent run including the new real-schema migration integration fixture passed 24/24.
- A subsequent isolated Testcontainers migration integration test applied the actual Flyway schema to PostgreSQL 17.7, seeded representative identity/catalog/inventory/cart records, copied them in batches to MongoDB 8.0, verified safe reruns and exact reconciliation, detected a changed product price, and repaired the drift by re-copy. It passed 1/1. The latest Mongo-focused rerun, including that fixture, passed 24/24. This was ephemeral synthetic test data, not project user data.
- Follow-up fixed readiness startup: Mongo is optional in shadow mode, so the unconditional `mongo` health contributor was removed from the readiness group; when Mongo is explicitly enabled, the Mongo runtime verifier still requires a writable member of the configured replica set.
- Follow-up implemented an opt-in, batched snapshot copier for 21 allowlisted PostgreSQL tables into generic Mongo `shadow_entities`, and JSON/Markdown count/key/full-row-hash reconciliation. The runner requires explicit Mongo enablement, backfill enablement, execute opt-in, and operator attestation of a PostgreSQL write freeze. This is migration preparation only, not the approved aggregate model or active runtime persistence.
- Terraform `fmt -check -recursive`, backend-disabled init, and `validate` passed using Terraform 1.11.4 in Docker. No plan requiring cloud access, apply, destroy, or provisioning occurred.
- Isolated local Compose E2E dependencies were started under project `cloudresilience-codex-e2e`; dedicated volumes were created and retained. API health returned HTTP 200. Existing containers and volumes were not removed.
- Follow-up Docker inspection confirmed the isolated project's API/PostgreSQL/Redis/RabbitMQ containers were still running healthy and that the project had named PostgreSQL/Redis/RabbitMQ volumes, but no MongoDB container. `docker compose -p cloudresilience-codex-e2e stop` stopped only that project and retained all containers and volumes. Other projects were untouched.
- Chromium and WebKit test activity produced passing tests. The cross-browser run did not complete successfully because Firefox's tab subprocess repeatedly crashed. A standalone Playwright Firefox launch also failed on `about:blank` with `Target crashed`; logs show tab subprocess spawn failure and `RenderCompositorSWGL` framebuffer mapping failure. Treat Firefox as BLOCKED/FAILED in this environment, not a product pass.

## MongoDB and data integrity

The Mongo package present in this checkout contains generic shadow/processed-event primitives only. The application still uses PostgreSQL JPA/JDBC for identity, catalog, inventory, cart, checkout, orders, payments, and outbox. Mongo autoconfiguration is excluded and `app.mongodb.enabled` is false. Compose and the tested integration suite do not establish a Mongo replica set, domain repository implementation, import utility, source/destination reconciliation, or cutover. See [`CODEX_MONGODB_MIGRATION_REPORT.md`](CODEX_MONGODB_MIGRATION_REPORT.md) for the verified schema map and migration gates.

No production or local source database migration was attempted and no source data was modified. Changing the flag would not change the active repositories and could break transactional inventory/order invariants. A genuine cutover remains outstanding: complete domain repositories for all modules, an aggregate-aware migration (the current utility stores generic row projections), real-dataset reconciliation and invariant checks, Mongo-backed workflow verification, and a tested rollback procedure.

## Frontend and performance

Latest recorded frontend commands:

| Command (run from `apps/web`) | Result |
| --- | --- |
| `npm run lint` | PASS |
| `npm run typecheck` | PASS |
| `npm test` | PASS, 31 files / 102 tests |
| `npm run build` | PASS |
| `npm run check:csp` | PASS |
| `npm run check:bundle` | PASS; initial route JS gzip 97,630 bytes vs 184,320-byte budget |
| `npm audit` | PASS; 0 advisories after lock update |

Existing Lighthouse evidence remains below required thresholds on `/` and `/platform`: homepage Performance 86, LCP 3095.726 ms, TBT 356 ms; platform LCP 3023.390 ms. Catalog reported Performance 95, LCP 960.730 ms, TBT 31 ms. The prior measurement allowance was reported exhausted; this pass did not run Lighthouse again. Do not claim the homepage/platform performance acceptance targets pass.

Playwright command: `CI=true E2E_WEB_PORT=5176 E2E_API_TARGET=http://127.0.0.1:18082 npm run test:e2e` (from `apps/web`). The run did not produce a trustworthy completed suite summary because Firefox crashed and the runner hung/interruption followed. Individual Chromium and WebKit activity is not equivalent to a complete cross-browser pass. Responsive evidence is limited to the existing test matrix and prior artifacts; all nine requested viewport widths were not independently verified in this pass.

## Security and infrastructure

- `npm audit`: 0 advisories reported after dependency lock update.
- HCL copy search: no matches in `apps/web/src` or `apps/web/index.html`.
- `git diff --check`: PASS.
- Docker Compose YAML parsing and isolated service startup/health were verified. The isolated `cloudresilience-codex-e2e` services were later inspected and stopped without removing their containers/volumes. This does not verify a MongoDB topology.
- Terraform Docker image `hashicorp/terraform:1.11.4`: recursive format check, `init -backend=false`, and `validate` PASS. No cloud credentials or real cloud changes were used.
- Gitleaks, backend dependency scanning, container image scanning, DAST, and a complete current-tree IaC security scan were not all executed in this pass. Do not claim a complete security review or zero project vulnerabilities.

## Git and file safety

Initial/final branch and HEAD are unchanged. The worktree was already dirty and remains dirty; user-owned `docs/09-testing/FINAL_VALIDATION_MATRIX.md` and existing Lighthouse/responsive evidence were not overwritten by this report. No deletion or destructive cleanup was performed. The final status must be reviewed by the repository owner before any future commit.

## Reproduction highlights

- Frontend checks: run the commands listed above from `apps/web`.
- Backend integration suite (PowerShell, from `apps/api`): `$env:MAVEN_OPTS='-Duser.home=C:/Users/karka -Dmaven.repo.local=C:/Users/karka/.m2/repository'; .\mvnw.cmd -B -DrunIntegrationTests=true verify`.
- Terraform checks: Terraform 1.11.4 container, `fmt -check -recursive`, `init -backend=false`, and `validate` from `infrastructure/terraform`.
- Browser checks: install/use the repository Playwright browsers and rerun `npm run test:e2e`; first resolve the local Firefox runtime crash and then require a complete, un-interrupted report.

Supporting earlier report: [`CODEX_COMPLETION_REPORT.md`](CODEX_COMPLETION_REPORT.md). This report supersedes its outdated statements that Maven, Docker and Terraform were unavailable; the results above reflect the later verification in this execution.
