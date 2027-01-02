# Resilience verification — 2026-12-30

## Current candidate scope — 2027-01-02

The current wrapper now targets Compose project `cloudresilience-release-20261230`, its project-scoped PostgreSQL database at Flyway V31, and six services (`web`, `api`, `postgres`, `redis`, `rabbitmq`, `mailpit`). The historical 2026-12-31 and 2027-01-01 drill timings below are isolated observations tied to their recorded candidate snapshots; they are not a fresh V31 recovery acceptance run and do not establish formal RTO/RPO objectives. A read-only pre-commerce-E2E aggregate baseline recorded 262 users, 90 orders, 90 payments, 8 collections and 275 collection memberships; this is a data-mutation comparison point, not recovery evidence.

Docker daemon access was recovered through the developer identity. Verification is restricted to the dedicated `cloudresilience-release-20261230` stack and disposable data. The earlier drill observations in this document used schema V24 and 300 fictional catalog products; they are historical and do not describe the current V31 candidate. Existing customer containers and volumes were untouched. Measurements below are local drill observations, not production service-level guarantees; no formal RPO target was established.

## Fresh isolated verification — 2026-12-31

All operations below targeted only Compose project `cloudresilience-release-20261230` and disposable database `cloudresilience_release_20261230`. No other container, network or volume was stopped or altered.

### PostgreSQL backup and restore

`pg_dump -Fc` created `docs/release/evidence/postgres-release-20261231.dump` (258,452 bytes). It was restored to a new database `cloudresilience_restore_20261231`. Source and restore both reported 300 products, 40 customer orders and Flyway version 24. The command sequence completed in 18.7 seconds. This is one local restore duration, not a production RTO guarantee; no formal RPO target was established.

### RabbitMQ outage and outbox recovery

Only the isolated RabbitMQ service was stopped. `E2E_GUEST_CHECKOUT=1` enabled the synthetic live guest checkout; Chromium desktop passed 1/1 while the broker was unavailable. API logs recorded `BROKER_UNAVAILABLE` attempts 1–3 for the new `OrderPlaced` event. RabbitMQ restarted and became healthy; the event later reached `PUBLISHED`. The database had 40 orders before the drill and 41 after, so one order was created. This runtime interruption does not by itself prove duplicate-redelivery behavior; backend integration tests cover consumer idempotency separately.

### Redis

The isolated authenticated-session drill recorded `/auth/me` and cart as HTTP 200 before the interruption, HTTP 503 while Redis was unavailable, and HTTP 200 after Redis recovered. Redis became healthy 11.305 seconds after the start command. A cart with one item and quantity one remained consistent after recovery. The exact synthetic session behavior during the outage was fail-closed (503); authenticated access resumed after service recovery. This is an observed local recovery interval, not a formal RTO. No formal RPO target was established. Evidence: `docs/release/evidence/redis-outage-check-final.log` and the reproducible isolated drill script `docs/release/evidence/redis-outage-check.mjs`.

Raw database and RabbitMQ test artifacts are retained in `docs/release/evidence/`. The isolated stack was confirmed healthy afterward.

## Fresh candidate drills — 2027-01-01

These measurements supersede the corresponding 2026-12-31 local observations for the isolated candidate. The drills used only the `cloudresilience-release-20261230` project and synthetic account/order data. They are observed local results, not production SLOs.

### PostgreSQL backup and isolated restore

The current isolated PostgreSQL image produced a fresh custom-format backup (348,931 bytes; SHA-256 `210ff7ade8ee7621675983e483250b60d287502a7363335200660819e0e6f20d`). It restored into disposable isolated storage in **3.551 seconds**. Source and restored data matched for 300 products, 230 synthetic users, 85 orders and 85 outbox rows; the newest order timestamp also matched. The representative order and notification were present. The restore container used no network and temporary restore storage was removed. The evidence records an observed snapshot boundary only; no formal RPO guarantee was established.

Evidence: `docs/release/evidence/postgres-recovery-2027-01-01.json`.

### Redis interruption and recovery

The authenticated synthetic session and one-item cart returned HTTP 200 before interruption; both protected requests failed closed with HTTP 503 while the isolated Redis service was unavailable. After service recovery, both returned HTTP 200 and the same cart item ID, SKU and quantity were present. Redis health recovered in **10.902 seconds**; the first successful authenticated/cart operation completed in **10.967 seconds**. No acknowledged cart state was lost in this drill. This is one local observation, not a formal RTO or RPO commitment.

