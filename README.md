<div align="center">
  <img src="docs/assets/readme-hero.svg" alt="Animated 3D CloudResilience banner showing React, Spring Boot, PostgreSQL, RabbitMQ and Redis" width="100%">
</div>

<h1 align="center">CloudResilience</h1>

<p align="center">
  <strong>A secure, cost-conscious e-commerce platform and cloud resilience engineering project.</strong><br>
  Event-driven by design. Local recovery evidence is recorded with its limits. Built as a modular monolith, not a premature microservice estate.
</p>

<div align="center">

[![CI](https://img.shields.io/github/actions/workflow/status/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI)](https://github.com/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9/actions/workflows/ci.yml)
![Java 25](https://img.shields.io/badge/Java-25-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)
![Spring Boot 4](https://img.shields.io/badge/Spring%20Boot-4-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)

[Repository dashboard](#repository-dashboard) · [Architecture](#architecture) · [Capabilities](#capabilities) · [Quick start](#quick-start) · [Documentation](#documentation) · [Team](#team) · [Engineering handoff](PROJECT_COMPLETION_REPORT.md)

</div>

PostgreSQL is the authoritative store for users, catalog, inventory, carts, orders, simulated payments and durable events. Redis stores sessions; RabbitMQ carries events published from the transactional outbox. MongoDB is an additive, non-authoritative capability. The [execution tracker](docs/implementation/MASTER_EXECUTION_TRACKER.md) and [release status](docs/CURRENT_RELEASE_STATUS.md) distinguish verified behavior from open work.

<details>
<summary><strong>Table of contents</strong></summary>

- [Repository dashboard](#repository-dashboard)
- [Architecture](#architecture)
- [Status snapshot](#status-snapshot)
- [Capabilities](#capabilities)
- [Quick start](#quick-start)
- [Repository map](#repository-map)
- [Documentation](#documentation)
- [Team](#team)
- [Engineering and security](#engineering-and-security)
- [License](#license)

</details>

## Repository dashboard

<p align="center">
  <img src="docs/assets/readme-dashboard.svg" alt="Animated 3D repository dashboard with delivery phases, CI gates, runtime topology, observability and security" width="100%">
</p>

| Signal | Live badge | Signal | Live badge |
|---|---|---|---|
| CI pipeline | [![CI](https://img.shields.io/github/actions/workflow/status/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9/ci.yml?branch=main&style=flat-square&label=workflow)](https://github.com/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9/actions/workflows/ci.yml) | Last commit | ![Last commit](https://img.shields.io/github/last-commit/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9?branch=main&style=flat-square) |
| Commit activity | ![Commit activity](https://img.shields.io/github/commit-activity/m/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9?style=flat-square) | Contributors | ![Contributors](https://img.shields.io/github/contributors/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9?style=flat-square) |
| Stars | ![Stars](https://img.shields.io/github/stars/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9?style=flat-square) | Forks | ![Forks](https://img.shields.io/github/forks/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9?style=flat-square) |
| Issues | ![Issues](https://img.shields.io/github/issues/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9?style=flat-square) | Pull requests | ![Pull requests](https://img.shields.io/github/issues-pr/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9?style=flat-square) |
| Repository size | ![Repo size](https://img.shields.io/github/repo-size/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9?style=flat-square) | Primary language | ![Top language](https://img.shields.io/github/languages/top/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9?style=flat-square) |
| Security policy | [![Security policy](https://img.shields.io/badge/security%20policy-present-34D399?style=flat-square&logo=shieldsdotio&logoColor=white)](SECURITY.md) | License | ![License](https://img.shields.io/badge/license-not%20declared-94A3B8?style=flat-square) |

### Automated engineering gates

| Gate | Tooling | Evidence |
|---|---|---|
| Secret history | Gitleaks | Full-history scan on every push |
| Web quality | ESLint, TypeScript, Vitest, Vite | Lint, typecheck, unit tests, production build |
| API quality | Maven, JUnit, Testcontainers, PostgreSQL | Unit and integration verification |
| Container security | Trivy | HIGH and CRITICAL OS/library findings fail the build |
| Deployment scope | Docker Compose | Local services only; cloud provisioning is out of scope |
| Browser journeys | Playwright | Shopper, checkout and insufficient-stock flows |
| Recovery | PostgreSQL restore drill | Isolated order/payment recovery plus API smoke |
| Runtime web security | Nginx headers, OWASP ZAP | CSP and browser-hardening headers, passive baseline scan |

## Architecture

<p align="center">
  <img src="docs/assets/cloudresilience-architecture.gif" alt="Animated CloudResilience architecture: React, Spring Boot, PostgreSQL outbox, RabbitMQ consumers and Redis sessions" width="100%">
</p>

```mermaid
flowchart LR
    U[Customer browser] --> W[React 19 web app]
    W -->|HTTPS / JSON| A[Spring Boot 4 modular monolith]
    A -->|source of truth| P[(PostgreSQL 17)]
    A -->|transactional outbox| O[(Outbox table)]
    O -->|publish| Q[[RabbitMQ]]
    Q --> N[Idempotent notification consumer]
    Q --> T[Idempotent activity consumer]
    N --> P
    T --> P
    A -->|sessions only| R[(Redis)]
    A -->|metrics / traces| M[Prometheus · Grafana · Loki · Tempo · OTel]
    W -.->|static assets| G[Nginx]
    G -->|/api| A
```

The system deliberately starts as a **modular monolith**. PostgreSQL is the source of truth, checkout writes business state and an outbox record in one transaction, and RabbitMQ provides at-least-once delivery to idempotent consumers. Redis is used for shared sessions, not as a cart or catalog database. This repository supports local development and CI; it does not provision cloud infrastructure.

## Status snapshot

| Area | Current, evidence-based status |
|---|---|
| Runtime architecture | React storefront and Spring Boot modular monolith |
| Commerce persistence | PostgreSQL is authoritative; Redis stores sessions; RabbitMQ provides at-least-once event delivery |
| MongoDB | Additive M2 persistence only; not the customer-facing source of truth |
| Demo catalog | Repeatable local seed for 300 fictional SKUs; generated concept illustrations are not product photography |
| Cloud | No cloud resources provisioned and no production deployment |
| Recovery objectives | RTO/RPO have not been measured |
| Release confidence | Check the live CI badge and current workflow; open gates are tracked in the execution tracker |

Hosted CI is the current commit-level signal. The [master execution tracker](docs/implementation/MASTER_EXECUTION_TRACKER.md), [release status](docs/CURRENT_RELEASE_STATUS.md), and [final validation matrix](docs/09-testing/FINAL_VALIDATION_MATRIX.md) record verification boundaries. A passing workflow applies only to jobs it actually ran; it is not a production certification.

## Capabilities

| Capability | Current implementation |
|---|---|
| Identity and sessions | Spring Security with server-managed sessions backed by Redis |
| Catalog and inventory | PostgreSQL-backed products, categories, stock movements, reservation and public search/filter/pagination APIs |
| Shopping cart | Customer-owned PostgreSQL cart with server-side price and inventory checks |
| Checkout and orders | Simulated payment flow, immutable order snapshots, idempotency, reservation and status history |
| Events | Transactional outbox, RabbitMQ delivery, idempotent consumers and operator replay surfaces |
| Observability | Local Compose profiles for metrics, logs and traces; consult current deployment documentation before enabling |
| MongoDB | Additive persistence capability under the approved migration gates; not used as live commerce authority |
| Recovery | Scripts and isolated checks exist; production recovery automation and measured RTO/RPO are not claimed |
| Payments and cloud | Payment is simulated; no cloud services or paid infrastructure are deployed |

See the [project handoff](PROJECT_COMPLETION_REPORT.md), [current execution tracker](docs/implementation/MASTER_EXECUTION_TRACKER.md), [system architecture](docs/03-architecture/SYSTEM_ARCHITECTURE.md), [event-driven architecture](docs/03-architecture/EVENT_DRIVEN_ARCHITECTURE.md), [restore runbook](docs/07-disaster-recovery/RESTORE_RUNBOOK.md), [multi-cloud architecture comparison](docs/03-architecture/MULTI_CLOUD_PORTABILITY.md), and [cost comparison](docs/08-finops/MULTI_CLOUD_COST_COMPARISON.md) for implementation detail and scope.

## Quick start

Prerequisites and exact commands are maintained in [Local development](docs/10-deployment/LOCAL_DEVELOPMENT.md). The frontend requires Node.js 24 LTS and npm. The backend requires Java 25 and Maven 3.9.9+. Docker Desktop is needed for Compose, the web container and Testcontainers.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up --build
```

```bash
test -e .env || cp .env.example .env
docker compose up --build
```

Useful local endpoints after Compose starts:

| Surface | URL |
|---|---|
| Web application | `http://localhost:5173` |
| API | `http://localhost:8080` |
| Grafana (observability profile) | `http://localhost:3000` |
| Prometheus (observability profile) | `http://localhost:9090` |

Do not treat a command as verified unless the validation report records its result. A Compose setup is not a cloud deployment. Never commit `.env` or real credentials.

## Repository map

```text
apps/web/                 React + TypeScript frontend
apps/api/                 Spring Boot modular-monolith API
infrastructure/           Local recovery scripts
docs/                     Product, architecture, security, testing, operations
.github/workflows/        CI checks; no cloud credentials
```

## Documentation

<details open>
<summary><strong>Product, architecture and delivery</strong></summary>

- [Project charter](docs/01-project-overview/PROJECT_CHARTER.md)
- [Requirements](docs/02-requirements/REQUIREMENTS_SPECIFICATION.md)
- [System architecture](docs/03-architecture/SYSTEM_ARCHITECTURE.md)
- [Final system architecture](docs/03-architecture/FINAL_SYSTEM_ARCHITECTURE.md)
- [Architecture decisions](docs/04-architecture-decisions/)
- [Event-driven architecture](docs/03-architecture/EVENT_DRIVEN_ARCHITECTURE.md)
- [Event catalog](docs/03-architecture/EVENT_CATALOG.md)
- [Catalog and inventory design](docs/03-architecture/CATALOG_INVENTORY_DESIGN.md)
- [Distributed sessions and cart design](docs/03-architecture/DISTRIBUTED_STATE_CART_DESIGN.md)
- [Order and checkout design](docs/03-architecture/ORDER_CHECKOUT_DESIGN.md)
- [Identity schema](docs/03-architecture/IDENTITY_SCHEMA.md)
- [Multi-cloud architecture comparison](docs/03-architecture/MULTI_CLOUD_PORTABILITY.md)

</details>

<details open>
<summary><strong>Security, observability and testing</strong></summary>

- [Security and threat model](docs/05-security/SECURITY_ARCHITECTURE.md)
- [Authentication and sessions](docs/05-security/AUTHENTICATION_AND_SESSIONS.md)
- [Observability architecture](docs/03-architecture/OBSERVABILITY_ARCHITECTURE.md)
- [SLO/SLI definitions](docs/07-observability/SLO_SLI_DEFINITIONS.md)
- [Alerting runbook](docs/07-observability/ALERTING_RUNBOOK.md)
- [Dashboard catalog](docs/07-observability/DASHBOARD_CATALOG.md)
- [Load-test results](docs/07-observability/LOAD_TEST_RESULTS.md)
- [Testing strategy](docs/09-testing/TEST_STRATEGY.md)
- [Final validation matrix](docs/09-testing/FINAL_VALIDATION_MATRIX.md)

</details>

<details open>
<summary><strong>Deployment, recovery and operations</strong></summary>

- [Local development](docs/10-deployment/LOCAL_DEVELOPMENT.md)
- [API endpoint reference](docs/10-deployment/API_ENDPOINTS.md)
- [Toolchain versions](docs/10-deployment/TOOLCHAIN_VERSIONS.md)
- [Final deployment guide](docs/10-deployment/FINAL_DEPLOYMENT_GUIDE.md)
- [Historical AWS target design](docs/03-architecture/AWS_TARGET_ARCHITECTURE.md)
- [DR restore runbook](docs/07-disaster-recovery/RESTORE_RUNBOOK.md)
- [Final recovery summary](docs/12-disaster-recovery/FINAL_RECOVERY_SUMMARY.md)
- [Multi-cloud cost comparison](docs/08-finops/MULTI_CLOUD_COST_COMPARISON.md)
- [Cost management strategy](docs/08-finops/COST_MANAGEMENT_STRATEGY.md)
- [Project completion handoff](PROJECT_COMPLETION_REPORT.md)
- [Team workflow](docs/11-team-workflow/BRANCHING_STRATEGY.md)

</details>

## Team

| Roll number | Name | Initial focus |
|---|---|---|
| 2520030105 | Karkala Shiva Reddy | Architecture, DevSecOps, CI/CD, resilience, integration |
| 2520030203 | Harivikash Katta | Backend, APIs, data, distributed systems, backend testing |
| 2520030286 | Kari Prudhi Sai | Frontend, dashboard, observability UI, E2E, documentation support |

Responsibilities are collaborative; see [team responsibilities](docs/11-team-workflow/TEAM_RESPONSIBILITIES.md).

## Engineering and security

- **Secure defaults:** CSP, referrer policy, nosniff, frame denial and permissions policy are asserted against the deployable Nginx image.
- **Scan before shipping:** secret history, dependency audit and container images are checked in CI.
- **Evidence over claims:** each validation record names the exact command, environment and result; unmeasured RTO/RPO and unrun failure drills stay open.
- **No hidden cloud spend:** no cloud resources, paid services or production deployment have been created. `.env` is ignored; `.env.example` contains local-only defaults.
- **Delivery evidence:** the Actions page and CI badge show the current `main` result; report counts are revision-specific and historical counts are not presented as current.

Read [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), and the [cost policy](docs/08-finops/COST_MANAGEMENT_STRATEGY.md) before changing the delivery or deployment posture. Review the current dependency scan and security handoff for active findings; a passing production dependency audit does not establish that every development-toolchain risk is resolved.

## License

No license is declared. All rights remain with their respective owners; do not assume reuse rights. A license should be selected by the repository maintainers before one is added.
