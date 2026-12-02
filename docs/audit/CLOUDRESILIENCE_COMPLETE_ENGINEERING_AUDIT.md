# CloudResilience engineering audit

## Executive assessment

KL University CSE Team 9 has implemented a PostgreSQL-backed commerce modular monolith. The running default environment and the working tree represent different releases. Treat a successful browser response from port 5173 as evidence about that container, not acceptance of the modified sources. Final engineering acceptance remains partial.

## Revision and scope

Repository C:/Users/karka/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9, origin https://github.com/karkalashivareddy/KLH_CSE_Y25_2026-27_CDIS_S3_Team-9, branch feat/mongodb-premium-redesign, HEAD b932a947ededdccd1d209f85e7c2ff4cba849087. The review covers uncommitted changes. The exact modified and untracked paths plus eight recent commits are in evidence/git.txt. Git cannot establish individual authorship. The protected validation matrix was already modified. The audit made no application or database changes.

## Current architecture

```mermaid
flowchart LR
 Browser --> Nginx --> Spring
 Spring --> PostgreSQL
 Spring --> Redis[Redis sessions]
 PostgreSQL --> Publisher[Outbox publisher]
 Publisher --> RabbitMQ --> Consumers
 Consumers --> PostgreSQL
 Prometheus --> Spring
 Grafana --> Prometheus
```

The development Vite server also proxies requests to the API. PostgreSQL is the durable business store. Redis availability affects authenticated requests. The Compose stack provides single instances of its stateful dependencies. A second API instance cannot independently restore those services. Preserve the modular monolith and transactional outbox in the final architecture. Integrate admin-only telemetry and drill records into the operations workspace. Cloud deployment and multi-region recovery require separate evidence.

## MongoDB and PostgreSQL

**MongoDB partially removed.** The current default Compose model lists web, api, postgres, redis and rabbitmq. Docker still runs cloudresilience-mongo-1 on loopback port 27018. A listening container alone cannot establish whether an API uses it. V6 creates a shadow retry table. V7 moves it to an archive schema, preserving data. Keep both migrations and their checksums. The V5 outbox, processed events, delivery failures and replay tables serve current order processing and must remain active. See evidence/mongo-locations.txt for matching file/line/identifier occurrences; historical evidence and branch names have no runtime effect.

Read-only inspection of the existing default database found 22 public tables including Flyway history, with successful migrations 1 through 5. Source includes order shipping at V9. The default database therefore cannot verify the new checkout contract. Checkout uses BigDecimal and SQL decimal prices. V2 enforces nonnegative on-hand and reserved quantities and caps reserved at on-hand. Inventory movement snapshots have delta checks. V1 unique normalized email and user-role keys constrain identity. Confirm actual application role grants separately from schema ownership.

```mermaid
erDiagram
 USERS ||--o{ USER_ROLES : has
 ROLES ||--o{ USER_ROLES : grants
 CATEGORIES ||--o{ PRODUCTS : groups
 PRODUCTS ||--o| INVENTORY : stocks
 PRODUCTS ||--o{ INVENTORY_MOVEMENTS : tracks
 USERS ||--o| CARTS : owns
 CARTS ||--o{ CART_ITEMS : contains
 PRODUCTS ||--o{ CART_ITEMS : selects
 USERS ||--o{ CUSTOMER_ORDERS : places
 CUSTOMER_ORDERS ||--o{ ORDER_ITEMS : includes
 CUSTOMER_ORDERS ||--o{ ORDER_STATUS_HISTORY : records
 CUSTOMER_ORDERS ||--o| ORDER_SHIPPING : snapshots
```

The diagram shows selected business relationships in source. Order shipping exists only in later schemas. Catalog rows store one image URL. Profiles use names on users. Per-order snapshots and an editable address book have distinct lifecycles.

## Implementation and integration matrix

