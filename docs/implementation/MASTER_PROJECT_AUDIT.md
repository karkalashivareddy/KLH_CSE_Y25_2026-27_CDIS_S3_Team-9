# CloudResilience — Master Project Audit (Stage 0)

**Branch:** `feat/mongodb-premium-redesign`  
**HEAD:** `b932a947ededdccd1d209f85e7c2ff4cba849087`  
**Date:** 2026-12-02  
**Environment:** Windows, Node.js/npm available, Maven wrapper present, Java 25, Docker NOT available (Docker API unreachable). No Docker Compose services can be started.  
**Pre-existing uncommitted changes:** Preserved; not touched by this audit.

---

## 1. Frontend inventory

### Routes (apps/web/src/App.tsx)

| Route | Component | Status | Notes |
|---|---|---|---|
| `/` | OverviewPage (lazy) | Implemented | Landing, hero + deferred below-fold |
| `/__design` | DesignGalleryPage (lazy, DEV only) | Implemented | Dev-only design gallery |
| `/platform` | PlatformPage (lazy) | Implemented | Platform capabilities |
| `/architecture` | ArchitecturePage (lazy) | Implemented | Architecture explorer |
| `/recovery` | RecoveryPage (lazy) | Implemented | Recovery planning |
| `/catalog` | CatalogPage (lazy) | Implemented | Product catalog, search, filters |
| `/products/:id` | ProductDetailPage (lazy) | Implemented | Product detail |
| `/cart` | CartPage (lazy, ProtectedRoute CUSTOMER) | Implemented | Cart management |
| `/checkout` | CheckoutPage (lazy, ProtectedRoute CUSTOMER) | Implemented | Checkout, simulated payment |
| `/orders` | OrderHistoryPage (lazy, ProtectedRoute CUSTOMER) | Implemented | Order history |
| `/orders/:id` | OrderDetailPage (lazy, ProtectedRoute CUSTOMER) | Implemented | Order detail |
| `/admin/catalog` | AdminCatalogPage (lazy, ProtectedRoute ADMIN) | Implemented | Admin catalog |
| `/admin/orders` | AdminOrdersPage (lazy, ProtectedRoute ADMIN) | Implemented | Admin orders |
| `/admin/orders/:id` | AdminOrderDetailPage (lazy, ProtectedRoute ADMIN) | Implemented | Admin order detail |
| `/login` | LoginPage (lazy) | Implemented | Login |
| `/register` | RegisterPage (lazy) | Implemented | Registration |
| `/account` | AccountPage (lazy, ProtectedRoute) | Implemented | Account |
| `/admin` | AdminPage (lazy, ProtectedRoute ADMIN) | Implemented | Admin dashboard |
| `*` | NotFound (lazy) | Implemented | 404 |

### Frontend checks (last executed)
- `npm run lint`: PASS (clean)
- `npm run typecheck`: PASS (clean)
- `npm test`: PASS (102/102 tests, 31 files)
- `npm run check:csp`: PASS (CSP `img-src 'self' https: data:` preserved)
- `npm run check:bundle`: PASS (initial JS gzip 97,630 bytes ≤ 184,320 budget)
- `npm run build`: PASS (Vite production build)

### Frontend known issues
- Lighthouse production-Nginx mobile: NOT PASSED after 3 measured attempts. `/` fails Perf/LCP/TBT; `/platform` fails LCP; `/catalog` passes all targets. Evidence: `docs/qa/evidence/gate1/lighthouse-median/median-summary.md`.
- Homepage contains "excessive illustrative content and weak product coherence" (per prior reports) — redesign needed per Stage 4.
- Auth-flow test timing fixed (awaited queries) to avoid lazy-chunk flake.

---

## 2. Backend inventory

### Controllers (apps/api/src/main/java/com/cloudresilience/modules/*/api/)

| Controller | Status | Notes |
|---|---|---|
| CatalogController | Implemented | PostgreSQL-backed, full CRUD, search, availability |
| CartController | Implemented | Cart CRUD via CartService |
| CheckoutController | Implemented | Checkout, idempotency, simulated payment |
| OrderController | Implemented | Orders, status, cancel, payment |
| Identity/Auth controllers | Implemented | Register, login, logout, me, CSRF |
| Admin controllers | Implemented | Category/product/inventory/admin orders |
| Events/outbox controllers | Implemented | Outbox, dead-letter, order activity |

### Services (apps/api/src/main/java/com/cloudresilience/modules/*/application/)

