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
