# Frontend Redesign Specification — CloudResilience

Version: 1.0  
Branch: `feat/frontend-redesign`  
Status: Specification complete; implementation and local verification complete. 58 of 63 requirements are `Pass`; 5 remain `Blocked locally / CI required` for Docker-backed E2E, Nginx headers, Firefox/WebKit, manual zoom/reflow, and stable Lighthouse/INP evidence.  
Companions: `docs/qa/BASELINE.md`, `docs/qa/TRACEABILITY.md`, `docs/qa/BACKEND_ISSUES.md`, `docs/ui-redesign/AUDIT.md`.

---

## 1. Goal, audience and success metric

**Goal.** Replace the current foundation-level React UI with a premium, animated, accessible “Resilience Control Room” experience that explains the CloudResilience platform truthfully and lets an evaluator complete a simulated shopper journey without breaking existing routes, auth guards or API contracts.

**Audience.** Recruiters, course evaluators and prospective demo customers who need to understand secure commerce, event-driven architecture, recovery evidence and the project’s honest boundaries in under five minutes.

**Success metric.** Every route passes the automated gates in `BASELINE.md` and the sweeps in section 5; every requirement in `TRACEABILITY.md` is `Pass`; Lighthouse mobile/desktop meets Perf ≥ 90, A11y ≥ 95, BP ≥ 95, SEO ≥ 95; axe reports zero WCAG 2.2 A/AA violations in both themes; and no screen claims cloud deployment, real payments or measured RTO/RPO.

**Local verification outcome.** All Docker-free gates passed: 97 unit tests, 140 Chromium sweep cases, 22 mocked guard cases, 54/54 contrast pairs, strict CSP source/dist scan, 96283-byte gzip initial JS, exact dependency pins, and 0 audit vulnerabilities. Lighthouse diagnostics were captured but are `BLOCKED locally / CI required` as a final gate because local LCP was unstable above 2500 ms and INP has no lab interaction trace. Docker-backed full-stack E2E, Nginx header parity, Firefox/WebKit, and manual 200/400% zoom review remain `BLOCKED locally / CI required`. No blocked check is reported as a pass.

---

## 2. Page map

Existing routes are preserved. Two showcase routes and one designed fallback are added.

| Route | Purpose | Sections in order | Content source | Exact data needed |
|---|---|---|---|---|
| `/` | Landing / conversion hub | sticky header → hero (H1, CTA, resilience map, ECG line, aurora/grid/noise) → tech marquee → capability bento grid → architecture diagram + failure drill → pinned order story → verified stats → observability preview (labelled) → CI/status timeline → team → final CTA → footer | README, `docs/assets/*.svg`, `docs/10-deployment/API_ENDPOINTS.md`, validation matrix, team table | `GET /api/v1/health` only; all other content static and sourced |
| `/platform` | Deep-dive showcase | sticky scrollspy nav → architecture → event flow → recovery/drills → observability → security posture → cost-conscious design → CTA | architecture/security/observability/FinOps docs | no live data; diagrams are in-repo SVG |
| `/architecture` | Existing info route, restyled | header → title → architecture summary → planned-capability notice → footer | `docs/03-architecture/SYSTEM_ARCHITECTURE.md` | static |
| `/recovery` | Existing info route, restyled | header → title → recovery summary → demonstrated vs open list → footer | README, `FINAL_RECOVERY_SUMMARY.md` | static |
| `/catalog` | Product discovery | header strip → sticky search/filter bar → skeleton/grid → cards → empty/error states → pagination | `GET /api/v1/categories`, `GET /api/v1/products` | `page`, `size`, `q`, `categoryId`, `sort=name`, `direction=asc`; URL-synced |
| `/products/:id` | Product detail | breadcrumb → image/gallery → title/price/stock → quantity → Add to cart → description → related placeholder | `GET /api/v1/products/:id` | product fields from api.ts `Product`; guard empty id |
| `/cart` | Cart review (CUSTOMER) | header → line items → availability warnings → summary → clear → checkout CTA | `GET /api/v1/cart`, PATCH/DELETE item, DELETE items | full `Cart` contract; quantity commit on blur/Enter |
| `/checkout` | Simulated checkout (CUSTOMER) | header → stepper → review → simulated-payment notice → totals → Place order → success/failure states | `POST /api/v1/checkout` | CSRF header + `Idempotency-Key`; one key per attempt |
| `/orders` | Order history (CUSTOMER) | header → filters/pagination → order cards → empty/error states | `GET /api/v1/orders` | `Page<Order>` |
| `/orders/:id` | Order detail (CUSTOMER) | header → status timeline → items → totals → cancel form | `GET /api/v1/orders/:id`, `POST .../cancel` | real `history` only |
| `/admin/catalog` | Admin catalog (ADMIN) | header → categories → products → inventory panel → forms/dialogs | admin endpoints in API doc | categories, products, inventory, movements |
| `/admin/orders` | Admin orders (ADMIN) | header → summary cards → filters → table/cards → status dialog | `GET /api/v1/admin/orders`, `/summary`, PATCH status | `OrderSummary`, `Page<Order>` |
| `/admin/orders/:id` | Admin order detail (ADMIN) | header → status timeline → items → audit history | `GET /api/v1/admin/orders/:id` | `Order` |
| `/login` | Sign in | split brand panel → form → notice/error | `GET /api/v1/auth/csrf`, `POST /api/v1/auth/login` | safe return path incl. search/hash |
| `/register` | Create customer | split brand panel → form → notice/error | `POST /api/v1/auth/register` | 12–72 char password, autocomplete |
| `/account` | Account summary | header → profile card → roles → session note | `GET /api/v1/auth/me` via context | `User` |
| `/admin` | Backend authorization check (ADMIN) | header → check card → scope notice | `GET /api/v1/admin/access-check` | authorization string |
| `*` | 404 | header → illustrated 404 → suggested links → footer | static | none |
| `/__design` | Dev-only gallery (non-production) | tokens/type/effects/primitives/states | local components only | none; excluded from production build |

