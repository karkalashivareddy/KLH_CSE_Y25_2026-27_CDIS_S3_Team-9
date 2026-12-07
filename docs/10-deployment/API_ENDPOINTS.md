# API endpoint reference

Base path: `/api/v1`. OpenAPI JSON is available at `/v3/api-docs`; local Swagger UI is `/swagger-ui.html`. All browser POSTs require the CSRF header token returned by `GET /api/v1/auth/csrf`. Cookies are same-origin. Error responses use `timestamp`, `status`, `error`, generic `message`, `path`, and `fieldErrors`; they do not expose stack traces or submitted values.

| Method and path | Access | Success |
|---|---|---|
| `GET /api/v1/health` | Public | 200; application process status, not DB readiness |
| `GET /api/v1/info` | Public | 200; non-sensitive app metadata |
| `GET /api/v1/auth/csrf` | Public | 200; `{headerName, token}`, sets HttpOnly CSRF cookie |
| `POST /api/v1/auth/register` | Public + CSRF | 201; normalized user profile with CUSTOMER role |
| `POST /api/v1/auth/login` | Public + CSRF | 200; user profile, starts server-side session |
| `POST /api/v1/auth/logout` | Session + CSRF | 204; invalidates session |
| `GET /api/v1/auth/me` | Authenticated | 200; current profile and roles; 401 otherwise |
| `PATCH /api/v1/account/profile` | CUSTOMER + CSRF | 200; persisted first and last name and current read-only sign-in email |
| `GET /api/v1/account/addresses`, `POST /api/v1/account/addresses` | CUSTOMER, CSRF for changes | 200; owned address list after reading or adding an address |
| `PUT /api/v1/account/addresses/{id}`, `DELETE /api/v1/account/addresses/{id}`, `POST /api/v1/account/addresses/{id}/default` | CUSTOMER + CSRF | 200; updated owned address list |
| `POST /api/v1/account/password` | CUSTOMER + CSRF | 204; updates password and revokes prior sessions |
| `POST /api/v1/auth/password/recovery` | Public + CSRF | 202; same acknowledgment for eligible and unknown addresses. 503 when recovery mail is unavailable |
| `POST /api/v1/auth/password/reset` | Public + CSRF | 204; consumes a valid recovery link and revokes prior sessions |
| `GET /api/v1/guest-cart`, `POST /api/v1/guest-cart/items`, `PATCH /api/v1/guest-cart/items/{id}`, `DELETE /api/v1/guest-cart/items[/{id}]` | Browser session, CSRF for changes | 200; current guest cart with API prices and availability. Customer login merges it into the account cart |
| `GET /api/v1/admin/access-check` | ADMIN | 200; demonstration authorization result; 401/403 otherwise |
| `GET /actuator/health/readiness` | Public | DB-aware readiness; health details are hidden |
| `GET /api/v1/categories[/{id}]` | Public | Active categories only |
| `GET /api/v1/products?page=0&size=20&sort=name&direction=asc&categoryId=&q=` | Public | Active products, optional filter/search, DB pagination; size <= 100 |
| `GET /api/v1/products/{id}` | Public | Active product detail with derived availability |
| `GET /api/v1/products/{id}/availability` | Public | Derived quantity on hand minus reserved |
| `POST /api/v1/admin/categories`, `PUT /api/v1/admin/categories/{id}` | ADMIN + CSRF | Create/update flat categories |
| `POST /api/v1/admin/products`, `PUT /api/v1/admin/products/{id}` | ADMIN + CSRF | Create/update products; creation starts DRAFT |
| `PATCH /api/v1/admin/products/{id}/status` | ADMIN + CSRF | Activate/archive product lifecycle status |
| `POST /api/v1/admin/inventory/{productId}` | ADMIN + CSRF | Initialize stock once; append initial movement |
| `GET /api/v1/admin/inventory[/{productId}]` | ADMIN | Paginated stock list or stock plus latest 200 movements |
| `POST /api/v1/admin/inventory/{productId}/adjustments` | ADMIN + CSRF | Signed non-zero `delta`, required reason; cannot reduce below reserved |
| `POST /api/v1/admin/inventory/{productId}/reservations` | ADMIN + CSRF | Positive quantity; serialized check-and-reserve; returns reservation ID |
| `POST /api/v1/admin/inventory/{productId}/reservations/{reservationId}/release` | ADMIN + CSRF | Release a RESERVED record once |
| `GET /api/v1/cart` | CUSTOMER | Owned active cart with current price/availability and subtotal; creates an empty active cart if absent |
| `GET /api/v1/cart/summary` | CUSTOMER | Owned cart line count, total quantity and current subtotal |
| `POST /api/v1/cart/items` | CUSTOMER + CSRF | Add quantity to a product line (existing line quantity is incremented); active products only |
| `PATCH /api/v1/cart/items/{itemId}` | CUSTOMER + CSRF | Set line quantity, 1–9999 |
| `DELETE /api/v1/cart/items/{itemId}` | CUSTOMER + CSRF | Remove only an item in the caller's cart |
| `DELETE /api/v1/cart/items` | CUSTOMER + CSRF | Clear the caller's cart, retaining its active cart record |

