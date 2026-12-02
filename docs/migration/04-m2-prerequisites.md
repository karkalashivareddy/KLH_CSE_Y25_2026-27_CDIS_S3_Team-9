# M2 prerequisites — versions, replica-set topology and parity tests (DESIGN ONLY)

**Document status:** design/report only. Created 2026-11-30 on `feat/mongodb-premium-redesign`. **No dependency, Compose, Terraform, Spring configuration, application code, data migration, volume change or deployment was performed.** M2 implementation is **NOT APPROVED** by this document.

Source of truth for the contract: `docs/migration/02-m1-invariant-contract.md`. PostgreSQL remains authoritative until GATE-2.

---

## 1. Version facts resolved from the Spring Boot BOM (executed locally)

Read from the cached Maven POMs on this machine:

| Item | Value | Evidence |
| --- | --- | --- |
| Spring Boot parent in `apps/api/pom.xml:4` | `4.1.2` | direct POM read |
| `spring-data-bom.version` in `spring-boot-dependencies-4.1.2.pom:195` | `2026.0.2` | direct POM read |
| `spring-data-mongodb` from `spring-data-bom-2026.0.2.pom:111-112` | `5.1.2` | direct POM read |
| `mongodb.version` / driver BOM in `spring-boot-dependencies-4.1.2.pom:153,3443-3445` | `5.8.1` | direct POM read |
| `testcontainers-bom.version` in `spring-boot-dependencies-4.1.2.pom:209,3597-3599` | `2.0.5` | direct POM read |
| `spring-boot-testcontainers` (managed by Boot) | `4.1.2` | direct POM read |

**Important project-specific deviation:** `apps/api/pom.xml:11` currently overrides `testcontainers.version` to `1.21.4`. If `org.testcontainers:mongodb` is added without changing that property, it resolves to **1.21.4**, not the Boot-managed **2.0.5**. Aligning that property is a decision requiring approval; this document does not change it. The locally cached `org/springframework/data/spring-data-mongodb/5.1.1` directory is a stale cache entry and is not the BOM-resolved version.

No `spring-boot-starter-data-mongodb`, `spring-boot-testcontainers`, `de.flapdoodle` or `org.testcontainers:mongodb` dependency was added or resolved during this step. These versions are **BOM facts**, not proof that a dependency tree builds.

---

## 2. Replica-set topology prerequisite

`02-m1-invariant-contract.md:1.6` requires a replica set before multi-document transactions are exercised. Design for a **new, separate local Compose project** (for example `cr-m2-mongo`), never reusing or deleting existing named volumes:

| Element | Design |
| --- | --- |
| Database image | `mongo` 8.x tag, to be resolved to an immutable `@sha256:` digest at implementation time using the same `docker buildx imagetools inspect` method recorded in `docs/security/S4_DIGEST_PINNING.md`. No image is pulled or pinned by this document. |
| Server command | `mongod --replSet rs0 --bind_ip_all --quiet` on an internal-only port; no host port publication needed for application tests. |
| Init step | A one-shot init service runs `rs.initiate({_id:'rs0',members:[{_id:0,host:'mongo:27017'}]})` via `mongosh`, with a health/wait gate so tests do not start before `rs.status().ok === 1` and a primary is elected. |
| Volumes | New dedicated named volumes for data and (if needed) config. Existing PostgreSQL/Redis/RabbitMQ volumes remain untouched; no `docker volume rm` or `compose down -v`. |
| Application config | Flag-gated, additive MongoDB settings only when M2 is approved. PostgreSQL stays the authoritative store; no route, auth guard, API contract or E2E hook changes. |
| Testcontainers | Use a replica-set-capable MongoDB test container. Verify the pinned Testcontainers version's replica-set API at implementation time; if `MongoDBContainer` in the resolved version cannot initiate a replica set, use a companion init container/script. Do not claim transactional parity on a standalone container. |
| Verification to run at implementation time | `docker compose -p cr-m2-mongo config --quiet`, container health, `rs.status()` primary election, and a multi-document transaction smoke test. All are **NOT RUN** in this design step. |

---

## 3. M1 parity test requirements before any M2 PASS claim

Each item below is a test that must exist and pass on both PostgreSQL (baseline) and MongoDB (shadow) before parity can be claimed. This is a checklist derived from `02-m1-invariant-contract.md`, not a report of executed tests.

| Group | Required parity evidence |
| --- | --- |
| Identity (I1–I5) | UUID `_id` equality; role enum rejection; normalized-email uniqueness including case/whitespace variants; no duplicate/orphan role grants; role lookup ordering. |
| Catalog/inventory (C1–C9) | Slug and SKU validators and uniqueness; negative test for every SQL CHECK (price/status/currency/quanti ty); category delete restriction; public list ordering; one inventory document per product; `reserved <= onHand`; reservation lifecycle and duplicate `(orderId, productId)` conflict; movement delta/snapshot arithmetic; append-only journal and tamper detection; history ordering. |
| Cart (K1–K5) | One ACTIVE cart per user under concurrency; status enum; one line per product; quantity bounds; FK/orphan scans; 20-way concurrent mutation with consistent totals and a single optimistic-version winner. |
| Orders/payments/idempotency (O1–O9+) | Same idempotency key + hash returns original order; different hash returns 409; every illegal status/payment transition rejected; amount arithmetic and USD-only checks; key/hash regex; cancel reason required; payment state and notification/outbox semantics. |
| Outbox/events | At-least-once delivery with `(event_id, consumer_name)` deduplication; dead-letter and order-activity parity; duplicate event produces one durable effect. |
| Reconciliation | Per-aggregate count/checksum/invariant report with zero unexplained drift; clean report is evidence for a decision, **not** a claim of cross-store atomicity. |
| API surface | Frozen route list, URL-pattern guards, deny-by-default fallback, Redis sessions/CSRF and all E2E hooks unchanged; full E2E suite still passes. |

---

## 4. Explicitly not done

- No `pom.xml`, `compose.yaml`, Terraform or application file was edited.
- No dependency was added or downloaded; no `terraform apply`, container start or volume change occurred.
- No MongoDB instance, replica set or transaction was executed.
- No parity claim is made. M2 remains **NOT APPROVED**.
