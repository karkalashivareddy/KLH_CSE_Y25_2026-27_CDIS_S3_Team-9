# CloudResilience — Master Remaining Tasks

**Branch:** `feat/mongodb-premium-redesign` | **HEAD:** `b932a94` | **Date:** 2026-12-02

## Ground rules (do not violate)

- Do NOT push, merge, PR, or deploy.
- Do NOT touch or commit `docs/09-testing/FINAL_VALIDATION_MATRIX.md`.
- Do NOT run `terraform apply`/`destroy`, `docker compose down -v`, `docker volume prune`, `docker system prune`.
- Do NOT add secrets to repo/logs/evidence. Do NOT add app-level rate limiting.
- Do NOT add dependencies beyond approved M2 set: `spring-boot-starter-data-mongodb` + Testcontainers MongoDB module.
- Keep PostgreSQL authoritative; `app.mongodb.enabled` default OFF; no MongoDB in actuator readiness; no cross-store atomicity claims; no GATE-2/M6/M4/cutover/PG removal.
- CSP must remain exactly `img-src 'self' https: data:`.
- Do NOT claim Lighthouse PASS without executed command evidence. All 3 Lighthouse attempts used; targets NOT met on `/` and `/platform`.
- Do NOT create Git commits.

---

## P0 — Docker unavailable (blocks runtime validation)

Docker API is unreachable (`//./pipe/dockerDesktopLinuxEngine` not found). This blocks:

- [ ] **Fix API HTTP 502** — Cannot start API server, reproduce 502, inspect backend logs, or repair runtime. Required: start Docker Desktop, reproduce the issue, inspect `apps/api` logs, fix configuration/startup defects, verify API health (`GET /api/v1/health`).
- [ ] **Playwright E2E on 3 browsers** — Cannot run `npm run test:e2e` without running stack. Required: start Docker, run `npm run test:e2e` (Chromium baseline, Firefox/WebKit if stable).
- [ ] **Docker Compose validation** — Cannot run `docker compose -f compose.yaml config --quiet`. Required: Docker available.
- [ ] **Full-stack integration** — Cannot verify registration/login/catalog/cart/checkout/orders end-to-end.

**Smallest required user action:** Start Docker Desktop. Then reproduce HTTP 502, inspect backend logs, and repair.

---

## P0 — Lighthouse performance gate (max attempts used)

All 3 measured attempts (5 runs × 3 routes) executed on production Nginx (`cloudresilience-web:flowshots` on port 5174):

| Route | Perf | LCP | TBT | CLS | Verdict |
|---|---|---|---|---|---|
| `/` | 86 | 3095ms | 356ms | 0.000 | FAIL |
| `/platform` | 94 | 3023ms | 66ms | 0.000 | FAIL (LCP) |
| `/catalog` | 95 | 960ms | 31ms | 0.000 | PASS |

- [ ] **User decision:** Whether to approve additional Lighthouse attempts beyond the 3 already used.
- [ ] **If approved:** Implement structural change (e.g., static/server-rendered hero, smaller initial JS) within approved scope. No banned experiments: no `requestIdleCallback` deferral, no `font-display: optional` + no preload + coarse-pointer Lenis skip.
- [ ] **Re-run:** `cd apps/web && node scripts/run-lighthouse-median.mjs http://127.0.0.1:5174 --routes=/,/platform,/catalog --runs=5`
- [ ] **Record:** Honest result; do not claim PASS without executed evidence.

---

## P1 — MongoDB server-side validators (M2 hardening)

Per M2 report: "full server-side validator/versioned-schema review remains a later M2 hardening item before any parity claim."

- [x] Implement MongoDB JSON Schema validators in `MongoCollectionInitializer` for: users, categories, products, inventory_balances, inventory_reservations, inventory_movements, customer_carts, customer_cart_lines, customer_orders, shadow_entities, mongo_processed_events
- [x] Validate: required fields, types, monetary bounds, quantity bounds, status enums, UUID/pattern identifiers, timestamps, document version; `ValidationAction.ERROR` for domain collections, `WARN` for shadow collections
- [ ] Add repository/Testcontainers tests for validator rejection of invalid documents — **BLOCKED**: Docker unavailable in this environment; cannot run Testcontainers
- [ ] Commit as M2 hardening step — **BLOCKED**: mongo module is untracked alongside other uncommitted M2/M3/B work; clean single-concern commit requires user decision on staging strategy

Evidence: `apps/api/src/main/java/com/cloudresilience/modules/mongo/MongoCollectionInitializer.java` updated; `./mvnw.cmd -o -B -DrunIntegrationTests=true verify` PASS (105 tests, 0 failures, 48 skipped). Not committed.

---

## P1 — Security scans

- [ ] **Trivy pom.xml online** — Maven Central 429 blocked (Retry-After 1800s). Recorded as NOT VERIFIED locally. Hosted CI coverage required.
- [ ] **Gitleaks** — 0 findings (commit `bd3ab00`). Re-run if dependencies change.
- [ ] **OSV** — Not re-run in this session.

---

## P1 — Infrastructure validation

- [ ] **Terraform fmt/validate** — Run `terraform fmt -check` and `terraform validate` in container (no apply).
- [ ] **Docker Compose** — Run `docker compose -f compose.yaml config --quiet` when Docker available.

---

## P2 — Documentation updates

- [ ] Update README.md to reflect current implementation status
- [ ] Update architecture documentation to distinguish PostgreSQL (authoritative) vs MongoDB (additive)
- [ ] Update security documentation with scan results
- [ ] Update local development instructions (Docker required for full stack)

---

## P2 — GATE-2 / M3 / M4 preparation (documentation only, no execution)

- [ ] Prepare MongoDB cutover readiness checklist (GATE-2)
- [ ] Document shadow-write reliability mechanism (outbox committed with PostgreSQL transaction)
- [ ] Document reconciliation utility design (counts, checksums, mismatch classification)
- [ ] Document rollback design (disable flags, PostgreSQL resumes authority)
- [ ] **Do NOT execute** any authority switch without explicit GATE-2 authorization.

---

## P3 — Polish (optional)

- [ ] Fine visual polish on homepage
- [ ] Motion refinement (respect `prefers-reduced-motion`, already implemented)
- [ ] Minor performance improvements (bundle already within budget)

---

## Already completed (reference)

| Task | Status | Evidence |
|---|---|---|
| Stage 0 audit | COMPLETE | `docs/implementation/MASTER_PROJECT_AUDIT.md` |
| Backend Maven verify | PASS | 105 tests, 0 failures, 0 errors, 48 skipped |
| Frontend lint | PASS | `npm run lint` clean |
| Frontend typecheck | PASS | `tsc -b` clean |
| Frontend unit tests | PASS | 102/102 |
| Frontend CSP check | PASS | CSP `img-src 'self' https: data:` preserved |
| Frontend bundle check | PASS | 97,669 ≤ 184,320 gzip |
| Frontend production build | PASS | Vite build success |
| Homepage improvements | COMPLETE | Removed excessive "Illustrative simulation" labels |
| Lighthouse attempt 3 | FAIL | Evidence in `docs/qa/evidence/gate1/lighthouse-median/` |
| M2 MongoDB additive | IMPLEMENTED | `docs/migration/05-m2-implementation-report.md` |
| MASTER completion report | COMPLETE | `docs/implementation/MASTER_PROJECT_COMPLETION_REPORT.md` |
| MASTER acceptance matrix | COMPLETE | `docs/implementation/MASTER_ACCEPTANCE_MATRIX.md` |
| MASTER remaining tasks | COMPLETE | This file |