---

## 3. Requirements

Each requirement is testable and traced in `TRACEABILITY.md`.

### Functional

- **REQ-001** All 17 audited routes and their existing auth/role guards remain reachable with unchanged behaviour; no API path or verb changes.
- **REQ-002** `/platform` is implemented as a lazy-loaded showcase route and linked from the header, landing page and footer.
- **REQ-003** Unknown URLs render a designed 404 with one `h1`, a link home and a link to `/catalog`; they do not silently redirect.
- **REQ-004** The error boundary renders a designed page with a stable error ID, a Retry/Reload action and no raw stack trace.
- **REQ-005** A 401 during a protected session shows “Your session has ended. Sign in again.” and preserves a sanitized same-origin return path including search and hash.
- **REQ-006** A browser offline event shows a dismissible offline banner; returning online hides it and offers Retry on the current view.
- **REQ-007** Catalog implements loading, empty, error+retry, partial, success and offline states; `q`, `categoryId` and `page` are URL-synced and restored on back/forward.
- **REQ-008** Product detail implements loading, not-found, error+retry, success and add-to-cart pending states; an empty `:id` never issues a request.
- **REQ-009** Cart commits quantity changes on blur/Enter only, announces the new count politely, and implements empty, error+retry, success and offline states.
- **REQ-010** Checkout generates one `Idempotency-Key` per attempt, blocks double submit in the handler, rotates the key for a corrected retry, and implements all states plus a visible “Simulated payment: no real charge” notice.
- **REQ-011** Order history and detail implement loading, empty, error+retry, not-found, success and offline states; cancellation requires confirmation and shows the real status history only.
- **REQ-012** Admin catalog forms validate before submit, disable while pending, use accessible dialogs for destructive actions, and show stock/movement data in responsive tables.
- **REQ-013** Admin orders has an explicit loading state, summary cards, filters in the URL, status transition dialogs, and a card layout below 768 px.
- **REQ-014** Auth forms have inline errors linked with `aria-describedby`, hints, autocomplete, `inputmode` where relevant, show-password toggles, disabled-while-submitting and double-submit protection.
- **REQ-015** Account and admin check pages state that client role checks are UX only and the backend is authoritative.
- **REQ-016** Architecture and recovery pages distinguish implemented Phase 1–8 capability from in-progress Phase 9–10 work and from unmeasured RTO/RPO.
- **REQ-017** Header search submits to `/catalog?q=…`, is labelled, and preserves catalog filter state.
- **REQ-018** Mobile navigation is a focus-trapped drawer with visible labels, Escape to close and focus restoration.
- **REQ-019** The cart badge announces count changes through a polite live region within 1 second of a successful add.
- **REQ-020** Toasts use `aria-live="polite"`, auto-dismiss after 5 seconds, pause on hover/focus and expose a Close button.
- **REQ-021** A back-to-top button appears after 1.5 viewports, is keyboard reachable and does not overlap sticky UI.
- **REQ-022** The footer contains the honest status line: phases 1–8 implemented, 9–10 in progress, no cloud deployment, simulated payments and unmeasured RTO/RPO.

