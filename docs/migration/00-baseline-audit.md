# Phase A baseline audit — current system before MongoDB migration

**Current verification date:** 2026-11-30  
**Branch / HEAD:** `feat/mongodb-premium-redesign` @ `2357e5147485a634d983e536b12233d712ecac35`  
**Status of this document:** source-verified baseline; not an implementation.  
**Gate:** no persistence, backend, database, data-migration, Compose volume, Terraform apply, push, merge or deploy change has been made on this branch.

This audit records what exists now. It does not propose switching the database. Historical documents are left in place and receive additive current-verification sections elsewhere.

## 1. Executive summary

- The API is a Spring Boot modular monolith backed by **PostgreSQL only**. Flyway is enabled with `validate-on-migrate: true` and Hibernate uses `ddl-auto: validate` (`apps/api/src/main/resources/application.yml:64-74`).
- **No MongoDB dependency, repository, collection, configuration key, migration or client exists** in the current source. PostgreSQL/Flyway dependencies are pinned in `apps/api/pom.xml:35-37`.
- The current persistence layer relies on PostgreSQL-specific constraints, SQL, locks, partial indexes, JSONB, PL/pgSQL triggers, transactional outbox/inbox rows, and row-level concurrency control. These are redesign items, not a mechanical type substitution.
- API routes below are **controller-verified**. Docs-only routes are not treated as implemented. `POST /api/v1/auth/logout` is a Spring Security logout filter route, not a controller (`apps/api/src/main/java/com/cloudresilience/security/SecurityConfiguration.java:73-75`).
- Sessions are server-side Spring Session records in Redis with HttpOnly cookies; no bearer token or localStorage session is used (`SecurityConfiguration.java:41-45`, `:54-58`, `:65-75`; `application.yml:4-30`).
- Compose uses named volumes for PostgreSQL, Redis and RabbitMQ; no container, network or volume was created, inspected or deleted locally because the Docker daemon was unavailable.
- Terraform defines desired AWS infrastructure and is statically validated in CI; no apply/deploy step exists in either workflow (`ci.yml:177-202`; `ui-redesign-verification.yml:1-136`).
- Hosted GitHub Actions for this branch is **NOT VERIFIED**. Docker-backed full-stack E2E, runtime Nginx CSP header parity, ZAP, Trivy/TFLint/Checkov/Gitleaks/OSV current results, and field INP are **BLOCKED/NOT VERIFIED** locally.

## 2. Real API surface (controller-verified)

### Public controller routes

| Route | Evidence |
|---|---|
| `GET /api/v1/health` | `modules/health/HealthController.java:9,11`; permitAll at `SecurityConfiguration.java:82` |
| `GET /api/v1/info` | `HealthController.java:16`; permitAll at `SecurityConfiguration.java:82` |
| `GET /api/v1/auth/csrf` | `modules/identity/api/AuthController.java:30,48`; permitAll at `SecurityConfiguration.java:82` |
| `POST /api/v1/auth/register` | `AuthController.java:53-55`; permitAll at `SecurityConfiguration.java:83` |
| `POST /api/v1/auth/login` | `AuthController.java:58-78`; permitAll at `SecurityConfiguration.java:83` |
| `GET /api/v1/categories`, `GET /api/v1/categories/{id}` | `modules/catalog/api/CatalogController.java:31,35`; permitAll at `SecurityConfiguration.java:84` |
| `GET /api/v1/products`, `GET /api/v1/products/{id}`, `GET /api/v1/products/{id}/availability` | `CatalogController.java:47-59,65-69`; permitAll at `SecurityConfiguration.java:84` |

### Authenticated and role-gated controller routes