Catalog product pages use `content`, `page`, `size`, `totalElements`, and `totalPages`. Sort fields are allowlisted (`name`, `sku`, `price`, `createdAt`); direction is `asc`/`desc`, with ID tie-breaking. Search is case-insensitive name/SKU substring matching. Inventory availability is derived; customers cannot mutate inventory or reservations. Mutation errors use the common error envelope: 400 validation, 401 unauthenticated, 403 non-admin, 404 unknown/unpublished resources, 409 uniqueness/lifecycle/insufficient-stock conflicts.

Cart responses include `cartId`, `items`, `itemCount`, `totalQuantity`, `subtotal`, and currency. Each line contains item/product IDs, SKU/name/status, current unit price, quantity, line total, current availability, and `productAvailable`. Archived/inactive lines remain visible but cannot be newly added. Quantity may exceed current stock; cart mutations never reserve or change stock. Prices and availability are display-time values; checkout must revalidate them. Ownership always comes from the authenticated CUSTOMER principal. An ADMIN without CUSTOMER role cannot access cart endpoints. Missing and non-owned items both return 404. Redis outages fail readiness and do not fall back to local sessions. OpenAPI output at `/v3/api-docs` includes these routes.

Registration JSON:

```json
{"email":"person@example.com","password":"at-least-twelve-characters","firstName":"Ada","lastName":"Lovelace"}
```

No role/permission field is accepted by the registration contract. A duplicate normalized email returns 409. Invalid request DTOs return 400. Login returns one generic 401 message for unknown email, wrong password, disabled, or locked accounts. No production administrator provisioning API exists.
# Orders and checkout (Phase 5)

All customer routes require an authenticated CUSTOMER session and CSRF token for mutations. `POST /api/v1/checkout` additionally requires an `Idempotency-Key` header (1–128 characters from `[A-Za-z0-9._:-]`) and a JSON body containing only `items: [{productId, quantity}]`. The request must match the authenticated customer's persisted cart. The API derives customer, product descriptions, prices, totals and inventory from PostgreSQL. Checkout and payment are simulated; no real payment data or charges are supported.

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/checkout` | Create/resume idempotent checkout using cart line assertions |
| GET | `/api/v1/orders?page=0&size=20` | List own orders |
| GET | `/api/v1/orders/{orderId}` | Read own order snapshots and status history |
| GET | `/api/v1/orders/{orderId}/payment` | Read own simulated payment status |
| POST | `/api/v1/orders/{orderId}/cancel` | Cancel own paid CONFIRMED order before processing; requires `{ "reason": "..." }` |
| GET | `/api/v1/admin/orders` | ADMIN paginated/filterable order list |
| GET | `/api/v1/admin/orders/summary` | ADMIN status counts |
| GET | `/api/v1/admin/orders/{orderId}` | ADMIN order detail |
| PATCH | `/api/v1/admin/orders/{orderId}/status` | ADMIN fulfillment transition; body `{ "status": "PROCESSING|SHIPPED|DELIVERED|CANCELLED", "reason": "optional" }` |

Payment simulator outcomes are set via `APP_PAYMENT_SIMULATOR_OUTCOME` (`SUCCESS` by default, `DECLINED`, `TIMEOUT`, or `FAILURE`). Cancellation of a confirmed order voids the simulated payment; it does not issue a real refund. Pending simulator requests cannot be manually cancelled because their result is unknown. Reservation expiry and real payment providers are not implemented.

## Events, notifications, and dead letters (Phase 6)

Order lifecycle changes write a versioned event to the PostgreSQL transactional outbox in the same transaction as the business change. A scheduled publisher leases due rows, publishes persistent messages to RabbitMQ with publisher confirms, and records `PUBLISHED` only after confirmation. Delivery is at-least-once: consumers deduplicate with an inbox row (`processed_events`) committed together with the consumer's effect. These routes expose the durable projections and operator controls; they do not prove broker delivery.

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/v1/notifications?page=0&size=20` | CUSTOMER | List own in-app notifications produced by the notification consumer |
| POST | `/api/v1/notifications/{notificationId}/read` | CUSTOMER | Mark one own notification read; 404 if not owned |
| GET | `/api/v1/admin/events/outbox` | ADMIN | Outbox status counts and oldest pending age |
| GET | `/api/v1/admin/events/dead-letters?status=QUARANTINED&page=0&size=20` | ADMIN | List quarantined or replayed messages |
| POST | `/api/v1/admin/events/dead-letters/{deadLetterId}/replay` | ADMIN | Controlled replay; requires `{ "reason": "..." }` |
| GET | `/api/v1/admin/events/orders/{orderId}/activity` | ADMIN | Activity projection for one order |