Evidence and repeatable drill: `docs/release/evidence/redis-recovery-2027-01-01.json`, `docs/release/evidence/redis-outage-check.mjs`.

### RabbitMQ interruption and outbox drain

One isolated synthetic checkout completed while the exact project RabbitMQ container was stopped. Its order and outbox record committed durably; the outbox row was `PENDING` before broker recovery. After RabbitMQ became healthy, the row reached `PUBLISHED` and both expected consumer records reached `PROCESSED`. The order count advanced from 85 to 86, exactly one business order. Time from the controlled interruption start through outbox drain was **15.597 seconds**. No duplicate business effect was observed. This single drill does not establish a general RPO guarantee.

Evidence and repeatable drill: `docs/release/evidence/rabbitmq-recovery-2027-01-01.json`, `docs/release/evidence/rabbitmq-outage-check.mjs`.

No owner volumes were deleted or reset. The PostgreSQL, Redis and RabbitMQ observations are separate controlled exercises; they must not be summed or presented as a production recovery objective.

### Runtime-helper scope

`Invoke-IsolatedRuntimeVerification.ps1` is a candidate identity and availability preflight, not a recovery drill. It verifies all six Compose services, including Mailpit, are healthy and have the expected project/service labels, confirms PostgreSQL uses the project-scoped volume and `cloudresilience_release_20261230`, checks the API datasource points to that database, and checks the public API proxy and hidden Actuator route. `-BuildAndStart` rebuilds/recreates only the `api` and `web` services before those checks; it preserves attached stateful volumes. `-RunFocusedWebKit` can exercise one synthetic checkout through the isolated API.

The helper cannot prove PostgreSQL backup/restore integrity, Redis persistence/session recovery, RabbitMQ/outbox drain, duplicate consumer effects, RTO/RPO, or the prior data-loss boundary. Those require the separate isolated procedures and candidate-specific evidence above. A healthy service response alone is not recovery acceptance.

## Current V31 isolated recovery observations — 2027-01-01 UTC

These three exercises used the current project-scoped PostgreSQL, Redis and RabbitMQ services and synthetic data. Each record contains measured, local behavior. The disaster-recovery architecture proposes DR-001 objectives of a four-hour RTO and 15-minute RPO, with stakeholder approval still pending. The observed single local drill intervals below those proposed limits do not establish formal acceptance or production guarantees; the approval and documented-condition gates remain open.

### PostgreSQL backup and restore

The current source snapshot restored into the new isolated database `recovery_e2e_20270102_01`. The serialized source and restored snapshots matched across 22 recorded totals and integrity checks: V31 schema history, 300 products/inventory rows, 273 users, 95 orders/payments/order items, 95 outbox records, 190 consumer records, zero unsettled or unprocessed events, and zero payment/order, subtotal, inventory-ledger, inventory-range or orphan-event mismatches. The temporary restored API passed readiness and catalog smoke. Measured restore RTO was **66 seconds** from immediately before `pg_dump` through API/catalog validation. Recovery-point age was **62 seconds as a validation-interval upper bound**; exact RPO/data loss is not asserted (`actualRpo: null`). The custom backup was 394,419 bytes with SHA-256 `7cbade368df42da538bf150616031918a017b44828bbb34f5af2afb93614d3fc`.

Sanitized evidence: `docs/release/evidence/postgres-recovery-20270101T195625Z.json`. The backup archive itself remains outside the repository and is not part of the release package.

### Redis interruption

An isolated synthetic authenticated session and one-item cart failed closed while Redis was unavailable. After restart, authenticated access and cart returned successfully with the same item and quantity. Measured health recovery was **10,894 ms** and first business recovery was **10,963 ms**. No acknowledged cart state loss was observed in this single drill. Evidence: `docs/release/evidence/redis-recovery-20270101T193925Z.json`.

### RabbitMQ interruption

One new synthetic checkout committed while RabbitMQ was stopped. The order and one durable outbox row persisted. After restart, RabbitMQ became healthy, the event reached `PUBLISHED`, and two consumers processed it. The customer order count changed from zero to one, with no duplicate business order. Measured time from restart request through outbox drain was **15,624 ms**. This is one observed local recovery, not an RPO guarantee. Evidence: `docs/release/evidence/rabbitmq-recovery-20270101T194519Z.json`.
