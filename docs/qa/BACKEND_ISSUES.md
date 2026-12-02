# Backend / API Issues Log

Scope: issues observed while auditing the frontend and its supporting documentation. **No backend code or API contract was changed.** Items marked “Documentation” are not runtime defects but must be handled carefully in UI copy.

| ID | Status | Area | Observation | Frontend handling | Owner decision needed |
|---|---|---|---|---|---|
| BQ-01 | Environment | Local runtime | The API is not reachable at `http://localhost:8080` because the Docker daemon is unavailable. Baseline Playwright run failed with `Request failed (502)` / `ECONNREFUSED`. | Show a plain-language API-down state with Retry; never present raw status strings as the only message. | Yes — run `docker compose up -d --build --wait --wait-timeout 180 api` and rerun E2E. |
| BQ-02 | Documentation | `docs/10-deployment/API_ENDPOINTS.md:3` | Text says “All browser POSTs require the CSRF header token”, while mutation tables also mark PATCH and DELETE routes as `+ CSRF`. | Treat POST, PUT, PATCH and DELETE as CSRF-protected; the existing client already does. | No — wording clarification recommended. |
| BQ-03 | Documentation | `docs/05-security/AUTHENTICATION_AND_SESSIONS.md:3` vs `docs/10-deployment/API_ENDPOINTS.md:45` | Auth doc says login throttling/lockout is not implemented; API doc mentions a generic 401 for “locked” accounts. | Do not design a lockout UI; show the generic credential error for all 401 login failures. | Yes — confirm which statement is current. |
| BQ-04 | Documentation | `README.md:152-154` vs `docs/10-deployment/LOCAL_DEVELOPMENT.md:15` and `compose.yaml` | README says web is on 8080 and API health on 8081; Compose maps web 5173, API 8080, management 8081. | Use Compose/LOCAL_DEVELOPMENT values for all local verification and docs. | No — README correction recommended. |
| BQ-05 | Documentation | `docs/03-architecture/ORDER_CHECKOUT_DESIGN.md:17` | Says outbox is outside scope, but Phase 6 implemented the outbox and `EVENT_CATALOG.md` documents emitted events. | Use `EVENT_DRIVEN_ARCHITECTURE.md` / `EVENT_CATALOG.md` as the source for event copy. | No — stale doc should be updated. |
| BQ-06 | Design constraint | Payment simulator | Pending simulator requests cannot be manually cancelled because the outcome is unknown; `PAYMENT_FAILED` releases reservations. | Checkout UI must not imply a refund or cancellation while payment is pending; show “Simulated payment — no real charge”. | No. |
| BQ-07 | Design constraint | Checkout idempotency | A `(customer, idempotency key)` pair is unique; changed cart lines with the same key produce 409. A new intent requires a new key. | Generate one key per attempt, rotate it for a corrected retry, and give the user an explicit “New checkout attempt” action after failure. | No. |
| BQ-08 | Design constraint | Inventory | Cart adds never reserve stock; checkout revalidates and insufficient stock returns 409 with full rollback. | Show availability warnings in the cart and a specific insufficient-stock recovery path at checkout. | No. |
| BQ-09 | Design constraint | Authorization | Admin/customer UI checks are not an access-control boundary; backend remains authoritative. | Keep guards for UX only and never describe hidden nav as security. | No. |
| BQ-10 | Runtime behaviour | Error envelope | The API returns useful generic messages, but a non-JSON error body currently surfaces as `Request failed (status)`. | Map known statuses to actionable copy in the UI and keep technical detail in a disclosure. | No — backend envelope itself is correct. |

## Confirmed non-issues

- No `localStorage` tokens, bearer tokens or session IDs are used by the frontend; sessions are server-side in Redis with HttpOnly cookies.
- The frontend sends the server-provided CSRF header on mutations and resets the cached token after login/logout.
- The strict Nginx CSP is appropriate for the planned solution; no CSP relaxation is requested.

## Rule for evidence

`BLOCKED`, `NOT RUN` and `NOT VERIFIED` must be preserved verbatim in reports. Do not convert any environment-blocked check into a PASS.

## Current verification — added 2026-11-30 (additive)

The BQ table above is preserved as the baseline observation record. Current source evidence is in `docs/migration/00-baseline-audit.md`; no backend code or API contract was changed on this branch.

| ID | Current disposition | Evidence |
|---|---|---|
| BQ-01 | **BLOCKED locally** | Docker daemon was unreachable at `npipe:////./pipe/dockerDesktopLinuxEngine`. No container, network or volume was created or deleted. Full-stack `shopper.spec.ts` is owner-run after Docker is available; it is not PASS locally. |
| BQ-02 | **Clarified without rewriting history** | CSRF is enabled globally with no ignore matcher (`apps/api/src/main/java/com/cloudresilience/security/SecurityConfiguration.java:66`), so POST/PUT/PATCH/DELETE mutations require the server-provided header. The historical “All browser POSTs” wording at `docs/10-deployment/API_ENDPOINTS.md:3` is preserved; current verification is appended there. |
| BQ-03 | **Current auth doc statement retained** | No login throttling/lockout policy, MFA or rate-limit implementation was found under `apps/api/src/main/java`. The “locked” wording at `docs/10-deployment/API_ENDPOINTS.md:45` is a generic 401 copy item, not evidence of a lockout implementation. Frontend must keep the single generic credential error. |
| BQ-04 | **Handled additively** | `README.md` keeps the historical URL table and now includes a current-verification section pointing to `compose.yaml` and `docs/10-deployment/LOCAL_DEVELOPMENT.md`: web `5173`, API `8080`, management/actuator `8081`. |
| BQ-05 | **Source verifies outbox is implemented** | Outbox/inbox/projections are in `V5__create_event_driven_processing_schema.sql:1-119`; controller routes are in `AdminEventController.java:24-53` and `NotificationController.java:19-34`. Historical Phase 3 wording remains a snapshot. |
| BQ-06 | **Design constraint unchanged** | Payment simulator outcomes are environment-driven; checkout copy explicitly says simulated payment, no real charge and no real refund (`apps/web/src/orders.tsx:154,162,213-214,226-227`). |
| BQ-07 | **Design constraint unchanged** | Idempotency uniqueness and conflict behavior are represented by `CheckoutTransactionService.java:47-50` and the PostgreSQL migration constraints; no new checkout key policy was invented. |
| BQ-08 | **Design constraint unchanged** | Cart mutations never reserve stock; checkout revalidates inventory. Row locks are at `CartService.java:38-44` and `CheckoutTransactionService.java:75-78`. |
| BQ-09 | **Design constraint unchanged** | `/api/v1/admin/**` requires ADMIN and customer routes require CUSTOMER (`SecurityConfiguration.java:86-89`); UI guards remain UX-only. |
| BQ-10 | **Envelope verified; runtime copy unchanged** | Generic 401/403 JSON is written by `ApiErrorWriter.java:15-20` via `SecurityConfiguration.java:76-80`. Non-JSON runtime bodies remain mapped to actionable UI copy in the frontend; no raw backend error is treated as a pass. |

Historical claims that Redis is unused or disposable are stale: Spring Session Redis is configured at `apps/api/src/main/resources/application.yml:17-30`, fails closed at `RedisAvailabilityFilter.java:14-27`, and is described as the web-session store in `infrastructure/terraform/environments/dev/redis.tf:10`. Those documents are labelled, not rewritten.