Operational health groups: `/actuator/health/readiness` includes PostgreSQL and Redis; `/actuator/health/messaging` includes the outbox backlog (`outbox`), consumer queue depth (`eventQueues`) and broker connectivity (`rabbit`). A broker outage leaves committed events `PENDING`; it does not roll back orders. Outbox backlog, queue depth, dead-letter counts, retry counts, and consumer lag (outbox oldest pending age) are the primary Phase 6 signals. See [event-driven architecture](../03-architecture/EVENT_DRIVEN_ARCHITECTURE.md) and [event catalog](../03-architecture/EVENT_CATALOG.md).

## Current verification — added 2026-11-30 (additive)

The endpoint tables above are preserved as the historical reference. Current controller-verified routes, methods and role evidence are indexed in `docs/migration/00-baseline-audit.md:2`. No endpoint was added or removed in this task.

- **VERIFIED IN SOURCE:** public controllers are `HealthController.java:9-16`, `AuthController.java:30-78` and `CatalogController.java:31-69`; `/api/v1/admin/**` requires ADMIN and customer routes require CUSTOMER at `apps/api/src/main/java/com/cloudresilience/security/SecurityConfiguration.java:86-89`.
- **VERIFIED IN SOURCE:** `GET /api/v1/auth/me` is authenticated at `AuthController.java:81-84` / `SecurityConfiguration.java:90`. Cart, checkout/order, notification and admin event routes are at `CartController.java:23-58`, `OrderController.java:28-65`, `AdminOrderController.java:24-49`, `NotificationController.java:19-31` and `AdminEventController.java:24-51`.
- **VERIFIED IN SOURCE — route classification:** `POST /api/v1/auth/logout` is a Spring Security logout filter route (`SecurityConfiguration.java:73-75`), not a controller method. Actuator/docs are permitted at `:85`, Nginx proxies `/actuator/` and `/api/` at `apps/web/nginx.conf:13-28`, and unmatched `/api/v1/**` is denied at `SecurityConfiguration.java:91`.
- **VERIFIED IN SOURCE — CSRF wording:** CSRF is enabled with a cookie repository and no ignore matcher (`SecurityConfiguration.java:54-58,66`). Treat POST, PUT, PATCH and DELETE as CSRF-protected; the historical “All browser POSTs” wording at line 3 is preserved rather than rewritten.
- **VERIFIED BY NEGATIVE SCAN — line 45 wording:** no login lockout/throttling policy was found. The generic 401 message for disabled or “locked” accounts is UI-safe copy, not proof of a lockout implementation. The current auth statement in `docs/05-security/AUTHENTICATION_AND_SESSIONS.md:3` remains authoritative.
- **VERIFIED IN SOURCE — local ports:** `README.md:152-154` is a historical snapshot. Current Compose maps web `5173`, API `8080` and management/actuator `8081`; use `compose.yaml:3-54` and `docs/10-deployment/LOCAL_DEVELOPMENT.md`.
- **NOT VERIFIED locally:** hosted API instances, production Nginx header parity, ZAP results and full-stack E2E. Docker daemon access was BLOCKED; no container, network or volume was created or deleted.