| Service | Status | Notes |
|---|---|---|
| CartService | Implemented | JdbcTemplate, FOR UPDATE locking, MongoDB shadow writer (flag-gated) |
| Catalog service | Implemented | Product/category CRUD |
| Checkout service | Implemented | Idempotency, inventory reservation, order creation |
| Order service | Implemented | Status history, payment, cancel |
| RegistrationService | Implemented | User registration |
| EventConsumptionService | Implemented | Inbox, idempotent consumers (processed_events) |
| OutboxWriter | Implemented | Outbox publishing |
| OrderActivityProjection | Implemented | Order activity projection |
| OrderNotificationProjection | Implemented | Notification projection |
| EngagementQueryService | Implemented | Engagement queries |

### Backend checks (last executed per M2 report)
- `./mvnw.cmd -o -B -DrunIntegrationTests=true verify`: PASS, 105 tests, 0 failures, 0 errors, 1 skipped (MongoLocalConnectionSmokeTest)
- Mongo cart repository: PASS (2 tests, Testcontainers mongo:8.0.0 replica set)
- Mongo order repository: PASS (2 tests)
- Mongo inventory repository: PASS (4 tests)
- PostgreSQL-to-Mongo snapshot migration fixture: PASS (test-fixture data only)

### Backend known issues
- Docker not available → cannot start API server, cannot verify HTTP 502 runtime issue locally
- `docker compose config --quiet`: BLOCKED (Docker CLI could not read `~/.docker/config.json`, access denied)

---

## 3. Persistence inventory

### PostgreSQL (authoritative, Flyway migrations)

| Migration | Status | Tables |
|---|---|---|
| V1__create_identity_schema.sql | Implemented | roles, users, user_roles |
| V2__create_catalog_inventory_schema.sql | Implemented | categories, products, inventory_balances, inventory_reservations, inventory_movements |
| V3__create_customer_cart_schema.sql | Implemented | carts, cart_items |
| V4__create_order_checkout_payment_schema.sql | Implemented | customer_orders, order_items, order_status_history, payments, checkout_idempotency |
| V5__create_event_driven_processing_schema.sql | Implemented | outbox, processed_events, notifications, order_activity, dead_letter |

### MongoDB (additive, `app.mongodb.enabled=false` default OFF)

| Collection | Status | Notes |
|---|---|---|
| users | Implemented (M2) | MongoUserDocument, unique email index |
| categories | Implemented (M2) | Unique slug index |
| products | Implemented (M2) | Unique SKU/slug indexes |
| inventory_balances | Implemented (M2) | Unique product index |
| inventory_reservations | Implemented (M2) | Unique order/product partial index |
| inventory_movements | Implemented (M2) | Product/time index |
| customer_carts | Implemented (M2) | Partial unique active-cart index |
| customer_cart_lines | Implemented (M2) | Unique (cartId, productId) index |
| customer_orders | Implemented (M2) | Unique order number, idempotency key |
| processed_events | Implemented (existing) | Event/consumer dedupe |
| Shadow event projection | Implemented (existing) | Feature-gated |

### Redis
- Session storage (Spring Session Data Redis)
- Namespace: `cloudresilience:sessions`
- Status: Configured, not locally verifiable (no Docker)

### RabbitMQ
- Outbox publisher, event consumers
- Durable exchanges/queues, dead-letter handling
- Status: Configured, not locally verifiable (no Docker)

---

## 4. Infrastructure inventory

### Docker Compose (compose.yaml)

| Service | Image | Status |
|---|---|---|
| web | ./apps/web (Nginx) | Configured, not started (no Docker) |
| api | ./apps/api (Spring Boot) | Configured, not started (no Docker) |
| api2 | ./apps/api (profile: two-api) | Configured, not started |
| mongo | mongo:8.0.0 (replica set) | Configured, additive, not started |
| mongo-init | mongo:8.0.0 (bootstrap) | Configured, not started |
| postgres | postgres:17.7-alpine | Configured, named volume `postgres-data` |
| redis | redis:8.4.0-alpine | Configured, named volume `redis-data` |
| rabbitmq | rabbitmq:4.0-management-alpine | Configured, named volume `rabbitmq-data` |
| prometheus | prom/prometheus:v3.16.0 | Observability profile |
| grafana | grafana:13.3.1 | Observability profile |
| loki | grafana/loki:3.7.10 | Observability profile |
| tempo | grafana/tempo:3.1.1 | Observability profile |
| otel-collector | otel/opentelemetry-collector-contrib:0.165.0 | Observability profile |
| alloy | grafana/alloy:v1.22.0 | Observability profile |
| k6 | grafana/k6:2.4.0 | Load-test profile |