### Visual and content

- **REQ-023** Design tokens use the specified dark values `--bg-void #070B12`, `--bg-base #0A0F1A`, `--surface-1 #0F1626`, `--surface-2 #141C30`, `--surface-3 #1B2540`, `--border #243049`, `--text #E8EEF9`, `--text-2 #A3B1CC`, `--primary #2DD4BF`, `--secondary #4F8CFF`, `--violet #8B7CFF`, `--success #34D399`, `--warning #F5B544`, `--danger #FF5C7A`, with matching light-theme values. `--text-3` is lightened from the draft `#7C8BAA` to `#8795B4` because the draft value failed 4.5:1 on `--surface-3`; hue is unchanged and `scripts/check-contrast.mjs` now reports 54/54 passing pairs.
- **REQ-024** Dark is the default theme; light and system options persist in `localStorage` under `cr-theme` and apply before first paint via `/theme-init.js`.
- **REQ-025** Space Grotesk Variable, Inter Variable and JetBrains Mono Variable are self-hosted via `@fontsource-variable/*`; no external font/script/style/image host appears in the network trace.
- **REQ-026** Layout uses a 1200 px marketing container / 1360 px dashboard container, 12-column grid, bento cards, sticky glass header, aurora/grid/noise hero and hairline section transitions.
- **REQ-027** Landing contains every section in the page map in DOM order, with one primary CTA labelled “Shop the demo”.
- **REQ-028** Platform contains every deep-dive section in the page map and a working scrollspy.
- **REQ-029** All architecture, failure-drill and order-story visuals are in-repo SVG/CSS with a visible or screen-reader text alternative.
- **REQ-030** Missing or broken product images render a deterministic local SVG placeholder with meaningful alt text; no broken-image icon appears.
- **REQ-031** Favicon SVG/PNG, `manifest.webmanifest`, both `theme-color` values, canonical, Open Graph and Twitter tags, and a 1200×630 static OG image exist and are same-origin.
- **REQ-032** `/__design` exposes tokens, type scale, effects and every primitive state in development and is excluded from production builds.

### Motion and effects

- **REQ-033** Motion tokens live in `src/motion/tokens.ts` and CSS variables; durations are 0.15/0.25/0.45/0.9 s with documented easings and springs.
- **REQ-034** Motion handles route, reveal, stagger, hover, state and count-up animation eligibility with `MotionConfig reducedMotion="user"` and `useInView`; visual transitions are CSS classes/keyframes because the locked CSP `style-src 'self'` forbids inline styles emitted by animated `style` props.
- **REQ-035** GSAP + ScrollTrigger is used only for the desktop pinned “Life of an order” story and is created inside `useGSAP`/`gsap.matchMedia()` with full cleanup.
- **REQ-036** Lenis is used only on `/` and `/platform`, never on shop/cart/checkout/auth/orders/admin; touch momentum remains native.
- **REQ-037** The in-page “Pause animations” control sets `data-motion="off"` and `cr-motion=off`; with OS reduced motion or this control on, no infinite animations run and no content remains at `opacity: 0`.
- **REQ-038** After 20 route changes, `ScrollTrigger.getAll().length` and `document.getAnimations().length` return to baseline; StrictMode causes no duplicate listeners or animations.
- **REQ-039** The effects library implements aurora, grid, noise, glass, spotlight, gradient border, tilt, magnetic button, glow pulse, shimmer, text reveal, image reveal, count-up, marquee, cursor glow, scroll progress and parallax with documented fallbacks.
- **REQ-040** A 2 px scroll-progress line appears on `/` and `/platform` only. It updates an SVG `stroke-dashoffset` attribute rather than an inline CSS transform, preserving the locked CSP.
- **REQ-041** Count-up stats use only numbers present in repo evidence and show the final value immediately when motion is off.
- **REQ-042** Every illustrative visual carries a visible “Illustrative simulation” or “Sample data” label; no fake testimonials, metrics, cloud telemetry or payment branding.