| Access | Routes | Evidence |
|---|---|---|
| Authenticated | `GET /api/v1/auth/me` | `AuthController.java:81-84`; `SecurityConfiguration.java:90` |
| ADMIN | `GET /api/v1/admin/access-check` | `AuthController.java:86-89`; admin matcher at `SecurityConfiguration.java:86` |
| ADMIN | `GET/POST /api/v1/admin/categories`, `PUT /api/v1/admin/categories/{id}`, `GET/POST /api/v1/admin/products`, `PUT /api/v1/admin/products/{id}`, `PATCH /api/v1/admin/products/{id}/status` | `CatalogController.java:33,37,41,61,70,76,79`; `SecurityConfiguration.java:86` |
| ADMIN | inventory create/read/adjust/reserve/release routes | `modules/inventory/api/InventoryController.java:20,28,30,31,32,34,35`; `SecurityConfiguration.java:86` |
| ADMIN | admin order list/summary/detail/status routes | `modules/orders/api/AdminOrderController.java:24,36,43,46,49`; `SecurityConfiguration.java:86` |
| ADMIN | outbox/dead-letter/order-activity routes | `modules/events/api/AdminEventController.java:24,36,39,45,51`; `SecurityConfiguration.java:86` |
| CUSTOMER | cart read/summary/add/update/delete/clear routes | `modules/cart/api/CartController.java:23,31,36,41,47,53,58`; `SecurityConfiguration.java:89` |
| CUSTOMER | checkout, orders, order payment, order cancel | `modules/orders/api/OrderController.java:28,42,49,55,60,65`; `SecurityConfiguration.java:87` |
| CUSTOMER | notifications list/read | `modules/events/api/NotificationController.java:19,25,31`; `SecurityConfiguration.java:88` |

Non-controller surfaces are separated deliberately: actuator/docs are permitted at `SecurityConfiguration.java:85`, Nginx proxies `/actuator/` and `/api/` at `apps/web/nginx.conf:13-28`, and unmatched `/api/v1/**` is denied at `SecurityConfiguration.java:91`. No endpoint was invented for this audit.

## 3. PostgreSQL persistence baseline

### Configuration and build

- JDBC URL, credentials and Hikari settings: `application.yml:56-63`.
- Hibernate `ddl-auto: validate`, `open-in-view: false`, UTC JDBC timezone: `application.yml:64-71`.
- Flyway enabled with validation: `application.yml:72-74`; PostgreSQL/Flyway dependencies: `apps/api/pom.xml:35-37`.

### Migrations and PostgreSQL-specific features

| Migration | Verified features |
|---|---|
| `V1__create_identity_schema.sql` | UUID keys, `TIMESTAMPTZ`, normalized-email CHECK/indexes (`:1-35`) |
| `V2__create_catalog_inventory_schema.sql` | Regex CHECK constraints, expression/partial/ordered indexes (`:9,32-34,61,81`), PL/pgSQL immutable movement trigger (`:83-90`) |
| `V3__create_customer_cart_schema.sql` | Partial unique index for one active cart per user (`:9`) |
| `V4__create_order_checkout_payment_schema.sql` | Order/payment CHECK constraints, partial unique index, PL/pgSQL immutable triggers, partial reservation indexes (`:20-43,111-137`) |
| `V5__create_event_driven_processing_schema.sql` | `JSONB` payload/details (`:11,83,99`), partial indexes for outbox/notifications/dead letters (`:38-39,71,108`) |

### PostgreSQL-specific SQL in Java

- Row-level reads/locks: `FOR SHARE OF p,c` in `CartService.java:38-41` and `CheckoutTransactionService.java:75-78`; `FOR UPDATE` in `CartService.java:44,89`, `InventoryService.java:52,70`, `CheckoutTransactionService.java:51-55,122-132`, `OrderWorkflowService.java:90-93`.
- Upsert/idempotency: `ON CONFLICT ... DO NOTHING` in `CartService.java:87-90`, `CheckoutTransactionService.java:47-50`, `EventConsumptionService.java:29-32`, `DeadLetterService.java:38-42,51-55`, `OrderActivityProjection.java:28-32`.
- Outbox leasing: `FOR UPDATE SKIP LOCKED` plus `RETURNING` in `modules/events/persistence/OutboxRepository.java:17-19,22-41`.
- PostgreSQL casts/epoch extraction: `OutboxRepository.java:36-37,69-73`, `OutboxWriter.java:32-37`, `DeadLetterService.java:39-42,51-55,78-80,120-123`, `OrderActivityProjection.java:28-33`.