|Capability|Backend and persistence|Web integration|Evidence level and remaining gap|
|---|---|---|---|
|Identity|Users, roles, password hashes, server sessions|Registration, login, account, protected routes|Implemented. Earlier identity suite passed. Current full browser journey requires verification.|
|Catalog|Public paged SQL query, product/category admin|Live storefront, detail, search, category and sort|Partially implemented. Missing filters and admin pagination.|
|Inventory|Inventory, movements and reservations|Product-specific admin actions|Prior concurrency tests passed. Verify low-stock triage and concurrent checkout on current build.|
|Cart|Server cart and cart items|Protected cart UI and quantity controls|Implemented but current integrated journey unverified.|
|Checkout and orders|Transactional checkout, idempotency claim, payment simulator, shipping snapshot, status history|Checkout, confirmation, history and management|Partially implemented. Address omission remains possible.|
|Events|Outbox, processed event keys, quarantine and replay|Admin outbox summary|At-least-once design. Restart and duplicate-effect verification pending.|
|Operations|Actuator health groups and protected dependency endpoint|Admin polling, architecture and recovery pages|Polling has cancellation and timer cleanup. Show unavailable dependencies explicitly. No incident history established.|
|Recovery|Backup procedures and historical restore|Static recovery guidance|Prior restore verified empty dataset only. Provisional 4-hour RTO and 15-minute RPO are targets.|
|Cloud|Terraform dev environment and networking module|Engineering documentation|Deployment and failover unverified.|

## Security, operations and performance

Admin and customer authorization must be enforced in Spring independently of client routing. Check ownership for order details, payment, cancellation and shipping snapshots. CSRF-protected writes and HttpOnly sessions depend on correct proxy and cookie settings. Local HTTP settings are inappropriate for staging. Require TLS, secure cookies, restricted origins and non-default credentials before staging. Review redacted secret scanner and dependency scan outputs separately. No clean security certification follows from code inspection.

Live observability containers include Prometheus, Grafana, Alloy, Loki, Tempo and the OpenTelemetry collector. A running container does not demonstrate incoming spans, log correlation or successful scrapes. Verify a single request across metrics, logs and traces with a correlation ID. Audit admin access to operational data. Use sequential polling with cancellation for live status. Push transport is optional.

The public catalog caps size at 100 and uses offset pagination. Admin product results cap at 200 without pagination. Measure representative search and sort queries with EXPLAIN ANALYZE on a disposable populated database before adding indexes. Existing bundle budgets should gate visual changes. The earlier frontend build produced roughly 65.85 kB gzip for the React vendor chunk. This is a build measurement, not page-load latency.

## Product direction and verification

Retain the storefront cover, URL-backed search, protected account routes and order detail timeline. Keep customer navigation centered on search, catalog, cart and account. Group inventory and fulfillment under administration. Put service health, event processing, telemetry and runbooks together behind operations navigation. Filters need consistent counts, keyboard-accessible controls and an explicit reset. Admin tables need server-side paging. For every data surface distinguish loading, empty, forbidden and unavailable states. On mobile keep primary actions visible and preserve labels and focus order. Restrict motion to brief transitions with reduced-motion support.

Historical 390 and 1280 px Chromium checks found no horizontal overflow on the redesigned storefront and confirmed the primary action focused search. The earlier frontend suite passed 102 tests before subsequent changes. The earlier targeted backend run passed 10 health, identity and inventory tests. Treat these as previously verified but not full current acceptance. Documentation claims of complete recovery, current full-stack parity or production readiness are unsupported. Source-only findings use implemented-but-unverified status.

## Startup

