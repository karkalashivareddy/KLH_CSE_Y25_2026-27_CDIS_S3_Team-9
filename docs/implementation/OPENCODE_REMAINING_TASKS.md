# OpenCode Remaining Tasks — Checklist for Codex Completion Pass

Branch: `feat/mongodb-premium-redesign` | HEAD: `b932a94` | Nothing pushed.

## Ground rules (do not violate)
- Do NOT push, merge, PR, or deploy.
- Do NOT touch or commit `docs/09-testing/FINAL_VALIDATION_MATRIX.md`.
- Do NOT run `terraform apply`/`destroy`, `docker compose down -v`, `docker volume prune`, `docker system prune`.
- Do NOT add secrets to repo/logs/evidence. Do NOT add app-level rate limiting.
- Do NOT add dependencies beyond approved M2 set: `spring-boot-starter-data-mongodb` + Testcontainers MongoDB module (versions from `docs/migration/04-m2-prerequisites.md`).
- Keep PostgreSQL authoritative; `app.mongodb.enabled` default OFF; no MongoDB in actuator readiness; no cross-store atomicity claims; no GATE-2/M6/M4/cutover/PG removal.
- CSP must remain exactly `img-src 'self' https: data:`.
- Do NOT claim Lighthouse PASS without executed command evidence. All 3 Lighthouse attempts used; targets NOT met on `/` and `/platform`.

---

## P0 — Lighthouse performance gate (blocked, max attempts used)

Status: NOT PASSED. Attempt 3 medians in `docs/qa/evidence/gate1/lighthouse-median/median-summary.md`:
- `/`: perf 86 (need ≥90), LCP 3095.726ms (need ≤2500ms), TBT 356ms (need ≤200ms), CLS 0 PASS
- `/platform`: perf 94 PASS, LCP 3023.390ms FAIL, TBT 66ms PASS, CLS 0 PASS
- `/catalog`: perf 95 PASS, LCP 960.730ms PASS, TBT 31ms PASS, CLS 0 PASS

Tasks:
- [ ] Decide with user whether to commit the B refactor despite Lighthouse FAIL (code is correct; gate is unmet).
- [ ] If user approves a further structural change, implement it (e.g., static/server-rendered hero, smaller initial JS) — but only within approved scope and without banned experiments (no `requestIdleCallback` deferral, no `font-display: optional` + no preload + coarse-pointer Lenis skip).
- [ ] Re-run up to 3 more measured attempts ONLY if user explicitly approves (current allowance was 3 total; already used).
- [ ] Record honest result; do not claim PASS.

Files: `apps/web/src/*`, `docs/qa/evidence/gate1/lighthouse-median/median-summary.md`

---

## P1 — M2: MongoDB behind `app.mongodb.enabled` (default OFF)

Tasks:
- [ ] Add ONLY `spring-boot-starter-data-mongodb` and Testcontainers MongoDB test module to `apps/api/pom.xml` (versions from `docs/migration/04-m2-prerequisites.md`). Ask before adding anything else.
- [ ] Create MongoDB config, document models, repositories, compound/unique indexes, validation.
- [ ] Ensure MongoDB failures never fail/rollback PostgreSQL; no cross-store atomicity; drift by reconciliation.
- [ ] Keep PostgreSQL authoritative; live request path unchanged when flag OFF.
- [ ] Do NOT add MongoDB to actuator readiness.
- [ ] Write backend unit + integration tests using Testcontainers MongoDB; run `./mvnw verify` in `apps/api`.
- [ ] Commit M2 separately with evidence.

Files: `apps/api/pom.xml`, `apps/api/src/main/java/com/cloudresilience/modules/mongo/`, `apps/api/src/main/resources/application.yml`

---

## P1 — M3: Reconciliation + outbox (at-least-once, idempotent consumers)

Tasks:
- [ ] Implement reconciliation drift detection (PG vs Mongo).
- [ ] Implement outbox with stable event IDs; at-least-once delivery.
- [ ] Idempotent consumers with `processed_events(event_id, consumer_name)` semantics.
- [ ] No API/auth/route/UI contract changes; no M4 shadow reads/cutover.
- [ ] Commit M3 separately with evidence.

Files: `apps/api/src/main/java/com/cloudresilience/modules/mongo/`

---

## P1 — D: Whole local verification

Tasks:
- [ ] Rerun frontend checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:csp`, `npm run check:bundle`, `npm run build`.
- [ ] Backend verify + integration: `cd apps/api && ./mvnw verify` (PostgreSQL/RabbitMQ/Redis running).
- [ ] Playwright E2E on 3 browsers: `cd apps/web && npm run test:e2e` (and guards/sweeps).
- [ ] Scanners: Trivy/Gitleaks/OSV; note A3 `pom.xml` online scan is NOT VERIFIED locally (Maven Central 429) — hosted CI must cover it.
- [ ] Terraform fmt/validate in container: `terraform fmt -check` + `terraform validate` (no apply).
- [ ] Update final status table and evidence index.
- [ ] Stop; report exact user-side push/CI instructions.

Files: `apps/web/*`, `apps/api/*`, `docs/qa/evidence/`, `*.tf`

---

## P2 — Commit discipline

- [ ] Commit A evidence already committed (`bd3ab00`, `19f62bb`, `b932a94`).
- [ ] Commit B refactor ONLY if user decides to proceed despite Lighthouse FAIL — as a logical step, honestly labeled.
- [ ] Commit M2 and M3 separately with evidence after tests pass.
- [ ] Do NOT commit `docs/09-testing/FINAL_VALIDATION_MATRIX.md` (user-owned).

---

## P3 — Final handoff items

- [ ] Final branch name and commit SHA after all commits.
- [ ] Exact user-side push/CI commands.
- [ ] List of remaining unapproved items (GATE-2, M6) clearly marked NOT APPROVED.
- [ ] Evidence file index.

---

## Done in this session (reference only, not to be repeated)

- B frontend refactor applied (lint/typecheck/tests/CSP/bundle/build all PASS).
- B Lighthouse: 3 attempts × 5 runs × 3 routes on production Nginx (`cloudresilience-web:flowshots` on port 5174). Targets NOT met on `/` and `/platform`. Evidence in `docs/qa/evidence/gate1/lighthouse-median/`.
- B fixes: `useDeferredGate` returns tuple (no render-time ref access); `cart-context.tsx` extracted; `cart.tsx` slimmed; auth-flow test awaits queries; `.cr-visual-sentinel` CSS; `Diagrams.tsx` eslint disable; `b-attempt-1/` evidence copy.
- Reports written: `docs/implementation/OPENCODE_IMPLEMENTATION_REPORT.md`, `docs/implementation/OPENCODE_REMAINING_TASKS.md` (this file).
