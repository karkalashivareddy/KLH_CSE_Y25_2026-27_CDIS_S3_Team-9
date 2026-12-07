<div align="center">
  <img src="docs/assets/readme-hero.svg" alt="CloudResilience animated architecture banner in the AURORA forest, emerald and champagne palette" width="100%">
</div>

<h1 align="center">CloudResilience</h1>
<p align="center"><strong>Premium Commerce. Resilient Engineering.</strong><br>A considered storefront backed by transactional commerce, durable events and an honest recovery story.</p>

<p align="center"><a href="#showcase">Showcase</a> · <a href="#capabilities">Capabilities</a> · <a href="#architecture">Architecture</a> · <a href="#quick-start">Quick start</a> · <a href="#verification">Verification</a> · <a href="#documentation">Documentation</a></p>

<p align="center">
  <a href="https://github.com/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI" alt="Current GitHub Actions CI workflow status"></a>
  <img src="https://img.shields.io/badge/Java-25-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white" alt="Java 25">
  <img src="https://img.shields.io/badge/Spring%20Boot-4.1.2-6DB33F?style=for-the-badge&logo=springboot&logoColor=white" alt="Spring Boot 4.1.2">
  <img src="https://img.shields.io/badge/React-19.3.1-149ECA?style=for-the-badge&logo=react&logoColor=white" alt="React 19.3.1">
  <img src="https://img.shields.io/badge/TypeScript-6.0.3-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 6.0.3">
  <img src="https://img.shields.io/badge/PostgreSQL-17.7-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL 17.7">
</p>
<p align="center">
  <img src="https://img.shields.io/badge/Redis-session%20store-8B1E24?style=flat-square&logo=redis&logoColor=white" alt="Redis sessions">
  <img src="https://img.shields.io/badge/RabbitMQ-event%20delivery-FF6600?style=flat-square&logo=rabbitmq&logoColor=white" alt="RabbitMQ event delivery">
  <img src="https://img.shields.io/badge/Docker%20Compose-local%20environment-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker Compose local environment">
  <img src="https://img.shields.io/badge/Payments-simulated-C9A66B?style=flat-square" alt="Payments are simulated">
  <img src="https://img.shields.io/badge/License-not%20declared-68736D?style=flat-square" alt="No repository license declared">
</p>

> AURORA Signature is the storefront design language. PostgreSQL is the commerce source of truth; Redis backs sessions; RabbitMQ carries asynchronously published events. Payment is simulated, and this repository has no public cloud deployment.

<details>
<summary><strong>Contents</strong></summary>