### Docker status
- Docker API: NOT available (pipe `//./pipe/dockerDesktopLinuxEngine` not found)
- `docker compose config --quiet`: BLOCKED (Docker CLI config access denied)
- No containers can be started or inspected

### Nginx (apps/web/nginx-unprivileged.conf + nginx.conf)
- gzip on, trusted proxy CIDR, CSP header `img-src 'self' https: data:`
- Edge rate limiting for auth/csrf/checkout
- Status: Configured, not runtime-verifiable

### Terraform
- `.tf` files present under `infrastructure/` (need inspection)
- No `terraform apply` permitted

---

## 5. Tests inventory

### Backend tests (apps/api/src/test/)
| Test area | Status | Last result |
|---|---|---|
| Full backend verify | Implemented | PASS: 105 tests, 0 failures, 0 errors, 1 skipped |
| Mongo cart repository | Implemented | PASS (Testcontainers replica set) |
| Mongo order repository | Implemented | PASS |
| Mongo inventory repository | Implemented | PASS |
| PostgreSQL-to-Mongo migration fixture | Implemented | PASS (fixture data only) |

### Frontend tests (apps/web/src/)
| Test area | Status | Last result |
|---|---|---|
| Unit tests (vitest) | Implemented | PASS: 102 tests, 31 files |
| Auth flow | Implemented | PASS (after timing fix) |
| E2E (Playwright) | Implemented | Not run (no Docker/runtime) |

---

## 6. Status classification

| Area | Classification | Evidence |
|---|---|---|
| Frontend lint | Implemented and verified | `npm run lint` clean |
| Frontend typecheck | Implemented and verified | `tsc -b` clean |
| Frontend unit tests | Implemented and verified | 102/102 pass |
| Frontend CSP check | Implemented and verified | CSP preserved |
| Frontend bundle budget | Implemented and verified | 97,630 ≤ 184,320 gzip |
| Frontend production build | Implemented and verified | Vite build success |
| Backend Maven verify | Implemented and verified | 105 tests, 0 failures |
| Mongo M2 repositories | Implemented and verified | Testcontainers replica set tests pass |
| PostgreSQL Flyway migrations | Implemented | 5 versioned migrations |
| API runtime (HTTP 502) | **BLOCKED** | Docker unavailable; cannot start API server |
| Lighthouse performance | **NOT PASSED** | 3 attempts used; `/` and `/platform` fail targets |
| Docker Compose | **BLOCKED** | Docker API unavailable |
| Terraform fmt/validate | **NOT RUN** | No Terraform execution attempted |
| Security scans | **NOT VERIFIED locally** | A3 Trivy pom online: Maven Central 429 |
| Playwright E2E | **NOT RUN** | No Docker/runtime available |
| GATE-2 (MongoDB authority) | **Blocked by approval** | Not authorized; PostgreSQL remains authoritative |
| M3/M4 (shadow write, backfill, reconciliation) | **Blocked by approval** | Not authorized |

---

## 7. Critical blockers

1. **Docker not available** — Cannot start API, PostgreSQL, Redis, RabbitMQ, or any Compose service. HTTP 502 API-unreachable issue cannot be reproduced or fixed locally. Full-stack integration testing impossible.
2. **Lighthouse gate unmet** — `/` and `/platform` fail Performance/LCP/TBT targets after 3 measured attempts. No further attempts allowed without user re-approval.
3. **GATE-2 not authorized** — MongoDB cannot become authoritative. PostgreSQL remains authoritative.
4. **M3/M4 not authorized** — No shadow writes, backfill, or reconciliation for live traffic.

---

## 8. Next actions (priority order)

**P0:** Try Maven backend verification offline (`./mvnw.cmd -o -B -DrunIntegrationTests=true verify` in apps/api). If Maven works offline, backend is verified. If not, document as blocked.

**P0:** Create Stage 1 remediation plan for API 502 — since Docker is unavailable, inspect configuration defects statically (Nginx, application.yml, SecurityConfiguration) and document fixes.

**P1:** Frontend homepage redesign (Stage 4) — reduce illustrative content, improve product coherence per prompt requirements.

**P1:** Run frontend checks after any changes (lint, typecheck, test, CSP, bundle).

**P2:** Security hardening (Stage 3) — review CSRF, CORS, rate limiting, input validation.

**P2:** Observability and recovery documentation (Stage 6).

**P3:** Final completion report and remaining-tasks checklist (Stage 8).

---

## 9. Files modified in this session (pre-existing, preserved)

All ` M ` entries in `git status --short` are pre-existing user or prior-session changes. This audit creates only:
- `docs/implementation/MASTER_PROJECT_AUDIT.md` (this file)

No commits, pushes, merges, or deploys performed.
