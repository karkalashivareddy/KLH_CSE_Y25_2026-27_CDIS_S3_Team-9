# M1 — MongoDB invariant contract and mapping (DESIGN ONLY)

**Document status:** design document. Created 2026-11-30 on `feat/mongodb-premium-redesign` @ `b402b5f`.
**Authorization:** `GATE-1 APPROVED` applies to **M1 design documents only**. It does **not** authorize M2–M6 implementation, dependency/config changes, Compose/Terraform changes, data migration, cutover or deployment.
**Scope of this file:** satisfies M1 deliverable #1 in `01-mongodb-migration-plan.md:51-59` (named there as `02-invariants-and-mapping.md`; this file is the actual deliverable). No runtime behavior is changed by this document.
**Sources:** `00-baseline-audit.md`, `01-mongodb-migration-plan.md`, and the five Flyway files under `apps/api/src/main/resources/db/migration/`.

---

## 1. Non-negotiable invariants (read before any later phase)

These are contract statements, not aspirations. Any future M2–M4 implementation that contradicts one of them is out of compliance.

1. **PostgreSQL is the source of truth until GATE-2.** Every authoritative read, write, authorization decision and business response comes from PostgreSQL. MongoDB is additive, shadowed and feature-flagged until an explicit GATE-2 decision names it authoritative.
2. **MongoDB writes during dual-write must never fail or roll back PostgreSQL.** The PostgreSQL transaction commits first and independently. A MongoDB write failure is captured as shadow drift, never propagated as a business failure and never used to undo an authoritative commit. No endpoint may return success on the strength of a MongoDB write alone.
3. **No cross-store atomicity is claimed.** PostgreSQL commit and MongoDB shadow write are separate operations. There is no distributed transaction, no two-phase commit and no guarantee that both stores reflect the same instant. Any design document or code comment implying cross-store atomicity is incorrect.
4. **Drift is detected by reconciliation**, not assumed absent. Per-aggregate reconciliation jobs compare counts, checksums and invariant assertions and classify every mismatch. A clean reconciliation report is evidence for a decision, not a proof of atomicity.
5. **The outbox is at-least-once with idempotent consumers.** A message may be published more than once; `processed_events` (event_id, consumer_name) deduplication makes the durable effect occur once. MongoDB must preserve this contract, not replace it with "exactly-once" claims.
6. **A MongoDB replica set is required for MongoDB atomicity.** Single-document atomicity is always available; multi-document transactions require a replica set (or sharded cluster) with majority write concern. M2+ configuration must document and verify this before any transactional design is exercised. Without a replica set, order+outbox and cart+reservation grouping must use a documented saga with equivalent reconciliation evidence — never silent best-effort writes.

Additional standing constraints: routes, auth guards, API contracts and E2E hooks stay unchanged; Redis sessions and CSRF are untouched; no bearer tokens in MongoDB; PostgreSQL objects, named volumes, migrations and Terraform resources are retained through GATE-2; public status copy keeps saying no cloud resources deployed, payments simulated and RTO/RPO not measured.

---

## 2. Frozen API surface (no endpoint added by this contract)

The controller-verified route list in `00-baseline-audit.md:2` is frozen for M1. M1 does not create, rename or remove a route. Every route below continues to be served by the existing Spring controllers and PostgreSQL-backed services.