### Transaction boundaries

- `@Transactional` boundaries on cart/order/inventory/registration workflows: `CartService.java:24,30,35,58,68,77`; `CheckoutTransactionService.java:43,120,166,171`; `InventoryService.java:17,27,38,49,61,66`; `RegistrationService.java:29`.
- `TransactionTemplate` consumer/dead-letter boundaries: `EventConsumptionService.java:7,17,19,28-36`; `DeadLetterService.java:13,25,29,104-110`.

### Backup and recovery drill (source verified, not executed locally)

- Local-only `pg_dump` with SHA-256 metadata: `infrastructure/scripts/Backup-Postgres.ps1:13-18,27-56`.
- Isolated restore validates checksum, parses archive, restores into a created target DB: `Restore-Postgres-Isolated.ps1:7-19,20-51`.
- Recovery status counts migrations, orders, payments, inventory, outbox and dead letters: `Get-Recovery-Status.ps1:13-37`.
- E2E drill refuses non-local Docker endpoints and non-local DB names (`Test-PostgresE2ERecovery.sh:19-29`), waits for outbox/inbox settlement (`:104-126`), then dumps/restores/compares and smoke-tests readiness and catalog (`:131-174`).

## 4. Auth, sessions and security baseline

- BCrypt cost 12: `SecurityConfiguration.java:31-32`; DAO provider at `:34-39`.
- Roles become `ROLE_CUSTOMER`/`ROLE_ADMIN`: `UserPrincipal.java:30-32`; registration assigns only CUSTOMER: `RegistrationService.java:29-49` with 72-byte guard at `:34-36`.
- Session context repository and login session-ID rotation: `SecurityConfiguration.java:41-45`, applied at `AuthController.java:69-76`.
- Cookie CSRF repository is HttpOnly, SameSite=Lax, Secure configurable: `SecurityConfiguration.java:54-58`; CSRF is enabled without an ignore matcher at `:66`.
- `IF_REQUIRED` session policy, `changeSessionId()`, form/basic login disabled: `SecurityConfiguration.java:68-72`.
- Logout invalidates the session, clears authentication, deletes `JSESSIONID`, returns 204: `SecurityConfiguration.java:73-75`.
- Generic JSON 401/403 responses: `SecurityConfiguration.java:76-80`; `ApiErrorWriter.java:15-20`.
- Cookie policy: `application.yml:4-11`; Spring Session Redis namespace/flush/save/cleanup and Redis host/password/timeouts: `application.yml:17-30`.
- Session serialization allowlist: `SessionSerializationConfiguration.java:15-31`.
- Redis failure fails closed with a generic 503 before the session filter: `RedisAvailabilityFilter.java:14-27`, registered at `SecurityConfiguration.java:47-51`.
- Actuator exposure is limited to `health,info,prometheus`; readiness includes readiness state, DB and Redis: `application.yml:75-89`.
- Nginx security headers and exact CSP: `apps/web/nginx.conf:7-11`.
- Negative scan: no controller `@PreAuthorize`/`@Secured`/`@RolesAllowed`, no Spring CORS config, no rate-limit implementation and no MFA implementation found under `apps/api/src/main/java`.

## 5. Compose topology and image pins

