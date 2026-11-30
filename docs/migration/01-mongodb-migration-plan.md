# MongoDB migration plan (M0) — GATED

**Document status:** plan only. Created 2026-11-30 on `feat/mongodb-premium-redesign` @ `2357e51`.  
**Current gate:** **GATE-1 NOT APPROVED.** This document is the stopping point.  
**Required approval phrase:** exact `GATE-1 APPROVED`.

Nothing in this plan has been implemented. As of this document:

- no MongoDB dependency, repository, collection, configuration, migration or client exists;
- no PostgreSQL object, migration, Compose service/volume, route, auth guard, API contract, E2E hook or history has been changed;
- no push, merge, PR, deploy, cloud provisioning, `terraform apply`, or volume deletion has occurred;
- `docs/09-testing/FINAL_VALIDATION_MATRIX.md` remains a pre-existing uncommitted user edit and is excluded.

Baseline evidence: `docs/migration/00-baseline-audit.md`. Frontend baseline: `docs/ui-redesign/PREMIUM_BASELINE.md`. Local gate evidence: `docs/qa/evidence/gate1/README.md`.

## 1. Non-negotiable constraints

1. **Before `GATE-1 APPROVED`:** no persistence, backend, database, data-migration, Compose volume, Terraform apply, cloud, push, merge or deploy change.
2. **Before GATE-2:** PostgreSQL remains authoritative. MongoDB work may be additive, shadowed and feature-flagged only after GATE-1; no read or write cutover without the GATE-2 decision.
3. **No PostgreSQL removal or volume deletion before GATE-2**, and GATE-2 itself does not authorize irreversible cleanup without a separate decommission approval.
4. Public/API contracts, routes, auth guards, E2E hooks and status copy stay intact. No fake API data, fake payments, fake cloud deployments or measured RTO/RPO claims.
5. CSP-safe frontend rules remain: same-origin assets, self-hosted fonts, no CDNs/inline scripts/`unsafe-inline`/`eval`, no `dangerouslySetInnerHTML` SVG.
6. Every check records exact command, exit code, output, status and locality (`Local`, `Hosted CI`, `BLOCKED`, `NOT VERIFIED`, `NOT RUN`, `NOT IMPLEMENTED`).
7. Historical documents remain snapshots; current facts are added in clearly labelled sections.

## 2. Target outcome

A staged, reversible migration in which:

- the existing controller-verified API surface is unchanged;
- domain invariants currently enforced by PostgreSQL CHECK constraints, FKs, partial unique indexes, row locks, triggers and transactions are preserved by equivalent MongoDB mechanisms;
- outbox/inbox, idempotency, dead letters and order-activity projections remain demonstrable;
- Redis sessions, CSRF and role guards remain unchanged;
- parity is proven with automated tests and reconciliation reports before any cutover;
- PostgreSQL is retained through GATE-2 as rollback/fallback evidence.

## 3. Phase map

| Phase | Name | Authorization | Outcome |
|---|---|---|---|
| M0 | Baseline + plan | Current phase — complete | This document; **stop at GATE-1** |
| M1 | Invariant contract and mapping | After `GATE-1 APPROVED` | Frozen invariant/index/transaction map; no runtime behavior change |
| M2 | Additive MongoDB capability | After M1 evidence | MongoDB dependency/config/repositories behind flags; PostgreSQL still authoritative |
| M3 | Dual-write, backfill, reconciliation | After M2 evidence | Shadow data populated; parity reports; no customer-visible read cutover |
| M4 | Shadow reads and parity gating | After M3 evidence | Reads compared; flags disabled unless parity is clean; still PostgreSQL-authoritative |
| M5 | GATE-2 cutover decision | Explicit GATE-2 approval | MongoDB authoritative; PostgreSQL retained/frozen for rollback; no volume deletion |
| M6 | Decommission (separate approval) | Separate explicit approval | Only then consider PostgreSQL removal; outside this task |

## 4. M1 — invariant contract and mapping (design only)

Deliverables:

1. `docs/migration/02-m1-invariant-contract.md` (planned name: `02-invariants-and-mapping.md`) with one row per table/constraint/index/lock/trigger.
2. Freeze of controller-verified endpoint list from `00-baseline-audit.md:2`; no new endpoint added.
3. Explicit decision record for each invariant: MongoDB validator, unique index, atomic update, application service check, transaction, or reconciliation job.
4. Test matrix mapping every existing E2E hook and unit/integration test to the invariant it protects.
5. Rollback criteria and feature-flag names.

M1 exits only when every PostgreSQL feature below has a named owner and test.

## 5. M2 — additive MongoDB capability

Allowed after GATE-1 and M1 evidence:

- add MongoDB driver/configuration and health contribution behind a disabled-by-default profile;
- add repository implementations/ports alongside existing PostgreSQL repositories, selected by a flag that remains off;
- add collection/index initialization scripts and validators in a versioned migration mechanism;
- add local Compose MongoDB service **without touching or deleting existing PostgreSQL/Redis/RabbitMQ services or volumes**;
- add unit/integration tests using isolated test databases; never point tests at a developer's real data.

Not allowed in M2:

- changing API responses, auth guards, routes or UI copy;
- making MongoDB a readiness requirement for existing deployments;
- removing Flyway/PostgreSQL code;
- enabling shadow writes for real traffic before M3 approval.

## 6. M3 — dual-write, backfill and reconciliation

Sequence:

1. Freeze a source snapshot with checksum and record source counts/migrations from `Get-Recovery-Status.ps1` equivalents.
2. Backfill from PostgreSQL to MongoDB in idempotent batches using stable IDs and the real API domain rules.
3. Enable dual-write behind a flag: the PostgreSQL transaction remains the authoritative commit; MongoDB write is a best-effort shadow recorded with correlation IDs and retry/reconciliation state.
4. Emit a reconciliation report per aggregate with counts, checksums and mismatch classifications.
5. Keep all failure behavior fail-closed for authoritative PostgreSQL paths; a MongoDB shadow failure must not corrupt PostgreSQL state or invent a success response.

Required parity checks:

- user identities/normalized email uniqueness;
- category/product lifecycle and availability derivation;
- cart ownership, active-cart uniqueness and line assertions;
- order/payment snapshots, status history and idempotency keys;
- inventory movements and reservation state;
- outbox status counts, dead letters, inbox dedupe and order activity.

## 7. M4 — shadow reads and parity gating

- Add a flag-controlled read path that executes MongoDB reads and compares them with PostgreSQL results without changing the response until parity is proven.
- Record mismatches with route, principal, aggregate ID, timestamp and safe redacted fields only.
- Gate promotion on zero unexplained mismatches across unit, integration, mocked E2E and hosted full-stack E2E.
- Preserve Redis session and CSRF behavior exactly; MongoDB must not introduce token storage.
- Frontend remains unchanged except for test hooks explicitly approved in M1.

## 8. GATE-2 — cutover decision (not approval here)

GATE-2 requires, at minimum:

1. clean hosted CI on all three Playwright browsers;
2. clean full-stack E2E with real PostgreSQL-backed seed data, then with MongoDB shadow parity evidence;
3. clean MongoDB backup/isolated-restore drill with checksum and invariant assertions;
4. clean recovery/outbox/inbox/dead-letter drill under the new store;
5. verified production Nginx CSP header parity, ZAP and image/IaC scan results;
6. explicit written decision naming MongoDB authoritative.

At GATE-2, PostgreSQL **remains deployed and untouched**. It becomes a frozen rollback source. No container, network, volume, table or database is deleted.

## 9. M6 — decommission (separate approval only)

M6 is out of scope for this task. It may begin only after a separate, explicit decommission approval that lists exact PostgreSQL objects, volumes, backups and retention obligations. Until then, keep PostgreSQL migrations, Compose services, named volumes, Terraform RDS resources and documentation intact.

## 10. Data-model design rules (to implement only after approval)

| Current PostgreSQL behavior | MongoDB design rule |
|---|---|
| UUID keys and `TIMESTAMPTZ` | Stable string UUID `_id`; UTC date fields; explicit schema version field |
| CHECK/regex constraints, normalized email | Service validation + MongoDB JSON Schema validators + deterministic normalization |
| Partial unique index (one active cart) | Filtered unique index on `(customerId)` where `status = 'ACTIVE'` or equivalent atomic guarded update |
| Idempotency `(customer, key)` uniqueness | Unique compound index; same-key/different-payload returns the recorded conflict, not a new intent |
| FKs | Application-level reference validation plus reconciliation jobs; no orphan writes |
| `FOR UPDATE` / `FOR SHARE` | Optimistic `version` with atomic `findOneAndUpdate`, or lease documents with expiry; document the chosen invariant |
| `FOR UPDATE SKIP LOCKED` outbox leasing | Atomic lease claim/`findOneAndModify` with owner/expiry and bounded redelivery |
| `ON CONFLICT DO NOTHING` inbox/dedupe | Unique `_id`/compound key; insert-or-ignore semantics and recorded duplicate outcomes |
| Multi-table transactions | MongoDB replica-set transaction for order+outbox, cart+reservation and inbox+effect, or a documented saga with equivalent invariants |
| PL/pgSQL immutable triggers | Application service writes plus event/change-stream projection; never client-trusted status |
| `JSONB` payloads | Versioned BSON documents with indexed envelope fields; preserve event schema version |
| Outbox/inbox/projections | Keep durable collections and explicit publisher/consumer status; at-least-once delivery with deduplication |
| Flyway validation | Versioned MongoDB migration tool/script with startup validation and drift alarms |
| pg_dump/checksum/isolated restore | `mongodump`-equivalent or managed snapshot with checksum, isolated target, and same invariant assertions |
| Redis sessions | Unchanged; no migration of session records to MongoDB |

## 11. Rollback

- M2–M4: disable feature flags; PostgreSQL remains authoritative; MongoDB shadow data may be retained for diagnosis but is not trusted.
- GATE-2: restore authority flag to PostgreSQL; keep MongoDB writes disabled; investigate from reconciliation evidence.
- No rollback step may delete a volume, drop a PostgreSQL table, remove a migration, change a route, or alter auth behavior.
- Every rollback rehearsal must be recorded with command, exit code, output and status.

## 12. Evidence and reporting rules

- Keep a migration evidence index under `docs/qa/evidence/migration/` with one log per command and a summary table using only PASS/FAIL/BLOCKED/NOT RUN/NOT IMPLEMENTED/NOT VERIFIED.
- Record `Local` vs `Hosted CI` for every result. Hosted CI is never inferred from local success.
- Preserve failed-run logs; a later PASS does not erase the earlier failure.
- Do not mark Docker daemon, ZAP, Nginx runtime header, scanners, hosted CI, Lighthouse LCP or INP as PASS without the actual run.
- Public status copy continues to say no cloud resources deployed, payments simulated, and RTO/RPO not measured.

## 13. GATE-1 stop statement

M0 is complete: baseline audit, premium frontend baseline, defect/current-verification updates and this plan exist with local evidence. **Execution stops here.**

No further phase starts until the user supplies the exact phrase:

> `GATE-1 APPROVED`

After that phrase, begin M1 only. Do not treat this document itself as approval.