| Group | Routes (unchanged) | Access |
| --- | --- | --- |
| Health/info | `GET /api/v1/health`, `GET /api/v1/info` | permitAll |
| Auth | `GET /api/v1/auth/csrf`, `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `POST /api/v1/auth/logout` (filter route) | mixed |
| Catalog | `GET /api/v1/categories`, `GET /api/v1/categories/{id}`, `GET /api/v1/products`, `GET /api/v1/products/{id}`, `GET /api/v1/products/{id}/availability` | permitAll |
| Admin | category/product CRUD + status, inventory, admin orders, outbox/dead-letter/order-activity | ADMIN |
| Customer | cart, checkout, orders, order payment/cancel, notifications | CUSTOMER |

Authorization stays in `SecurityConfiguration`; no method-level annotations are introduced by M1, and the absence of CORS/rate-limit configuration reported in Step 3 remains a finding, not something this contract silently fixes.

---

## 3. Invariant-by-invariant mapping

Each row names the PostgreSQL mechanism that exists today, the invariant it protects, the proposed MongoDB mechanism, the owning component and the test that must exist before parity can be claimed. **Owners and tests are design assignments; no code exists yet.**

Legend for decision column: `V` = MongoDB JSON Schema validator; `U` = unique/partial index; `A` = atomic single-document update; `S` = application service check; `T` = MongoDB replica-set transaction; `R` = reconciliation job.

### 3.1 Identity — `V1__create_identity_schema.sql`

| # | PostgreSQL mechanism | Invariant | MongoDB decision | Owner | Required test |
| --- | --- | --- | --- | --- | --- |
| I1 | UUID PK on `roles`, `users` (`:1-2,8-9`) | Stable identity | `S` string UUID `_id`, immutable after insert | Identity service | Registration unit test asserts UUID `_id` equals PostgreSQL id after shadow write. |
| I2 | `ck_roles_name` (`:5`) | Role domain is only CUSTOMER/ADMIN | `V` enum validator + `S` | Registration service | Validator rejects unknown role; parity test compares role set. |
| I3 | `ck_users_email_normalized` + `ux_users_email_normalized` (`:18,21`) | Email stored lower-trimmed and unique | `S` deterministic normalization before write + `U` unique index on `emailNormalized` | Registration service | Duplicate-email registration conflict; case/whitespace variants collapse to one key. |
| I4 | `user_roles` composite PK + FKs (`:23-29`) | No duplicate grant; no orphan grant | `A` `$addToSet` on embedded role ids + `S` reference check + `R` | Identity service | Orphan-role reconciliation report is empty; duplicate grant is a no-op. |
| I5 | `ix_user_roles_role_id` (`:31`) | Role lookup performance | Index on `roleIds` multikey field | Identity repository | Query-plan/parity assertion for role lookup. |

### 3.2 Catalog and inventory — `V2__create_catalog_inventory_schema.sql`

| # | PostgreSQL mechanism | Invariant | MongoDB decision | Owner | Required test |
| --- | --- | --- | --- | --- | --- |
| C1 | `categories.slug` UNIQUE + `ck_categories_slug` (`:4,9`) | Lowercase hyphenated unique slug | `V` regex validator + `U` unique index | Catalog admin service | Invalid slug rejected; duplicate slug conflicts. |
| C2 | `products.sku`, `slug` UNIQUE + checks (`:14,16,26-30`) | Uppercase SKU, lowercase slug, USD, positive price, valid status | `V` validators + `U` indexes | Catalog admin service | Each CHECK has a negative unit test mirroring the SQL constraint. |
| C3 | `products.category_id` FK ON DELETE RESTRICT (`:21`) | No orphan product; category not deletable while referenced | `S` reference check + `R` orphan scan | Catalog service / reconciliation | Orphan scan reports zero; delete-restricted category still 409 in API. |
| C4 | `ix_products_public_*` (`:32-34`) | Public catalog ordering/filtering | Compound indexes on `(categoryId,status,name)` and `(status,createdAt)` | Catalog repository | Parity of public list ordering between stores. |
| C5 | `inventory.product_id` UNIQUE FK + quantity checks (`:38-46`) | One inventory row per product; on-hand/reserved non-negative; reserved ≤ on-hand | `U` unique index on `productId` + `V` validators + `A` guarded update | Inventory service | Negative quantity and reserved > on-hand rejected; one document per product. |
| C6 | Reservation status/lifecycle checks (`:57-59`) plus V4 extension (`:123-137`) | RESERVED/RELEASED/COMMITTED timing truth and one reservation per order+product | `V` validator + `U` partial index on `(orderId,productId)` where orderId present + `A` guarded transition | Inventory service | Each illegal state/timestamp pair rejected; duplicate order reservation conflicts. |
| C7 | Movement type/snapshot/delta checks (`:77-79`) | Movement deltas exactly equal before/after snapshots | `V` validators + `S` recomputation on append | Inventory service | Forged delta rejected; snapshot arithmetic asserted. |
| C8 | `trg_inventory_movements_immutable` (`:83-90`) | Movement journal append-only | `S` append-only repository with no update/delete path + `R` checksum | Inventory service | Update/delete attempt fails; reconciliation detects tampering. |
| C9 | Movement/reservation indexes (`:61,81`) | Time-ordered history reads | Indexes on `(productId,createdAt)` | Inventory repository | Parity of history ordering. |

### 3.3 Cart — `V3__create_customer_cart_schema.sql`

| # | PostgreSQL mechanism | Invariant | MongoDB decision | Owner | Required test |
| --- | --- | --- | --- | --- | --- |
| K1 | `uq_carts_one_active_per_user` partial index (`:9`) | At most one ACTIVE cart per user | `U` partial unique index on `userId` where `status='ACTIVE'`, or `A` guarded `findOneAndUpdate` | Cart service | Concurrent add-to-cart from two sessions yields one active cart; conflict is deterministic. |
| K2 | `ck_carts_status` (`:7`) | Cart status only ACTIVE/CLOSED | `V` enum validator | Cart service | Invalid status rejected. |
| K3 | `cart_items.uq_cart_item_product` (`:20`) + `ck_cart_item_quantity` (`:19`) | One line per product; quantity 1–9999 | `U` compound unique index `(cartId,productId)` + `V` validator | Cart service | Duplicate line upserts; out-of-range quantity rejected. |
| K4 | FKs with CASCADE/RESTRICT (`:3,14-15`) | Cart belongs to real user; lines belong to real cart/product | `S` reference validation + `R` orphan scan | Cart service / reconciliation | Orphan scan empty; deleting referenced product stays restricted. |
| K5 | `FOR SHARE` / `FOR UPDATE` in `CartService.java:38-44,89` | Serialized cart mutation and availability re-check | `A` optimistic `version` with `findOneAndUpdate` retry on conflict | Cart service | 20-way concurrent mutation ends with consistent totals and one version winner. |

### 3.4 Orders, payments, idempotency — `V4__create_order_checkout_payment_schema.sql`

| # | PostgreSQL mechanism | Invariant | MongoDB decision | Owner | Required test |
| --- | --- | --- | --- | --- | --- |
| O1 | `uq_customer_orders_customer_idempotency` (`:20`) + `uq_checkout_idempotency_customer_key` (`:93`) | One order per (customer, key); same key/different payload is a conflict, not a new intent | `U` compound unique index + `S` request-hash comparison | Checkout service | Replay with same hash returns original order; different hash returns 409. |
| O2 | Order status/payment lifecycle checks (`:21-22,32-37`) | Only legal status↔payment combinations | `V` validator + `S` state-machine guard | Order workflow service | Every illegal transition rejected in unit table test. |
| O3 | Amount arithmetic check (`:23-27`) | `total = subtotal - discount + tax + shipping`, all non-negative | `V` validator + `S` recomputation | Checkout service | Tampered total rejected; decimal/scale parity with NUMERIC(14,2). |
| O4 | `ck_customer_orders_currency`, `ck_products_currency`, `ck_payments_currency` | USD only | `V` validator | Checkout/catalog services | Non-USD rejected. |
| O5 | Idempotency key/hash regex (`:29-30,94-95`) | Bounded, safe key and lowercase 64-hex hash | `V` regex validator | Checkout service | Invalid key/hash rejected. |
| O6 | Cancel reason check (`:31`) | Cancelled order always has a reason | `V` conditional validator | Order workflow service | Cancellation without reason rejected. |
| O7 | `uq_customer_orders_pending_cart` (`:42-43`) | One pending order per cart | `U` partial unique index on `cartId` where `status='PENDING_PAYMENT'` | Checkout service | Double-submit yields one pending order. |
| O8 | `ck_order_items_*` + immutable triggers (`:55-58,111-121`) | Line total = unit price × qty; order snapshots and history append-only | `V` validator + `S` append-only repository + `R` checksum | Order service / reconciliation | Tampered line/history detected; update/delete path absent. |
| O9 | Payment unique order/request/provider refs + checks (`:64-82`) | One payment per order and request; failure category only on failed states | `U` indexes + `V` validator | Payment service | Duplicate request rejected; failure category mismatch rejected. |
| O10 | `version` + `FOR UPDATE` in `CheckoutTransactionService.java` | Serialized workflow state changes | `A` optimistic version check in `findOneAndUpdate` | Order workflow service | Concurrent status changes produce one winner and a clean history. |
| O11 | Order+outbox, cart+reservation, inbox+effect `@Transactional` boundaries (`00-baseline-audit.md:76-79`) | Business change and its durable events/effects commit together **within one store** | `T` MongoDB replica-set transaction with majority write concern, or documented saga with `R` | Transaction-owning services | Replica-set requirement asserted; crash injection leaves no half-effect in MongoDB; PostgreSQL remains authoritative throughout. |
| O12 | Reservation lifecycle V4 (`:126-137`) | Reserved/released/committed timing and uniqueness | Same as C6, owned jointly | Inventory service | See C6 tests. |

### 3.5 Outbox, inbox, notifications, projections — `V5__create_event_driven_processing_schema.sql`

| # | PostgreSQL mechanism | Invariant | MongoDB decision | Owner | Required test |
| --- | --- | --- | --- | --- | --- |
| E1 | Outbox written in business transaction (`:1-3`) | Event durable with its cause, **within PostgreSQL** | Shadow event document written after PostgreSQL commit; correlation id links both | Outbox writer | PostgreSQL rollback leaves no event; shadow failure leaves PostgreSQL intact (invariant 2). |
| E2 | `ck_outbox_status/event_type/version/aggregate/error` (`:23-36`) | Controlled event vocabulary and versioning | `V` enum/regex validators, preserve `schemaVersion` in BSON envelope | Outbox writer | Unknown event type/version rejected. |
| E3 | `ck_outbox_lease`, `ck_outbox_published` (`:29-34`) | Lease fields only in PROCESSING; published_at only when PUBLISHED | `V` validator + `A` lease claim with owner/expiry | Outbox repository | Expired lease reclaimable; double claim impossible. |
| E4 | `FOR UPDATE SKIP LOCKED` leasing (`OutboxRepository.java:17-41`) | Multiple publishers never claim the same due row | `A` `findOneAndUpdate` claim with `leaseOwner`/`leaseExpiresAt` and bounded redelivery | Outbox repository | Two publishers claim distinct documents; crash releases lease after expiry. |
| E5 | `ix_outbox_due` partial index (`:38-39`) | Due-event ordering | Partial index; tombstone/publish state retained | Outbox repository | Due queue parity of event ids. |
| E6 | `processed_events` composite PK + `ON CONFLICT DO NOTHING` (`:46-54`, `EventConsumptionService.java:29-32`) | **At-least-once delivery, exactly-once durable effect** | `U` compound `_id`/key `(eventId, consumerName)` + insert-or-ignore; duplicate is a recorded SKIPPED outcome | Consumer services | Duplicate delivery produces one effect and a SKIPPED row; no "exactly-once" claim. |
| E7 | `uq_notification_event_customer` + unread index (`:66,71`) | One notification per event/customer; unread query | `U` compound index + partial index on `readAt` null | Notification consumer | Duplicate event yields one notification; unread parity. |
| E8 | `order_activity.event_id UNIQUE` + immutable projection (`:75-88`) | One projection row per event; derived from authoritative order state | `U` unique index on `eventId` + `S` projection writer + `R` | Activity consumer / reconciliation | Reprocessing event is a no-op; projection checksum matches source. |
| E9 | `uq_dead_letter_event_consumer` + replay checks (`:93-118`) | Quarantine once per event/consumer; replay outcome recorded | `U` compound index + `S` replay service | Dead-letter service | Duplicate quarantine is a no-op; replay outcome assertable. |
| E10 | `JSONB` payload/details (`:11,83,99`) | Versioned event envelope | BSON documents with indexed envelope fields and explicit `schemaVersion` | Outbox writer / consumers | Old-version payload still parsed; unknown version quarantined. |

---

## 4. Dual-write and drift contract

### 4.1 Write order (mandatory)

1. Validate and commit the business change in PostgreSQL inside the existing transaction.
2. Return the authoritative result from PostgreSQL-backed services.
3. **After** the PostgreSQL commit, enqueue an idempotent shadow write to MongoDB with the aggregate id, correlation id and schema version.
4. Record MongoDB write outcome (success/failure/retry) as shadow telemetry. A failure never changes step 2's response and never triggers a PostgreSQL rollback.

### 4.2 What is and is not guaranteed

| Question | Answer |
| --- | --- |
| Is PostgreSQL authoritative? | Yes, until GATE-2. |
| Is MongoDB write part of the same transaction? | No. No cross-store atomicity claim. |
| Can MongoDB lag or miss a write? | Yes; that is shadow drift, detected by reconciliation. |
| Can a MongoDB failure fail a user request? | No. It must not fail or roll back PostgreSQL. |
| Can a user read from MongoDB before GATE-2? | No. All reads are PostgreSQL-backed. |
| Is the outbox at-least-once? | Yes. Consumers dedupe by `(eventId, consumerName)`. |
| Is a replica set needed? | Yes, for multi-document MongoDB transactions; document and verify before relying on `T` decisions above. |

### 4.3 Reconciliation jobs (design assignments)

| Job | Compares | Mismatch classification |
| --- | --- | --- |
| `reconcile-identity` | user count, normalized-email set, role grants | Missing shadow / extra shadow / value drift |
| `reconcile-catalog-inventory` | categories, products, inventory totals, reservation states | Missing / stale / illegal-state |
| `reconcile-carts` | active-cart uniqueness, line quantities | Duplicate active / line drift |
| `reconcile-orders` | order/payment snapshots, status history, idempotency keys | Missing order / state drift / hash conflict |
| `reconcile-events` | outbox status counts, inbox dedupe, dead letters, activity projection | Undelivered / duplicate effect / projection drift |

Every report records counts, checksums, window boundaries and mismatch rows with redacted fields. `NOT VERIFIED` is the starting state for every job; no job becomes PASS until it has been run against real seeded data.

---

## 5. Feature flags and rollback (names reserved, not implemented)

| Flag | Default | Effect when enabled | Rollback |
| --- | --- | --- | --- |
| `mongo.shadow.enabled` | `false` | Allows shadow writes after PostgreSQL commit | Set false; PostgreSQL continues unchanged |
| `mongo.reads.enabled` | `false` | M4 only: compare reads without changing responses | Set false; no response change |
| `mongo.authoritative.enabled` | `false` | GATE-2 only, explicit decision | Set false; PostgreSQL resumes authority |

Rollback never deletes a volume, drops a table, removes a Flyway migration, changes a route or alters auth behavior. MongoDB shadow data may be retained for diagnosis but is not trusted after rollback.

---

## 6. Test matrix (E2E hooks and unit/integration tests stay intact)

No existing E2E hook is renamed or removed by M1. Every existing journey keeps its current route and selector contract; new parity tests are additive and run only when a flag is on.

| Existing coverage | Invariant(s) protected | New parity test required before M4 |
| --- | --- | --- |
| Auth register/login/session E2E | I1–I5 | Shadow identity reconciliation empty |
| Catalog browse/availability E2E | C1–C5 | Public catalog list parity |
| Cart add/update/clear E2E | K1–K5 | Active-cart uniqueness and line parity |
| Checkout + simulated payment E2E | O1–O10 | Order/payment snapshot and idempotency parity |
| Insufficient-stock E2E | C5, C6, O12 | Reservation state parity |
| Admin order/status E2E | O2, O8, O10 | Status-history parity |
| Outbox/dead-letter/order-activity admin E2E | E1–E10 | Event/effect reconciliation parity |
| Notification list/read E2E | E7 | Notification dedupe parity |
| PostgreSQL isolated restore drill | O11, E1–E10 | MongoDB backup/restore drill with checksum and invariant assertions |
| Motion ticker unit tests + keyboard/motion E2E | None (frontend) | No MongoDB-related frontend change is in scope |

Backend build/tests remain **BLOCKED** locally (no Maven wrapper or system Maven found); Java 25 is present. Hosted CI, Docker-backed full-stack E2E, ZAP and scanner results are **NOT VERIFIED** locally. This matrix is a design assignment, not a claimed execution.

---

## 7. GATE-2 exit checklist (design only; not approval)

1. Clean hosted CI on chromium, firefox and webkit.
2. Clean full-stack E2E with real seeded data and MongoDB shadow parity evidence.
3. Clean MongoDB backup/isolated-restore drill with checksum and invariant assertions.
4. Clean outbox/inbox/dead-letter drill under the new store, with at-least-once delivery and dedupe proven.
5. Verified production Nginx CSP header parity and current ZAP/scanner results.
6. Explicit written decision naming MongoDB authoritative. PostgreSQL remains deployed and untouched as a frozen rollback source; no volume deletion.
7. Confirmed MongoDB replica set (or sharded cluster) with majority write concern before relying on transactional groupings in O11.

---

## 8. M1 completion statement

This document freezes the invariant map and test ownership for M1. **It changes no code, configuration, dependency, route, guard, contract, E2E hook or data.** No MongoDB implementation may start from this file alone: M2 requires its own explicit approval after M1 evidence is reviewed.