- Web builds from `apps/web`, maps `${WEB_PORT:-5173}:8080`, waits for a healthy API: `compose.yaml:3-10`.
- API points to `postgres`, `redis`, `rabbitmq`, binds its port to loopback, waits for all three healthy dependencies, and exposes a readiness health check: `compose.yaml:13-54`.
- Optional second API under the `two-api` profile shares the `api` alias: `compose.yaml:56-102`.
- PostgreSQL: `postgres:17.7-alpine3.22`, loopback port, named volume, `pg_isready` health check (`compose.yaml:104-120`).
- Redis: `redis:8.4.0-alpine3.22`, AOF command, named volume, `redis-cli ping` health check, no host port (`compose.yaml:122-135`).
- RabbitMQ: `rabbitmq:4.0-management-alpine`, loopback AMQP/management ports, named volume, health check (`compose.yaml:137-155`).
- Observability profile: Prometheus `prom/prometheus:v3.16.0`, Grafana `grafana/grafana:13.3.1`, Loki `grafana/loki:3.7.10`, Tempo `grafana/tempo:3.1.1`, OTel collector `otel/opentelemetry-collector-contrib:0.165.0`, Alloy `grafana/alloy:v1.22.0` (`compose.yaml:157-239`).
- k6 profile: `grafana/k6:2.4.0` (`compose.yaml:241-249`).
- Networks and named volumes: `compose.yaml:251-267`; local-only defaults: `.env.example:1-26`.
- API builder/runtime pins: `apps/api/Dockerfile:1,8`, health check at `:15`. Web builder/runtime pins: `apps/web/Dockerfile:1,8`, health check at `:21`.

All images are tag-pinned in source, not digest-pinned. Current vulnerability scan results are **NOT VERIFIED** locally.

## 6. Terraform and deployment baseline

- Version constraints: Terraform `>= 1.11.0, < 2.0.0`, AWS `= 6.71.0`, random `= 3.9.0`, S3 backend: `infrastructure/terraform/environments/dev/versions.tf:1-18`.
- Lock file pins AWS `6.71.0` and random `3.9.0`: `.terraform.lock.hcl:4-7,29-32`.
- Backend bucket/key/region/encryption/locking are supplied externally: `backend.hcl.example:1-5`; tfvars examples are placeholders: `terraform.tfvars.example:4-9`; image tags must be lowercase 40-character Git SHAs: `variables.tf:129-148`.
- Resource inventory: networking module and KMS/CloudWatch (`network.tf:16,25,32,37,44,51`; `modules/networking/main.tf:1-148`), security groups (`security.tf:1-182`), ALB/WAF/target groups/listeners and `/api/*` routing (`app.tf:17-300`), ECS/IAM/service discovery (`app.tf:11,302-590`), RDS (`database.tf:1-75`), ElastiCache Redis (`redis.tf:1-37`), SNS/RabbitMQ CloudFormation (`messaging.tf:1-68`), Secrets Manager (`secrets.tf:1-52`), VPC endpoints (`endpoints.tf:3-52`), and ECR with immutability/scan-on-push/lifecycle policies (`ecr.tf:1-50`).
- ECS task images are SHA-tagged ECR images with secrets injection and readiness checks (`app.tf:410-507`); services use Fargate, private subnets and deployment circuit breakers (`app.tf:509-590`).
- CI validates Terraform with `fmt -check`, backend-free `init` and `validate` only (`ci.yml:186-188`). No apply/deploy step exists in `ci.yml:177-202` or `ui-redesign-verification.yml:1-136`.

Terraform is statically validated only. No AWS resource was provisioned and no state backend was contacted in this task.

## 7. CI baseline: pinning, gating, artifacts and scans