### Accessibility

- **REQ-043** Every route has a skip link, exactly one `h1`, one `main`, and `header`/`nav`/`main`/`footer` landmarks in the correct hierarchy.
- **REQ-044** Every interactive element has an accessible name, a visible `:focus-visible` indicator, and a tested mouse/touch/keyboard result.
- **REQ-045** Axe WCAG 2.2 A/AA reports zero violations on every tested route at every breakpoint in both themes.
- **REQ-046** Every form field has a persistent label, hint where needed, inline error linked by `aria-describedby`, and correct `autocomplete`/`inputmode`.
- **REQ-047** Every image has explicit dimensions and meaningful alt or `alt=""`; below-the-fold images are lazy; only the LCP image is eager.
- **REQ-048** Dynamic status, cart count, toasts and errors use appropriate live regions and do not rely on colour alone.
- **REQ-049** No horizontal overflow or clipped/overlapping text from 320 px to 2560 px; tap targets are at least 44 px.
- **REQ-050** Content is readable and operable at 200% zoom and 400% reflow, with forced-colors and text-spacing overrides applied.

### Security, quality and performance

- **REQ-051** Nginx CSP directives remain unchanged; no inline script/style, CDN, `eval`, `new Function`, unsafe redirect or external request appears in source or production trace.
- **REQ-052** No token, secret or session ID is stored in web storage; redirects accept only same-origin relative paths; external links use `rel="noopener noreferrer"`.
- **REQ-053** API responses are validated with runtime type guards at the boundary; malformed JSON produces a scoped error state, not a full crash.
- **REQ-054** Zero console errors, console warnings, page errors, uncaught exceptions or CSP violations in dev and production, excluding intentionally mocked error tests.
- **REQ-055** Every added dependency is pinned to an exact stable version at least 14 days old, documented in `docs/ui-redesign/DEPENDENCIES.md` with licence and purpose.
- **REQ-056** Initial route JS is ≤ 180 kB gzipped; marketing and admin code are lazy chunks.
- **REQ-057** Lighthouse mobile and desktop: Perf ≥ 90, A11y ≥ 95, BP ≥ 95, SEO ≥ 95, LCP < 2.5 s, CLS < 0.1, INP < 200 ms on `/`, `/platform`, `/catalog`, product detail, `/cart` and `/checkout`.
- **REQ-058** Every route has a unique title, description, canonical and OG/Twitter tags; `lang="en"` is present.
- **REQ-059** Route-level code splitting via `React.lazy`/dynamic `import()` is implemented; no single bundle contains all pages.
- **REQ-060** `scripts/check-contrast.mjs` verifies AA text pairs and ≥ 3:1 UI/icon pairs in both themes and exits non-zero on failure.
- **REQ-061** Playwright sweeps run in Chromium, Firefox and WebKit for console/request problems, overflow, axe, links, keyboard, reduced motion and resilience mocks.
- **REQ-062** Evidence (screenshots, Lighthouse JSON, axe output, test logs) is saved under `docs/qa/evidence/`.
- **REQ-063** `TRACEABILITY.md` has no empty cells and every requirement is `Pass` before handoff.

---

## 4. State matrix

“Partial” means stale-but-usable data remains visible with a non-blocking refresh indicator.