From the repository root in PowerShell:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose config --quiet
docker compose up --build -d
```

Default storefront http://localhost:5173 and API http://localhost:8080. Enable monitoring with docker compose --profile observability up -d. Use a separate Compose project, unique ports and dedicated volumes for mutation-based verification.

## Readiness and shortest implementation order

Academic demonstration and interview discussion are feasible with a pinned local runtime and explicit limitations. The order/outbox transaction, idempotency claim and auditable stock movements are credible engineering topics. Portfolio readiness is partial because users encounter competing reports and the running image predates the shipping schema. Staging and production acceptance are blocked by missing complete release verification, real business-data restore evidence and environment-specific security validation.

1. Reproduce the working tree in an isolated current stack. Validate fresh and populated Flyway histories and inspect the packaged driver list. Resolve DB-01 before retiring the obsolete container under MONGO-01.
2. Close BE-01 and verify checkout rollback, replay and ownership with PostgreSQL. Implement the separate address book after its contract is stable.
3. Deliver paginated admin catalog and public filters together with contract and accessibility tests. This can proceed independently of the restore drill.
4. Exercise transactional restore, backlog drain and operational authorization. Build incident history if retained as a workspace requirement.
5. Re-run full regression and security checks on one identifiable revision. Consolidate documentation last. Exclude a database migration project, new microservices and unsupported availability claims.

## Findings
### MONGO-01 Old project container still active

P1. docker ps shows cloudresilience-mongo-1 on 27018 although compose config --services omits it. Inventory old clients and volumes then retire only the obsolete service during authorized maintenance. Acceptance: New stack starts without Mongo and retained volume is documented. Effort S, risk Medium.

### DB-01 Running default schema behind working tree

P1. Default flyway history ends at V5 while source includes V6 V7 V9. Build isolated current API and validate both fresh and populated Flyway upgrade before rollout. Acceptance: Successful Flyway validation and matching order inventory and payment counts. Effort M, risk High.

### BE-01 New API checkout can omit shipping

P1. Nested address is @Valid without @NotNull and insertion is conditional. Version or migrate callers then require shipping for physical orders while allowing historical order reads. Acceptance: Missing address returns 400 with no order or stock change. Effort M, risk Medium.

### FE-01 Customer cannot manage reusable addresses

P2. Per-order shipping snapshot exists without customer address book. Add owner-scoped address CRUD and copy selected address into immutable order snapshot. Acceptance: Editing saved address never changes historical orders and cross-account requests denied. Effort M, risk Medium.

### API-01 Admin listing silently hides older products

P1. LIMIT 200 and list response without page metadata. Return stable paged result and add admin pagination and search. Acceptance: Admin can find and edit first product in 201-product fixture. Effort M, risk Medium.

### FE-02 Price and availability filters absent

P2. getProducts exposes only category search sort and page. Add min and max decimal price and availability predicates to both count and result queries then expose URL-backed controls. Acceptance: Boundary-price and reserved-stock cases produce matching totals on all pages. Effort S, risk Low.

### DR-01 Business recovery objectives unmeasured

P1. Recorded restore had zero orders products and payments. Seed disposable orders and events then record cutoff restore consistency readiness and replay. Acceptance: Measured RTO and RPO reproducible with timestamped transactions. Effort M, risk Medium.

### OBS-01 No incident or recovery execution history in business schema

P2. No incident or drill record tables in migrations. If incident workspace remains in scope add role-protected incident and timeline records with immutable action timestamps. Acceptance: Open resolve and retrieve one test incident with role enforcement. Effort L, risk Medium.

### DOC-01 Competing completion reports

P3. Multiple MASTER CODEX and OPENCODE status and remaining-task documents. Index by revision date and mark historical evidence then link one current ledger. Acceptance: README points readers to one authoritative status and historical scope is visible. Effort XS, risk Low.

## Endpoint and frontend integration source index
    apps/api/src/main/java\com\cloudresilience\modules\cart\api\CartController.java:24:@RequestMapping("/api/v1/cart")
    apps/api/src/main/java\com\cloudresilience\modules\cart\api\CartController.java:25:@PreAuthorize("hasRole('CUSTOMER')")
    apps/api/src/main/java\com\cloudresilience\modules\cart\api\CartController.java:33:    @GetMapping
    apps/api/src/main/java\com\cloudresilience\modules\cart\api\CartController.java:38:    @GetMapping("/summary")
    apps/api/src/main/java\com\cloudresilience\modules\cart\api\CartController.java:43:    @PostMapping("/items")
    apps/api/src/main/java\com\cloudresilience\modules\cart\api\CartController.java:49:    @PatchMapping("/items/{itemId}")
    apps/api/src/main/java\com\cloudresilience\modules\cart\api\CartController.java:55:    @DeleteMapping("/items/{itemId}")
    apps/api/src/main/java\com\cloudresilience\modules\cart\api\CartController.java:60:    @DeleteMapping("/items")
    apps/api/src/main/java\com\cloudresilience\modules\orders\api\OrderController.java:29:@RequestMapping("/api/v1")
    apps/api/src/main/java\com\cloudresilience\modules\orders\api\OrderController.java:30:@PreAuthorize("hasRole('CUSTOMER')")
    apps/api/src/main/java\com\cloudresilience\modules\orders\api\OrderController.java:44:    @PostMapping("/checkout")
    apps/api/src/main/java\com\cloudresilience\modules\orders\api\OrderController.java:51:    @GetMapping("/orders")
    apps/api/src/main/java\com\cloudresilience\modules\orders\api\OrderController.java:57:    @GetMapping("/orders/{orderId}")
    apps/api/src/main/java\com\cloudresilience\modules\orders\api\OrderController.java:62:    @GetMapping("/orders/{orderId}/payment")
    apps/api/src/main/java\com\cloudresilience\modules\orders\api\OrderController.java:67:    @PostMapping("/orders/{orderId}/cancel")
    apps/api/src/main/java\com\cloudresilience\modules\health\OperationsHealthController.java:13:@PreAuthorize("hasRole('ADMIN')")
    apps/api/src/main/java\com\cloudresilience\modules\health\OperationsHealthController.java:21:    @GetMapping("/api/v1/admin/operations/health")
    apps/api/src/main/java\com\cloudresilience\modules\orders\api\AdminOrderController.java:25:@RequestMapping("/api/v1/admin/orders")
    apps/api/src/main/java\com\cloudresilience\modules\orders\api\AdminOrderController.java:26:@PreAuthorize("hasRole('ADMIN')")
    apps/api/src/main/java\com\cloudresilience\modules\orders\api\AdminOrderController.java:38:    @GetMapping
    apps/api/src/main/java\com\cloudresilience\modules\orders\api\AdminOrderController.java:45:    @GetMapping("/summary")
    apps/api/src/main/java\com\cloudresilience\modules\orders\api\AdminOrderController.java:48:    @GetMapping("/{orderId}")
    apps/api/src/main/java\com\cloudresilience\modules\orders\api\AdminOrderController.java:51:    @PatchMapping("/{orderId}/status")
    apps/api/src/main/java\com\cloudresilience\modules\health\HealthController.java:9:@RequestMapping("/api/v1")
    apps/api/src/main/java\com\cloudresilience\modules\health\HealthController.java:11:    @GetMapping("/health")
    apps/api/src/main/java\com\cloudresilience\modules\health\HealthController.java:16:    @GetMapping("/info")
    apps/api/src/main/java\com\cloudresilience\modules\events\api\NotificationController.java:20:@RequestMapping("/api/v1")
    apps/api/src/main/java\com\cloudresilience\modules\events\api\NotificationController.java:21:@PreAuthorize("hasRole('CUSTOMER')")
    apps/api/src/main/java\com\cloudresilience\modules\events\api\NotificationController.java:27:    @GetMapping("/notifications")
    apps/api/src/main/java\com\cloudresilience\modules\events\api\NotificationController.java:33:    @PostMapping("/notifications/{notificationId}/read")
    apps/api/src/main/java\com\cloudresilience\modules\events\api\AdminEventController.java:25:@RequestMapping("/api/v1/admin/events")
    apps/api/src/main/java\com\cloudresilience\modules\events\api\AdminEventController.java:26:@PreAuthorize("hasRole('ADMIN')")
    apps/api/src/main/java\com\cloudresilience\modules\events\api\AdminEventController.java:38:    @GetMapping("/outbox")
    apps/api/src/main/java\com\cloudresilience\modules\events\api\AdminEventController.java:41:    @GetMapping("/dead-letters")
    apps/api/src/main/java\com\cloudresilience\modules\events\api\AdminEventController.java:47:    @PostMapping("/dead-letters/{deadLetterId}/replay")
    apps/api/src/main/java\com\cloudresilience\modules\events\api\AdminEventController.java:53:    @GetMapping("/orders/{orderId}/activity")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:22:@RequestMapping("/api/v1")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:32:    @GetMapping("/categories")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:34:    @PreAuthorize("hasRole('ADMIN')")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:35:    @GetMapping("/admin/categories")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:37:    @GetMapping("/categories/{id}")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:39:    @PreAuthorize("hasRole('ADMIN')")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:40:    @PostMapping("/admin/categories") @ResponseStatus(HttpStatus.CREATED)
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:44:    @PreAuthorize("hasRole('ADMIN')")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:45:    @PutMapping("/admin/categories/{id}")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:51:    @GetMapping("/products")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:65:    @PreAuthorize("hasRole('ADMIN')")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:66:    @GetMapping("/admin/products")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:70:    @GetMapping("/products/{id}") Map<String,Object> product(@PathVariable UUID id) { return publicProduct(id); }
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:71:    @GetMapping("/products/{id}/availability") Map<String,Object> availability(@PathVariable UUID id) {
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:75:    @PreAuthorize("hasRole('ADMIN')")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:76:    @PostMapping("/admin/products") @ResponseStatus(HttpStatus.CREATED)
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:82:    @PreAuthorize("hasRole('ADMIN')")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:83:    @PutMapping("/admin/products/{id}") Map<String,Object> updateProduct(@PathVariable UUID id,@Valid @RequestBody ProductInput in) {
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:86:    @PreAuthorize("hasRole('ADMIN')")
    apps/api/src/main/java\com\cloudresilience\modules\catalog\api\CatalogController.java:87:    @PatchMapping("/admin/products/{id}/status") Map<String,Object> status(@PathVariable UUID id,@Valid @RequestBody StatusInput in) {
    apps/api/src/main/java\com\cloudresilience\modules\inventory\api\InventoryController.java:21:@RequestMapping("/api/v1/admin/inventory")
    apps/api/src/main/java\com\cloudresilience\modules\inventory\api\InventoryController.java:22:@PreAuthorize("hasRole('ADMIN')")
    apps/api/src/main/java\com\cloudresilience\modules\inventory\api\InventoryController.java:30:    @PostMapping("/{productId}") @ResponseStatus(HttpStatus.CREATED)
    apps/api/src/main/java\com\cloudresilience\modules\inventory\api\InventoryController.java:32:    @GetMapping("/{productId}") Map<String,Object> get(@PathVariable UUID productId) { return Map.of("inventory",inventory.inventory(productId),"movements",inventory.movements(productId)); }
    apps/api/src/main/java\com\cloudresilience\modules\inventory\api\InventoryController.java:33:    @PostMapping("/{productId}/adjustments") Map<String,Object> adjust(@PathVariable UUID productId,@Valid @RequestBody AdjustmentInput in,@AuthenticationPrincipal UserPrincipal user) { return inventory.adjust(productId,in.delta(),in.reason(),user.id()); }
    apps/api/src/main/java\com\cloudresilience\modules\inventory\api\InventoryController.java:34:    @PostMapping("/{productId}/reservations") @ResponseStatus(HttpStatus.CREATED)
    apps/api/src/main/java\com\cloudresilience\modules\inventory\api\InventoryController.java:36:    @PostMapping("/{productId}/reservations/{reservationId}/release") Map<String,Object> release(@PathVariable UUID productId,@PathVariable UUID reservationId,@RequestBody(required=false) Map<String,String> body,@AuthenticationPrincipal UserPrincipal user) { String reason=body==null||body.get("reason")==null?"Reservation released":body.get("reason"); if(reason.isBlank()||reason.length()>500) throw new org.springframework.web.server.ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid reason"); return inventory.release(productId,reservationId,reason,user.id()); }
    apps/api/src/main/java\com\cloudresilience\modules\inventory\api\InventoryController.java:37:    @GetMapping Map<String,Object> list(@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) {
    apps/api/src/main/java\com\cloudresilience\modules\identity\api\AuthController.java:31:@RequestMapping("/api/v1")
    apps/api/src/main/java\com\cloudresilience\modules\identity\api\AuthController.java:49:    @PreAuthorize("permitAll()")
    apps/api/src/main/java\com\cloudresilience\modules\identity\api\AuthController.java:50:    @GetMapping("/auth/csrf")
    apps/api/src/main/java\com\cloudresilience\modules\identity\api\AuthController.java:55:    @PreAuthorize("permitAll()")
    apps/api/src/main/java\com\cloudresilience\modules\identity\api\AuthController.java:56:    @PostMapping("/auth/register")
    apps/api/src/main/java\com\cloudresilience\modules\identity\api\AuthController.java:61:    @PreAuthorize("permitAll()")
    apps/api/src/main/java\com\cloudresilience\modules\identity\api\AuthController.java:62:    @PostMapping("/auth/login")
    apps/api/src/main/java\com\cloudresilience\modules\identity\api\AuthController.java:85:    @PreAuthorize("isAuthenticated()")
    apps/api/src/main/java\com\cloudresilience\modules\identity\api\AuthController.java:86:    @GetMapping("/auth/me")
    apps/api/src/main/java\com\cloudresilience\modules\identity\api\AuthController.java:91:    @PreAuthorize("hasRole('ADMIN')")
    apps/api/src/main/java\com\cloudresilience\modules\identity\api\AuthController.java:92:    @GetMapping("/admin/access-check")
    compose.yaml:170:      - --storage.tsdb.path=/prometheus
    compose.yaml:242:    command: ["run", "/etc/alloy/config.alloy", "--storage.path=/var/lib/alloy/data"]
    infrastructure\scripts\Test-PostgresE2ERecovery.sh:33:dump_path="$backup_directory/$backup_id.dump"
    infrastructure\scripts\Test-PostgresE2ERecovery.sh:34:manifest_path="$backup_directory/$backup_id-recovery.json"
    apps\web\src\cart.test.tsx:20:  return render(<AuthContext.Provider value={auth}><CartProvider><MemoryRouter initialEntries={['/cart']}><Routes><Route path="/cart" element={<CartPage />} /></Routes></MemoryRouter></CartProvider></AuthContext.Provider>)
    apps\web\src\App.tsx:76:                    <Route path="/" element={<CatalogPage storefront />} />
    apps\web\src\App.tsx:77:                    <Route path="/overview" element={<OverviewPage />} />
    apps\web\src\App.tsx:78:                    <Route path="/__design" element={<DesignGalleryPage />} />
    apps\web\src\App.tsx:79:                    <Route path="/platform" element={<PlatformPage />} />
    apps\web\src\App.tsx:80:                    <Route path="/architecture" element={<ArchitecturePage />} />
    apps\web\src\App.tsx:81:                    <Route path="/recovery" element={<RecoveryPage />} />
    apps\web\src\App.tsx:82:                    <Route path="/catalog" element={<CatalogPage />} />
    apps\web\src\App.tsx:83:                    <Route path="/products/:id" element={<ProductDetailPage />} />
    apps\web\src\App.tsx:84:                    <Route path="/cart" element={<ProtectedRoute requiredRole="CUSTOMER"><CartPage /></ProtectedRoute>} />
    apps\web\src\App.tsx:85:                    <Route path="/checkout" element={<ProtectedRoute requiredRole="CUSTOMER"><CheckoutPage /></ProtectedRoute>} />
    apps\web\src\App.tsx:86:                    <Route path="/orders" element={<ProtectedRoute requiredRole="CUSTOMER"><OrderHistoryPage /></ProtectedRoute>} />
    apps\web\src\App.tsx:87:                    <Route path="/orders/:id" element={<ProtectedRoute requiredRole="CUSTOMER"><OrderDetailPage /></ProtectedRoute>} />
    apps\web\src\App.tsx:88:                    <Route path="/admin/catalog" element={<ProtectedRoute requiredRole="ADMIN"><AdminCatalogPage /></ProtectedRoute>} />
    apps\web\src\App.tsx:89:                    <Route path="/admin/orders" element={<ProtectedRoute requiredRole="ADMIN"><AdminOrdersPage /></ProtectedRoute>} />
    apps\web\src\App.tsx:90:                    <Route path="/admin/orders/:id" element={<ProtectedRoute requiredRole="ADMIN"><AdminOrderDetailPage /></ProtectedRoute>} />
    apps\web\src\App.tsx:91:                    <Route path="/login" element={<LoginPage />} />
    apps\web\src\App.tsx:92:                    <Route path="/register" element={<RegisterPage />} />
    apps\web\src\App.tsx:93:                    <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
    apps\web\src\App.tsx:94:                    <Route path="/admin" element={<ProtectedRoute requiredRole="ADMIN"><AdminPage /></ProtectedRoute>} />
    apps\web\src\App.tsx:95:                    <Route path="*" element={<NotFound />} />
    apps\web\src\catalog.test.tsx:25:  return render(<AuthContext.Provider value={auth}><CartProvider><MemoryRouter initialEntries={initialEntries}><Routes><Route path={path} element={<ProductDetailPage />} /></Routes></MemoryRouter></CartProvider></AuthContext.Provider>)
    apps\web\src\components\layout\Header.test.tsx:17:      <Routes><Route path="*" element={<LocationProbe />} /></Routes>
    apps\web\src\orders.test.tsx:30:  const routes = <Routes><Route path={path} element={element} /><Route path="/orders/:id" element={<OrderDetailPage />} /></Routes>
    docs\assets\readme-hero.svg:139:    <g clip-path="url(#floorClip)">
    docs\audit\evidence\clients.txt:1:compose.yaml:170:      - --storage.tsdb.path=/prometheus
    docs\audit\evidence\clients.txt:2:compose.yaml:242:    command: ["run", "/etc/alloy/config.alloy", "--storage.path=/var/lib/alloy/data"]
    docs\audit\evidence\clients.txt:3:infrastructure\scripts\Test-PostgresE2ERecovery.sh:33:dump_path="$backup_directory/$backup_id.dump"
    docs\audit\evidence\clients.txt:4:infrastructure\scripts\Test-PostgresE2ERecovery.sh:34:manifest_path="$backup_directory/$backup_id-recovery.json"
    docs\audit\evidence\clients.txt:5:apps\web\src\cart.test.tsx:20:  return render(<AuthContext.Provider value={auth}><CartProvider><MemoryRouter initialEntries={['/cart']}><Routes><Route path="/cart" element={<CartPage />} /></Routes></MemoryRouter></CartProvider></AuthContext.Provider>)
    docs\audit\evidence\clients.txt:6:apps\web\src\App.tsx:76:                    <Route path="/" element={<CatalogPage storefront />} />
    docs\audit\evidence\clients.txt:7:apps\web\src\App.tsx:77:                    <Route path="/overview" element={<OverviewPage />} />
    docs\audit\evidence\clients.txt:8:apps\web\src\App.tsx:78:                    <Route path="/__design" element={<DesignGalleryPage />} />
    docs\audit\evidence\clients.txt:9:apps\web\src\App.tsx:79:                    <Route path="/platform" element={<PlatformPage />} />
    docs\audit\evidence\clients.txt:10:apps\web\src\App.tsx:80:                    <Route path="/architecture" element={<ArchitecturePage />} />
    docs\audit\evidence\clients.txt:11:apps\web\src\App.tsx:81:                    <Route path="/recovery" element={<RecoveryPage />} />
    docs\audit\evidence\clients.txt:12:apps\web\src\App.tsx:82:                    <Route path="/catalog" element={<CatalogPage />} />
    docs\audit\evidence\clients.txt:13:apps\web\src\App.tsx:83:                    <Route path="/products/:id" element={<ProductDetailPage />} />
    docs\audit\evidence\clients.txt:14:apps\web\src\App.tsx:84:                    <Route path="/cart" element={<ProtectedRoute requiredRole="CUSTOMER"><CartPage /></ProtectedRoute>} />
    docs\audit\evidence\clients.txt:15:apps\web\src\App.tsx:85:                    <Route path="/checkout" element={<ProtectedRoute requiredRole="CUSTOMER"><CheckoutPage /></ProtectedRoute>} />
    docs\audit\evidence\clients.txt:16:apps\web\src\App.tsx:86:                    <Route path="/orders" element={<ProtectedRoute requiredRole="CUSTOMER"><OrderHistoryPage /></ProtectedRoute>} />
    docs\audit\evidence\clients.txt:17:apps\web\src\App.tsx:87:                    <Route path="/orders/:id" element={<ProtectedRoute requiredRole="CUSTOMER"><OrderDetailPage /></ProtectedRoute>} />
    docs\audit\evidence\clients.txt:18:apps\web\src\App.tsx:88:                    <Route path="/admin/catalog" element={<ProtectedRoute requiredRole="ADMIN"><AdminCatalogPage /></ProtectedRoute>} />
    docs\audit\evidence\clients.txt:19:apps\web\src\App.tsx:89:                    <Route path="/admin/orders" element={<ProtectedRoute requiredRole="ADMIN"><AdminOrdersPage /></ProtectedRoute>} />
    docs\audit\evidence\clients.txt:20:apps\web\src\App.tsx:90:                    <Route path="/admin/orders/:id" element={<ProtectedRoute requiredRole="ADMIN"><AdminOrderDetailPage /></ProtectedRoute>} />
    docs\audit\evidence\clients.txt:21:apps\web\src\App.tsx:91:                    <Route path="/login" element={<LoginPage />} />
    docs\audit\evidence\clients.txt:22:apps\web\src\App.tsx:92:                    <Route path="/register" element={<RegisterPage />} />
    docs\audit\evidence\clients.txt:23:apps\web\src\App.tsx:93:                    <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
    docs\audit\evidence\clients.txt:24:apps\web\src\App.tsx:94:                    <Route path="/admin" element={<ProtectedRoute requiredRole="ADMIN"><AdminPage /></ProtectedRoute>} />
    docs\audit\evidence\clients.txt:25:apps\web\src\App.tsx:95:                    <Route path="*" element={<NotFound />} />
    docs\audit\evidence\clients.txt:26:apps\web\src\catalog.test.tsx:25:  return render(<AuthContext.Provider value={auth}><CartProvider><MemoryRouter initialEntries={initialEntries}><Routes><Route path={path} element={<ProductDetailPage />} /></Routes></MemoryRouter></CartProvider></AuthContext.Provider>)
    docs\audit\evidence\clients.txt:27:apps\web\src\components\layout\Header.test.tsx:17:      <Routes><Route path="*" element={<LocationProbe />} /></Routes>
    docs\audit\evidence\clients.txt:28:apps\web\src\orders.test.tsx:30:  const routes = <Routes><Route path={path} element={element} /><Route path="/orders/:id" element={<OrderDetailPage />} /></Routes>
    docs\audit\evidence\clients.txt:29:docs\assets\readme-hero.svg:139:    <g clip-path="url(#floorClip)">
    docs\qa\evidence\scans\trivy-fs-final-2.txt:157:file_path="root/.cache/trivy/policy/content/policies/cloud/policies/aws/ec2/specify_ami_owners.rego" 
    docs\qa\evidence\scans\trivy-fs-final-2.txt:163:file_path="root/.cache/trivy/policy/content/policies/cloud/policies/aws/ec2/specify_ami_owners.rego"
    docs\qa\evidence\scans\trivy-fs-final-2.txt:165:file_path="root/.cache/trivy/policy/content/policies/cloud/policies/aws/ec2/specify_ami_owners.rego" 
    docs\qa\evidence\scans\trivy-fs-final-2.txt:171:file_path="root/.cache/trivy/policy/content/policies/cloud/policies/aws/ec2/specify_ami_owners.rego" 
    docs\qa\evidence\scans\trivy-fs-final-2.txt:177:file_path="root/.cache/trivy/policy/content/policies/cloud/policies/aws/ec2/specify_ami_owners.rego"
    docs\qa\evidence\scans\trivy-fs-final-2.txt:179:file_path="root/.cache/trivy/policy/content/policies/cloud/policies/aws/ec2/specify_ami_owners.rego" 
    docs\qa\evidence\scans\trivy-fs-final-2.txt:185:file_path="infrastructure/terraform/environments/dev/secrets.tf" 
    docs\qa\evidence\scans\trivy-fs-final-2.txt:189:file_path="infrastructure/terraform/environments/dev"
    docs\qa\evidence\scans\trivy-fs-final-2.txt:191:file_path="infrastructure/terraform/environments/dev/secrets.tf" 
    docs\qa\evidence\scans\trivy-fs-final-2.txt:198:file_path="root/.cache/trivy/policy/content/policies/cloud/policies/aws/ec2/specify_ami_owners.rego" 
    docs\qa\evidence\scans\trivy-fs-final-2.txt:204:file_path="root/.cache/trivy/policy/content/policies/cloud/policies/aws/ec2/specify_ami_owners.rego"
    docs\qa\evidence\scans\trivy-fs-final-2.txt:206:file_path="root/.cache/trivy/policy/content/policies/cloud/policies/aws/ec2/specify_ami_owners.rego" 