- SHA-pinned actions: checkout (`ci.yml:19,48,159,181,208`), setup-node with Node `24.19.0` (`:20-24,49-53`), Trivy action with CLI `v0.76.2` (`:34-41,168-175`), upload-artifact (`:72,83,108,123,138`), setup-java Java `25` (`:160-164`), Terraform `1.17.1` (`:182-185`), TFLint `v0.64.0` (`:189-197`), Checkov `soft_fail: false` (`:198-202`), Gitleaks full-history scan (`:208-215`), OSV reusable workflow scanning `apps/api/pom.xml` (`:217-226`).
- Gating web checks: `npm ci`, `npm audit --omit=dev --audit-level=moderate`, lint, typecheck, test, build (`ci.yml:25-31`).
- Gating image scans fail on `HIGH,CRITICAL` via `exit-code: '1'` (`:34-41,168-175`).
- Gating API Maven verify with integration tests enabled (`:159-165`).
- Gating full-stack E2E uses `--wait --wait-timeout 180`, seeds, and runs shopper/checkout/insufficient-stock journeys with `E2E_BROWSERS: chromium,firefox,webkit` (`:60-69`); artifacts upload with `if: always()` (`:70-78`).
- Gating PostgreSQL recovery drill (`:79-80`) and five web security-header greps (`:92-105`).
- Gating OWASP ZAP passive baseline uses pinned `ghcr.io/zaproxy/zaproxy:2.17.0` (`:128-135`).
- Artifact/diagnostic steps are explicitly not gate evidence: browser artifacts (`:70-78`), recovery evidence (`:81-87`), response headers (`:106-112`), container diagnostics (`:113-127`), ZAP report (`:136-142`), Compose logs on failure/cleanup always (`:143-153`), UI evidence uploads (`ui-redesign-verification.yml:36-42,64-71,101-107,130-136`).
- The mocked UI smoke is explicitly non-gating: `ui-smoke-mocked` / `UI smoke (mocked API, non-gating)` with `continue-on-error: true` and Chromium only (`ui-redesign-verification.yml:109-110,123-129`).
- Bounded readiness loops: Compose wait 180 s (`ci.yml:60-61`), header retry 30 times (`:92-99`), recovery API retry 60 times (`Test-PostgresE2ERecovery.sh:163-172`), outbox/inbox settlement 120 iterations (`:104-121`), Lighthouse preview retry 30 times (`ui-redesign-verification.yml:90-100`).

Scanner configuration is verified in source. Actual current hosted scan results are **NOT VERIFIED** locally.

## 8. Stale documentation conflicts to preserve, not rewrite

| Historical claim | Current source evidence |
|---|---|
| “API does not use Redis yet” — `docs/03-architecture/IDENTITY_SCHEMA.md:39` | Spring Session Redis `application.yml:17-30`; dependencies `pom.xml:28-29`; Compose wiring `compose.yaml:22-24,43-44`; serializer `SessionSerializationConfiguration.java:15-31` |
| “Sessions held in one API process” / “Redis deferred” — `docs/reports/PHASE_2_IMPLEMENTATION_REPORT.md:59,108` | Shared session store and fail-closed filter `application.yml:17-30`, `RedisAvailabilityFilter.java:14-27`, `SecurityConfiguration.java:47-51`; same report addendum `:142` acknowledges supersession |
| “Redis only for disposable cache/rate-limit-like data” — `ADR-003-postgresql.md:7`, `DATA_ARCHITECTURE.md:3`, `SYSTEM_ARCHITECTURE.md:101` | Redis is the shared web-session store (`application.yml:17-30`; `redis.tf:10`) |
| “Phase 1 implements only UI shell and API health/info” — `ARCHITECTURE_OVERVIEW.md:3` | Current controllers implement auth/catalog/inventory/cart/orders/admin/events routes (controller citations in section 2) |
| “Order/payment/audit/recovery entities conceptual” — `DATABASE_DESIGN.md:3` | Implemented in `V4__create_order_checkout_payment_schema.sql:1-143` and `V5__create_event_driven_processing_schema.sql:1-119` |
| “API receives no DB credentials until persistence implemented” — `CONTAINER_ARCHITECTURE.md:3` | Compose supplies DB URL/user/password (`compose.yaml:18-20`); datasource config `application.yml:56-63` |

Current deployment guides correctly state no AWS apply/deployment (`FINAL_DEPLOYMENT_GUIDE.md:3,47`; `AWS_DEPLOYMENT_GUIDE.md:3,44`).

## 9. Local verification results