| Component | Loading | Empty | Error | Partial | Success | Offline | Unauthorized | Not found | Proof |
|---|---|---|---|---|---|---|---|---|---|
| Overview health | `Checking local API…` (existing text preserved) | n/a | API-down card with Retry | n/a | Health status from API | Offline banner + Retry | n/a | n/a | `App.test.tsx`, resilience E2E |
| Catalog | reserved-height skeleton grid | `No products found` + clear filters | `Products could not be loaded. Please retry.` + Retry | stale grid + refreshing badge | paginated grid | offline banner + Retry | n/a | n/a | `catalog.test.tsx`, sweep |
| Product detail | skeleton image/title | n/a | scoped error + Retry | n/a | product view | offline banner | n/a | `Product not found` | new component test |
| Cart | existing shimmer skeleton | `Your cart is empty` + Shop CTA | `Cart unavailable` + Retry | previous cart + pending row | line items + summary | offline banner | redirect + session notice | n/a | `cart.test.tsx` |
| Checkout | review skeleton | `Nothing to check out` only when cart is truly empty | friendly failure + New attempt + Retry | cart totals with pending indicator | success order summary + copy order number | offline banner | redirect + session notice | n/a | `orders.test.tsx`, checkout E2E |
| Order history/detail | skeleton cards/timeline | `No orders yet` | `Orders unavailable` + Retry | stale list + refresh | real history only | offline banner | redirect + session notice | `Order not found` | component tests |
| Admin catalog | skeleton forms/table | `No products` / `No categories` | scoped error + Retry | stale table + refreshing | CRUD feedback toast | offline banner | redirect/access denied | n/a | new admin test |
| Admin orders | explicit skeleton + summary placeholders | `No orders match these filters.` only after load | `Orders unavailable` + Retry | stale table + refreshing | summary + table | offline banner | redirect/access denied | n/a | new admin test |
| Auth forms | button text `Signing in…` / `Creating account…` | n/a | inline + banner error | n/a | redirect + notice | offline banner | n/a | n/a | `auth-flow.test.tsx` |
| Account/admin check | `Verifying current account…` / `Checking backend authorization…` | n/a | scope error + Retry | n/a | profile / authorization result | offline banner | session notice | n/a | existing + new tests |

---

## 5. Responsive matrix

| Width | Layout rule |
|---|---|
| 320 px | Single column; icon rail drawer closed; container padding 16 px; H1 ≤ 2.1 rem; tables become cards; all tap targets ≥ 44 px; no horizontal scroll. |
| 390 px | Single column with 16–20 px gutters; hero art below copy; cards full width; bottom sticky CTA does not cover content. |
| 768 px | Two-column bento/cards where safe; header drawer still active; admin tables become cards; catalog filters collapse. |
| 1024 px | Sidebar 224 px; dashboards use 2 columns; scrollspy appears on `/platform`; pinned order story enabled from 900 px. |
| 1280 px | Marketing container 1200 px; dashboard container 1360 px max; 12-column grid; hero H1 up to ~4.5 rem. |
| 1536 px | Container centred; larger side gutters; background grid extends full bleed. |
| 1920 px | Container centred; no stretching of text beyond 68ch; optional wider dashboard tables. |
| 2560 px | Same max widths; no horizontal overflow; decorative art scales but never drives layout. |

Additional: `scroll-padding-top` 5rem for anchors; `100dvh` for full-height panels; `overscroll-behavior: contain` in overlays.

---

## 6. Content inventory

All copy is sourced; anything not in the repo is labelled illustrative. Existing test-visible strings are preserved exactly.

| Location | String | Source / status |
|---|---|---|
| `/` H1 | “Build resilience by design.” | existing `App.tsx`; word-reveal treatment only |
| `/` eyebrow | “ENGINEERING WORKSPACE” | existing `App.tsx` |
| `/` health | `Checking local API…`, `API is not reachable`, `Health endpoint: {status}` | existing `App.tsx` — tests depend on these |
| `/` honesty | “Real application connectivity only; no cloud telemetry is shown.” | existing `App.tsx` |
| `/` footer | “CloudResilience · Team 9” | existing `App.tsx` |
| `/` status line | “Phases 1–8 implemented. Phases 9–10 in progress. No AWS resources deployed. Payments are simulated. RTO/RPO not measured.” | README status section |
| `/platform` | Section headings Architecture, Event flow, Recovery drills, Observability, Security posture, Cost-conscious design | derived from docs listed in page map |
| Illustrative visuals | “Illustrative simulation” / “Sample data” | required label for any non-live visual |
| Catalog | “Explore products”, “Live catalog data from the CloudResilience API.”, “No products found”, “Products could not be loaded. Please retry.” | existing `catalog.tsx` / E2E |
| Catalog stock | “{n} available”, “Out of stock” | existing `catalog.tsx` |
| Cart | “Cart”, “Your cart is empty”, “Availability and price will be checked again at checkout. Adding items does not reserve stock.” | existing `cart.tsx` |
| Cart error | “Cart unavailable”, “Retry” | existing `cart.test.tsx` |
| Checkout | “Review and place order”, “Place order”, “Simulated payment: no real charge.”, “Your cart has not been ordered.” | existing `orders.tsx` / E2E / honesty rule |
| Checkout insufficient stock | “Insufficient available inventory” | E2E assertion |
| Orders | “Order details”, “Payment succeeded” | E2E assertions |
| Auth | “Account created. Sign in to continue.”, “Email or password was not accepted.”, “Signing in…”, “Creating account…” | existing tests |
| Auth notice | “Your session has ended. Sign in again.” | new; sourced from 401 behaviour in docs |
| Guards | “Checking your session”, “Verifying current account…”, “Access denied” | existing tests/UI |
| Admin | “This display follows the API authorization response; frontend routing is not an access-control boundary.” | existing `App.tsx` |
| 404 | “Page not found”, “Return home”, “Browse the catalog” | new; no invented claim |
| Error boundary | “Something went wrong”, “Reload workspace” | existing test strings preserved |
| Team | Karkala Shiva Reddy, Harivikash Katta, Kari Prudhi Sai with roles from README | README team table |
| Icons | lucide-react named icons only | dependency licence ISC |
| Images | API `image_url` or deterministic local SVG placeholder | no stock photos |