- [At a glance](#at-a-glance) · [Product vision](#product-vision) · [Showcase](#showcase) · [Demonstrations](#demonstrations)
- [Capabilities](#capabilities) · [Engineering highlights](#engineering-highlights) · [Architecture](#architecture) · [Technology](#technology)
- [Commerce lifecycle](#commerce-lifecycle) · [Data model](#data-model) · [Repository map](#repository-map) · [Quick start](#quick-start)
- [Routes and APIs](#routes-and-apis) · [Verification](#verification) · [Security](#security) · [Resilience and recovery](#resilience-and-recovery)
- [Performance and accessibility](#performance-and-accessibility) · [Documentation](#documentation) · [Release status and next work](#release-status-and-next-work) · [Team](#team) · [License](#license)
</details>

## At a glance

| | Verified project snapshot |
|---|---|
| Product | Customer storefront and resilience-engineering course project |
| Catalog snapshot | 304 published demo listings across 13 active categories, last recorded read-only API check on 2026-12-05 |
| Product media | Current manifest maps all 304 catalog SKUs: 82 licensed representative product-type photos, 29 generated concept photos and 193 generated fictional product visualizations. Every primary and responsive variant exists and decodes; exact-SKU semantic acceptance remains open |
| Architecture | React + TypeScript web client; Spring Boot modular monolith; PostgreSQL, Redis and RabbitMQ |
| Payment | Simulated provider only; no real card processing |
| Deployment | Local Docker Compose and CI. No cloud environment is provisioned or deployed |
| Recovery | Procedures and isolated verification tooling exist; RTO/RPO are not measured |

Catalog and media counts are dated snapshots, not live counters. Recheck the API and [media audit](docs/assets/IMAGE_CREDITS.md) before treating them as current. The 2026-12-05 automated audit found no missing/broken variants, exact or perceptual duplicates, or card-budget failures; it does not replace a complete human semantic review of every SKU image. Unintegrated source masters are not included in the manifest count.

<p align="center"><img src="docs/assets/readme-dashboard.svg" alt="Animated delivery and resilience overview. CI rows show configured check types, not successful results; recovery objectives are not measured and deployment is local." width="100%"></p>

## Product vision

CloudResilience pairs an editorial commerce experience with engineering controls that matter to a store: authoritative prices and inventory, customer-owned orders, idempotent checkout boundaries and asynchronous order events. It aims to make shopping useful while keeping reliability claims inspectable.

The customer-facing experience is shopping-focused. Architecture and recovery information lives in repository documentation rather than an engineering workspace in the storefront.

## Showcase

### AURORA storefront

Local homepage capture from 2026-12-04, retained as visual context. It predates the latest media integration and is not final live-application acceptance evidence.

<p align="center"><img src="docs/assets/readme/screenshots/storefront-home-1200.webp" alt="CloudResilience homepage with AURORA forest, cream and editorial storefront styling" width="100%"></p>

### Customer account

The account overview and profile navigation have focused browser coverage using isolated synthetic data. The isolated V15 release candidate includes persisted profile and address workflows, a PostgreSQL wishlist, persisted order-event notifications, and credential-recovery rate limits. Screenshots with fixture identity and order data are omitted from this public showcase so test records are not presented as real customer information. Backend integration covers recovery-token single use and session invalidation; full cross-browser account journeys remain unverified.

V15 adds a persistent password-recovery request cooldown. It is applied to the isolated release-candidate database and covered by a populated V10-to-V15 migration Testcontainers test. The primary V10 database has not been migrated.

## Demonstrations

The repository includes animated, locally authored SVG brand and architecture graphics. No storefront interaction recording is included in this revision. Static screenshots and explanatory diagrams are kept distinct from demonstrations of runtime behavior.

## Capabilities

| Area | Implementation and boundary |
|---|---|
| Storefront | Homepage, category/catalog browsing, product detail, search suggestions, filters, sorting and server pagination are wired to the existing API. All 304 SKUs now have manifest media and responsive variants; exact-SKU semantic acceptance remains incomplete |
| Customer identity | Spring Security registration, sign-in and server-managed session. The shared account menu uses the authenticated identity and backend logout |
| Customer account | Isolated V15 candidate verifies persisted profile/address updates, owner-scoped wishlist, order-event notifications, and recovery controls. The primary V10 runtime does not include candidate migrations; do not assume candidate APIs are deployed there |
| Cart and checkout | Cart and authenticated checkout use backend endpoints in the candidate. Payment is simulated. Guest cart merge is implemented and under cross-browser verification; guest checkout remains outstanding. Do not use demo checkout against a customer database |
| Orders | Order list/detail views use API records and supported status history; no fabricated carrier events are shown |
| Administration | Protected administration route surfaces exist. Full authenticated admin workflow verification remains open |
| Events | PostgreSQL transactional outbox, RabbitMQ publishing and idempotent consumer mechanisms are present |
| Observability | Local Compose configuration and documentation cover metrics, logs and traces; runtime health depends on environment |

Not claimed complete: reviewed product imagery for every listing, guest checkout, full password-recovery browser verification, complete cross-browser account/cart journeys, production carrier integration, real payments, public cloud deployment or formal measured recovery objectives.

## Engineering highlights

- **PostgreSQL is authoritative.** Catalog, inventory, carts, orders and payment state are relational business records.
- **Checkout uses idempotency boundaries.** Unique customer/key constraints and request hashes protect retries; payment remains simulated.
- **Outbox publication separates commit from delivery.** Business state and event records are written transactionally before asynchronous publication.
- **Delivery is at least once.** Consumers use deduplication/idempotency; the project does not claim exactly-once transport.
- **Inventory is server-validated.** Reservations and database constraints protect stock invariants.
- **Customer resources require ownership checks.** Account data is not public catalog content.

See the [master execution tracker](docs/implementation/MASTER_EXECUTION_TRACKER.md) and [release status](docs/CURRENT_RELEASE_STATUS.md) for implementation and verification boundaries.

## Architecture

<p align="center"><img src="docs/assets/readme/architecture-flow.svg" alt="Animated architecture diagram showing browser requests to a Spring Boot modular monolith, PostgreSQL transactions and outbox, RabbitMQ consumers, Redis sessions and local observability" width="100%"></p>

The API is a modular monolith, not a microservices deployment. Synchronous commerce requests reach Spring Boot; PostgreSQL holds authoritative business state. A committed outbox event is published to RabbitMQ for asynchronous consumers. Redis stores sessions, not catalog or order data. Observability components are local configuration, not evidence of a deployed cloud platform.

## Technology

<p align="center"><img src="docs/assets/readme/technology-stack.svg" alt="CloudResilience technology stack grouped by storefront, API, persistence, messaging and local verification" width="100%"></p>

| Technology | Role |
|---|---|
| React 19.3.1, TypeScript 6.0.3, Vite 8.3.8 | Typed storefront and administration UI |
| Java 25, Spring Boot 4.1.2 | Modular commerce API, validation, security and application services |
| PostgreSQL 17.7 | Relational source of truth and Flyway-managed schema |
| Redis | Shared server-side session storage |
| RabbitMQ | Asynchronous event delivery |
| Docker Compose | Local service orchestration and CI environments |
| Vitest, Playwright, JUnit, Testcontainers | Unit, browser and service integration verification |

Versions come from the current package manifest, Maven build and local service configuration. See [toolchain versions](docs/10-deployment/TOOLCHAIN_VERSIONS.md).

## Commerce lifecycle

<p align="center"><img src="docs/assets/readme/commerce-lifecycle.svg" alt="Animated commerce flow from catalog and cart through checkout, server-side validation, PostgreSQL order and outbox transaction, simulated payment and asynchronous processing" width="100%"></p>

Final amount and stock checks are server responsibilities. The payment adapter is simulated. A database commit is not the same as RabbitMQ delivery: the outbox permits publication retries, while consumers must tolerate duplicate delivery.

## Data model

Representative tables from checked-in Flyway migrations (columns and auxiliary workflow tables omitted for readability):

```mermaid
erDiagram
  USERS ||--o{ CARTS : owns
  CARTS ||--o{ CART_ITEMS : contains
  PRODUCTS ||--o{ CART_ITEMS : selected
  CATEGORIES ||--o{ PRODUCTS : groups
  PRODUCTS ||--|| INVENTORY : tracked_by
  USERS ||--o{ CUSTOMER_ORDERS : places
  CUSTOMER_ORDERS ||--|{ ORDER_ITEMS : snapshots
  PRODUCTS ||--o{ ORDER_ITEMS : referenced_by
  CUSTOMER_ORDERS ||--|| PAYMENTS : simulated_payment
  CUSTOMER_ORDERS ||--o{ ORDER_STATUS_HISTORY : records
```

`order_items` preserve purchase-time SKU, name and unit-price snapshots. Foreign keys, checks, unique keys and transactions protect invariants. See [identity schema](docs/03-architecture/IDENTITY_SCHEMA.md) and [checkout design](docs/03-architecture/ORDER_CHECKOUT_DESIGN.md).

## Repository map

```text
apps/web/                 React + TypeScript storefront
apps/api/                 Spring Boot modular-monolith API and Flyway migrations
infrastructure/           Local operations and recovery configuration
scripts/                  Catalog, verification and development utilities
docs/                     Product, architecture, security, testing and operations
.github/workflows/        CI and UI verification workflows
```

## Quick start

See the [local development guide](docs/10-deployment/LOCAL_DEVELOPMENT.md) for environment values, service profiles and troubleshooting. Toolchain: Node.js 24 with npm 11, Java 25, Maven wrapper and Docker Desktop with Compose for the integrated stack.

From the repository root, create the ignored local environment file and start configured services:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up --build
```

```bash
test -e .env || cp .env.example .env
docker compose up --build
```

| Local service | Address |
|---|---|
| Web | `http://localhost:5173/` (default Docker Compose address after startup) |
| API | `http://localhost:8080/` (default Docker Compose address after startup) |
| OpenAPI UI | `http://localhost:8080/swagger-ui/index.html` (when enabled by the local API profile) |

Compose is local orchestration, not cloud deployment. Never commit `.env`, real credentials or customer data. The current integrated isolated release candidate is `http://127.0.0.1:5175/`, with API proxy health at `/api/v1/health`, direct API at port 18083, an isolated V15 database and 304 catalog listings. The primary Compose database remains V10. The populated V10-to-V15 migration test runs in disposable Testcontainers; no migration was applied to the primary database. See [release status](docs/CURRENT_RELEASE_STATUS.md) for exact evidence boundaries.

## Routes and APIs

Routes reflect the current React router. Backend authorization remains authoritative.

| Route | Purpose |
|---|---|
| `/` | Storefront home |
| `/catalog` | Product discovery and filters |
| `/products/:id` | Product detail |
| `/cart`, `/checkout` | Cart and authenticated simulated checkout; guest checkout is not implemented |
| `/orders`, `/orders/:id` | Authenticated customer order list and detail |
| `/account`, `/account/addresses`, `/account/security`, `/account/notifications`, `/account/wishlist` | Authenticated account overview, address book, security, order notifications, and saved products; V15 candidate persistence is ahead of the primary V10 runtime |
| `/compare` | Product comparison |
| `/login`, `/register` | Customer authentication |
| `/forgot-password`, `/reset-password` | Password recovery request and reset routes; full browser verification remains open |
| `/admin`, `/admin/catalog`, `/admin/orders`, `/admin/orders/:id` | Protected administration surfaces |
| `*` | Branded not-found route |

Engineering overview pages are intentionally not storefront routes. Find architecture and recovery information in [Documentation](#documentation). Representative API operations are listed in the [API endpoint reference](docs/10-deployment/API_ENDPOINTS.md); Springdoc/OpenAPI is configured in the API.

## Verification

Results below reflect local verification on 2026-12-05. They do not claim remote GitHub Actions is green, and fixture-driven browser suites are not a substitute for live commerce acceptance. A two-worker attempt was stopped for resource control; the full matrix then completed at one worker.

| Check | Recorded result |
|---|---|
| Web lint, TypeScript, production build and Vitest | Passed; 123/123 Vitest tests |
| Contrast, CSP and bundle budget | Passed; CSP scanned 1,521 files; initial-route gzip 148,258 bytes / 184,320-byte budget |
| Traceability | 58 checks passed; 5 remain blocked |
| Playwright (1 worker, current candidate) | 142 passed, 18 skipped, 0 failed across Chromium, Firefox and WebKit. Fifteen skips require isolated live-commerce services; three are compact-only scenarios |
| Maven + Testcontainers | 87 total: 87 passed, 0 skipped, 0 failed. Run with Docker against disposable PostgreSQL/Redis test containers; not proof of every customer commerce workflow |
| Mobile Lighthouse (production preview, single runs) | `/`: performance 91, LCP 3,500 ms, TBT 68 ms, CLS 0; `/catalog`: performance 93, LCP 3,283 ms, TBT 32 ms, CLS 0. Both miss the LCP target of <2,500 ms |
| Integrated candidate | `http://127.0.0.1:5175/`; API proxy health returns UP, isolated V15 database, 304-product catalog; primary database remains V10 |
| Isolated resilience | Redis and RabbitMQ interruption checks passed; backup/restore stage timings are documented but are not formal service RTO/RPO measurements |
| Remote GitHub Actions | Not rerun on the current uncommitted tree; no green remote CI claim |
| Migration source | V15 is applied to the isolated candidate and covered by V10-to-V15 populated migration integration tests; primary V10 remains unchanged |

Consult the dated [execution tracker](docs/implementation/MASTER_EXECUTION_TRACKER.md) for evidence boundaries. Counts in separate runs are not combined into a single test invocation.

## Security

The API uses Spring Security, server-managed sessions, CSRF protection, role-aware authorization, request validation and resource ownership checks. Web delivery configuration includes a strict Content Security Policy and security headers; automated source/deployable-header checks are recorded in CI and project evidence.

No formal penetration test or security certification is claimed. Read [security architecture](docs/05-security/SECURITY_ARCHITECTURE.md), [authentication and sessions](docs/05-security/AUTHENTICATION_AND_SESSIONS.md), and [SECURITY.md](SECURITY.md). Keep local secrets in ignored environment files.

## Resilience and recovery

<p align="center"><img src="docs/assets/readme/recovery-flow.svg" alt="Recovery workflow showing an isolated fixture, PostgreSQL backup and restore, invariant checks and API smoke validation" width="100%"></p>

Recovery documentation and scripts describe backup, isolated restoration and validation. This diagram is explanatory, not evidence of a new drill in this README pass. RTO/RPO are unmeasured; no production recovery result or cloud deployment is claimed. See the [restore runbook](docs/07-disaster-recovery/RESTORE_RUNBOOK.md) and [recovery summary](docs/12-disaster-recovery/FINAL_RECOVERY_SUMMARY.md).

## Performance and accessibility

The frontend uses local font packages, local image assets, route-level UI chunks and reduced-motion-aware effects. Latest production-preview mobile single runs scored 91 at `/` and 93 at `/catalog`, but LCP was 3.5 s and 3.283 s respectively, above the 2.5 s target. These results are not medians and were collected while the API was unavailable. See the [final validation matrix](docs/09-testing/FINAL_VALIDATION_MATRIX.md).

Accessibility work includes semantic controls, keyboard focus behavior, contrast checks and reduced-motion handling. Automated checks do not constitute WCAG certification.

## Documentation

<details><summary><strong>Product and architecture</strong></summary>

- [Project charter](docs/01-project-overview/PROJECT_CHARTER.md)
- [Requirements](docs/02-requirements/REQUIREMENTS_SPECIFICATION.md)
- [System architecture](docs/03-architecture/SYSTEM_ARCHITECTURE.md)
- [Event-driven architecture](docs/03-architecture/EVENT_DRIVEN_ARCHITECTURE.md)
- [Event catalog](docs/03-architecture/EVENT_CATALOG.md)
- [Catalog and inventory](docs/03-architecture/CATALOG_INVENTORY_DESIGN.md)
- [Cart and distributed state](docs/03-architecture/DISTRIBUTED_STATE_CART_DESIGN.md)
- [Order and checkout](docs/03-architecture/ORDER_CHECKOUT_DESIGN.md)
- [Architecture decisions](docs/04-architecture-decisions/)

</details>
<details><summary><strong>Security, testing and operations</strong></summary>

- [Security architecture](docs/05-security/SECURITY_ARCHITECTURE.md)
- [Authentication and sessions](docs/05-security/AUTHENTICATION_AND_SESSIONS.md)
- [Testing strategy](docs/09-testing/TEST_STRATEGY.md)
- [Final validation matrix](docs/09-testing/FINAL_VALIDATION_MATRIX.md)
- [Local development](docs/10-deployment/LOCAL_DEVELOPMENT.md)
- [API reference](docs/10-deployment/API_ENDPOINTS.md)
- [Toolchain versions](docs/10-deployment/TOOLCHAIN_VERSIONS.md)
- [Deployment guide](docs/10-deployment/FINAL_DEPLOYMENT_GUIDE.md)
- [Recovery runbook](docs/07-disaster-recovery/RESTORE_RUNBOOK.md)
- [Load-test results](docs/07-observability/LOAD_TEST_RESULTS.md)

</details>
<details><summary><strong>Current status and contribution</strong></summary>

- [Master execution tracker](docs/implementation/MASTER_EXECUTION_TRACKER.md)
- [Current release status](docs/CURRENT_RELEASE_STATUS.md)
- [Product image credits and coverage](docs/assets/IMAGE_CREDITS.md)
- [README visual asset provenance](docs/assets/readme/ASSET_PROVENANCE.md)
- [Contribution guide](CONTRIBUTING.md)
- [Security reporting](SECURITY.md)
- [Team responsibilities](docs/11-team-workflow/TEAM_RESPONSIBILITIES.md)
- [Project handoff](PROJECT_COMPLETION_REPORT.md)

</details>

## Release status and next work

The isolated V15 candidate includes persisted profile/address management, wishlist, order notifications, password change/recovery, and guest-cart merge. Testcontainers now passes the complete 87-test Maven suite with zero skips. Evidence still varies by workflow: complete password-recovery browser coverage and Firefox/WebKit cart journeys remain open. Guest checkout is not implemented. The primary runtime remains on V10 and was not migrated.

The latest catalog snapshot contains 304 products across 13 categories. The source manifest now has 304 mapped SKUs (82 licensed representative product-type photos, 29 generated concept photos and 193 generated fictional visualizations). The 2026-12-05 asset audit verified file decoding, responsive variants, duplicate checks and card budgets; complete semantic review remains open. Mobile Lighthouse, the full browser matrix, remaining commerce requirements, formal recovery measurements and remote CI remain release blockers. The authoritative requirement status is the [execution tracker](docs/implementation/MASTER_EXECUTION_TRACKER.md), not the visual README assets.

## Team

CloudResilience is Team 9's Cloud Infrastructure and Services course project at KL University. The table lists documented initial focus areas, not exclusive ownership or a claim that all listed work is complete.

| Roll number | Member | Documented initial focus |
|---|---|---|
| 2520030105 | Karkala Shiva Reddy | Architecture, DevSecOps, CI/CD, disaster recovery and integration |
| 2520030203 | Harivikash Katta | Backend modules, APIs, database, distributed systems and backend testing |
| 2520030286 | Kari Prudhi Sai | Frontend, dashboard, observability UI, E2E and documentation support |

See [team responsibilities](docs/11-team-workflow/TEAM_RESPONSIBILITIES.md) and [contribution guidance](CONTRIBUTING.md). Course code is omitted because it was not confirmed in checked project evidence.

## License

No `LICENSE` file is declared in this repository. All rights remain with their respective owners; do not assume this code or its assets are licensed for reuse. Maintainers should add a license only after selecting intended terms.

<div align="center">
  <img src="docs/assets/readme/section-divider.svg" alt="Animated champagne and emerald line divider" width="100%">
  <img src="docs/assets/readme/footer-banner.svg" alt="Built for experience. Engineered for resilience. Original animated CloudResilience closing banner." width="100%">
  <sub>CloudResilience · AURORA Signature · Demo storefront with simulated payments</sub>
</div>