Run from `apps/web` unless stated otherwise. Full command output is in `docs/qa/evidence/gate1/`.

| Command | Exit | Result | Status |
|---|---:|---|---|
| `npm ci` | 0 | 247 packages; 0 vulnerabilities | PASS — Local |
| `npm run lint` | 0 | no findings | PASS — Local |
| `npm run typecheck` | 0 | no findings | PASS — Local |
| `npm test` | 0 | 29 files / 98 tests passed | PASS — Local |
| `npm run check:contrast` | 0 | 54 pairs; 0 failures | PASS — Local |
| `npm run build` | 0 | built in 1.39 s | PASS — Local |
| `npm run check:bundle` | 0 | 96,456 / 184,320 gzip bytes | PASS — Local |
| `npm run check:csp` | 0 | 105 source files + `dist` scanned | PASS — Local |
| `npm run check:deps` | 0 | exact pins present | PASS — Local |
| `npm run check:traceability` | 0 | Pass=58, Blocked=5 | PASS — Local |
| `npm run check:evidence` | 0 | phase C/D evidence present | PASS — Local |
| Guard E2E, Chromium | 0 | 22 passed | PASS — Local |
| Keyboard/motion E2E, Chromium | 0 | 6 passed | PASS — Local |
| Full responsive/axe sweep, Chromium | 0 | 140 passed | PASS — Local |
| `docker compose config --quiet` | 0 | Compose parses | PASS — Local CLI only |
| Backend build/tests | — | no tracked `mvnw`/`gradlew`; no system `mvn` | BLOCKED |
| Docker daemon/full-stack E2E | — | daemon unreachable at `npipe:////./pipe/dockerDesktopLinuxEngine` | BLOCKED |
| Firefox/WebKit local Playwright | — | only Chromium binaries installed locally | BLOCKED locally |
| Hosted CI/run `46170313377`, ZAP, Nginx runtime header, scanners, field INP | — | no local artifact/tool unavailable | NOT VERIFIED or BLOCKED |

## 10. Migration impact inventory (design input only)

No item below has been changed. Each is a required design decision before or after GATE-1, never before explicit approval.

1. **Schema/migrations:** replace Flyway PostgreSQL DDL with a MongoDB migration strategy; preserve schema versioning and validation behavior.
2. **Constraints:** CHECK/regex constraints and normalized-email uniqueness need service-layer validation plus MongoDB validators and indexes.
3. **Uniqueness:** partial unique indexes (active cart, idempotency, reservations, outbox/dead letters) need equivalent filtered/partial unique indexes or atomic guarded updates.
4. **Foreign keys:** document references and referential checks must be enforced in application services and reconciliation jobs.
5. **Concurrency:** `FOR UPDATE`, `FOR SHARE`, `SKIP LOCKED` and `ON CONFLICT` need atomic `findOneAndUpdate`, optimistic versions, or lease-based designs with explicit invariants.
6. **Transactions:** order+outbox, cart+reservation, inbox+effect, and dead-letter replay boundaries need MongoDB replica-set transactions or an explicitly accepted saga design.
7. **JSONB → BSON:** event payloads/details become documents; payload versioning and indexes must be preserved.
8. **Triggers:** PL/pgSQL immutable movement/status-history triggers need application-side writes or change-stream handlers.
9. **Outbox/inbox/projections:** publisher leases, at-least-once delivery, deduplication and order-activity projection must remain demonstrable.
10. **Auth/session:** Redis-backed sessions and CSRF remain unchanged by the data-store migration; no bearer-token redesign is implied.
11. **Backup/restore:** PostgreSQL dump/checksum/isolated-restore drill needs a MongoDB equivalent before GATE-2 cutover.
12. **Compose/Terraform:** service definitions, named volumes, health checks, RDS/ElastiCache resources and image pins are change items only after approval; no volume deletion is permitted.

Next document: `docs/migration/01-mongodb-migration-plan.md`. Execution stops at GATE-1 until the exact approval phrase is supplied.