**Flagged unverified / illustrative:** all architecture animations, packet flows, failure-drill scenarios, observability previews and order-story visuals are illustrative simulations, not live telemetry.

---

## 7. Risk register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Font files load late and shift layout | Medium | High | `font-display: swap`, explicit `size-adjust` fallback, reserved hero dimensions, no hidden LCP |
| Lenis/ScrollTrigger conflicts with router or StrictMode | High | High | Scope Lenis to `/` and `/platform`; `useGSAP` cleanup; 20-route-change leak test |
| Async races from rapid filters/navigation | High | High | `AbortController`, active flags, ignore stale responses, debounce search |
| Cart double-submit / stale quantity | High | High | Commit-on-blur, in-flight refs, one PATCH per committed value, sequence guard |
| Checkout idempotency replay after failure | High | High | One key per attempt; explicit new-attempt control; never reuse after corrected lines |
| Auth expiry causes protected-content flash | Medium | High | Session-check state preserved; no protected render until `loading=false`; notice + safe return path |
| Dark theme contrast regressions | Medium | High | Exact token values, contrast script, axe in both themes |
| CSP blocks new asset/script | Medium | High | Same-origin `/theme-init.js`, no inline scripts, Nginx header assertion in CI |
| Bundle budget exceeded by animation libs | High | Medium | Lazy-load GSAP/Lenis chunks; Motion only where needed; build budget assertion |
| E2E cannot run locally without Docker | Certain | Medium | Record BLOCKED, keep mocks and unit coverage, provide exact owner command |
| Baseline copy-based E2E selectors break during redesign | High | Medium | Preserve exact strings; add stable `data-testid` hooks for new tests without removing existing hooks |
| Browser differences (`color-mix`, `backdrop-filter`, `animation-timeline`) | Medium | Medium | Progressive enhancement with solid fallbacks; cross-browser Playwright project |

---

## 8. Assumptions and open questions

1. The branch `feat/frontend-redesign` satisfies the prompt’s `feat/{page-name}` requirement.
2. Tailwind is **not** adopted; the audit found a substantial plain-CSS system. `tailwind-merge` is intentionally omitted.
3. The exact dark token values in the creative prompt override the earlier draft palette in `docs/ui-redesign/AUDIT.md`.
4. `/__design` must be excluded from production; implement with `import.meta.env.DEV` gating and verify in the built bundle.
5. No raster assets were supplied; all new illustrations are in-repo SVG/CSS. The optional `sharp` pipeline is not installed unless raw images are supplied.
6. Verified numbers may come only from README/validation matrix: phases 1–8, 3/3 browser journeys, 6 CI gates, 0 cloud deployments, 1 recovery drill. Any other numeric visual is labelled “Sample data”.
7. Docker daemon is unavailable locally. CSP/Nginx/ZAP and full-stack E2E are `BLOCKED locally / CI required`, never claimed as local PASS.
8. No backend or API contract change is permitted; `BACKEND_ISSUES.md` records documentation inconsistencies and design constraints.
9. Existing local edit to `docs/09-testing/FINAL_VALIDATION_MATRIX.md` remains uncommitted and untouched.
10. Owner approval is required before merging or pushing this branch to `main`.
