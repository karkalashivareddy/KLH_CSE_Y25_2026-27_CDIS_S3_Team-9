# Frontend Redesign — Phase 0 Audit

Branch: `feat/frontend-redesign`  
Scope: `apps/web` (read-only recon)  
Baseline commit: `main` at `55cf960` plus the pre-existing local edit to `docs/09-testing/FINAL_VALIDATION_MATRIX.md` (not part of this work)  
Status: **Open** — no application code changed in Phase 0.

---

## 1. Executive summary

CloudResilience’s web app is a functional but visually and technically foundation-level React 19 SPA. It is committed to **plain hand-written CSS** in a single minified `src/styles.css` (19,042 B, 12 physical lines). It has no token layer, no dark mode, no self-hosted fonts, no `prefers-reduced-motion` handling, no route-level code splitting and no reusable design-system primitives. Production JS is **310.29 kB raw / 93.75 kB gzip**, CSS **18.90 kB / 4.93 kB gzip**.

The strongest existing qualities are strict TypeScript, correct same-origin/HttpOnly session handling, a careful server-authoritative auth/guard flow, honest product copy, 21 passing Vitest tests and a CSP that is already strict enough for the redesign. The main risks are data-fetching races, missing pending/error/retry states, cart/checkout double-submit hazards, weak accessibility semantics, brittle copy-based tests, and the fact that the full-stack Playwright/CSP gates cannot currently be exercised locally because the Docker daemon is unavailable.

**Styling decision:** keep plain CSS and introduce `src/styles/tokens.css` as the single source of truth via CSS custom properties. Do **not** adopt Tailwind in this redesign. The repo is already committed to a substantial plain-CSS system; a framework migration would add avoidable risk to CSP, tests, bundle size and the course schedule. Tailwind utilities are explicitly not required by the project or CI.

**Honesty constraint:** the UI must continue to state that Phases 1–8 are implemented, Phases 9–10 are in progress, no AWS resources are deployed, payments are simulated, RTO/RPO are unmeasured, and ZAP evidence is passive and run-specific.

---

## 2. Baseline evidence (recorded before edits)

### 2.1 Gate commands — all pass locally

Run from `apps/web`:

```text
npm ci        added 231 packages, audited 232, 0 vulnerabilities
npm run lint  PASS (no output)
npm run typecheck PASS (no output)
npm test      6 files / 21 tests passed in 3.61s
npm run build PASS in 132ms
  dist/index.html                 0.53 kB  gzip 0.31 kB
  dist/assets/index-Da2tWpiK.css 18.90 kB gzip 4.93 kB
  dist/assets/index-BuFKonb-.js 310.29 kB gzip 93.75 kB
```

Full logs: `C:\Users\karka\AppData\Local\Temp\opencode\cloudresilience-ppt\phase0-*.log`.

### 2.2 Browser / Docker constraints

- Playwright `@playwright/test@1.65.1`; Chromium revision `1255` installed at `C:\Users\karka\AppData\Local\ms-playwright\chromium-1255`.
- Lighthouse `13.6.0` available via npm cache; system Chrome at `C:\Program Files\Google\Chrome\Application\chrome.exe`.
- `docker compose config` and all profile variants exit `0`, but `docker info` / `docker ps` fail: Docker daemon pipe is unavailable. Therefore the full-stack Playwright journeys, Nginx header assertions and OWASP ZAP baseline are **BLOCKED locally** and must be re-run in CI or once Docker Desktop is started.
- Port `5173` is occupied by an unrelated Vite process; baseline used `http://127.0.0.1:5174`, where this repo’s Vite dev server serves correctly (no CSP header in dev, as expected).

### 2.3 Lighthouse baseline (dev server, Chrome, mobile emulation)

| Route | Performance | Accessibility | Best Practices | LCP | CLS | TBT |
|---|---:|---:|---:|---:|---:|---:|
| `/` | 81 | 95 | 96 | 0.6 s | 0 | 800 ms |
| `/catalog` | 86 | 96 | 96 | 0.6 s | 0 | 560 ms |
| `/cart` | 67 | 95 | 96 | 29.7 s | 0 | 360 ms |

Failing Best Practices audits on all three routes: `errors-in-console`, `color-contrast`, `label-content-name-mismatch`. Raw JSON: `%TEMP%\opencode\cloudresilience-ppt\lh-before-{home,catalog,cart}.json`.

These are dev-server numbers without the production Nginx/CSP stack; they are a directional baseline only. Production targets remain Perf ≥ 90, A11y ≥ 95, BP ≥ 95, LCP < 2.5 s, CLS < 0.1, INP < 200 ms.

### 2.4 Before screenshots

51 full-page screenshots at 390×844, 820×1180 and 1440×900 for every route are saved in `docs/ui-redesign/screenshots/before/`. The local E2E traces in `apps/web/test-results/` record a prior failure where registration returned `Request failed (502)` because the API was not running; that is environment evidence, not a UI assertion failure.

---

## 3. Inventory

### 3.1 File tree (`apps/web`, excluding `node_modules`)

```text
apps/web/
  .env.example            Dockerfile              eslint.config.js
  index.html              nginx.conf              nginx-unprivileged.conf
  package.json            package-lock.json        playwright.config.ts
  tsconfig.json           tsconfig.app.json        tsconfig.node.json
  vite.config.ts
  dist/                   (prior build output)
  e2e/
    shopper.spec.ts       fixtures/seed-catalog.sql
  src/
    api.ts                api.test.ts              App.tsx
    App.test.tsx          auth.tsx                 auth-context.ts
    auth-flow.test.tsx    cart.tsx                 cart.test.tsx
    catalog.tsx           catalog.test.tsx         orders.tsx
    orders.test.tsx       main.tsx                 styles.css
    test-setup.ts         vite-env.d.ts
  test-results/           (failed local Playwright traces)
```

No `public/`, favicon, manifest, CSS modules, Tailwind/PostCSS config, image assets, font files or chart components exist.

### 3.2 Dependencies

- Runtime: `react 19.3.1`, `react-dom 19.3.1`, `react-router-dom 7.18.5`.
- Dev: `@eslint/js 10.0.1`, `@playwright/test 1.65.1`, `@testing-library/jest-dom 7.0.1`, `@testing-library/react 16.3.3`, `@types/node 26.6.6`, `@types/react 19.3.0`, `@types/react-dom 19.3.0`, `@vitejs/plugin-react 6.3.0`, `eslint 10.14.0`, `eslint-plugin-react-hooks 7.1.1`, `eslint-plugin-react-refresh 0.5.7`, `globals 17.14.0`, `jsdom 31.0.0`, `typescript 6.0.3`, `typescript-eslint 8.72.2`, `vite 8.3.8`, `vitest 5.1.0`.
- `overrides.minimatch = 11.0.1`. No data-fetching, UI, animation, icon, font or chart library.

### 3.3 Route map

| Path | Component | Guard | API calls |
|---|---|---|---|
| `/` | `Overview` (`src/App.tsx:55-70`) | none | `GET /api/v1/health`, 3 s timeout |
| `/architecture` | `InformationPage` (`src/App.tsx:72,157`) | none | static |
| `/recovery` | `InformationPage` (`src/App.tsx:72,158`) | none | static |
| `/catalog` | `CatalogPage` (`src/catalog.tsx:7-26`) | none; add-to-cart role-gated | categories, products, cart add |
| `/products/:id` | `ProductDetailPage` (`src/catalog.tsx:27-36`) | none; add role-gated | product detail, cart add |
| `/cart` | `CartPage` (`src/cart.tsx:46-73`) | `CUSTOMER` | cart read/update/remove/clear |
| `/checkout` | `CheckoutPage` (`src/orders.tsx:77-102`) | `CUSTOMER` | `POST /api/v1/checkout` + CSRF + `Idempotency-Key` |
| `/orders` | `OrderHistoryPage` (`src/orders.tsx:23-38`) | `CUSTOMER` | `GET /api/v1/orders` |
| `/orders/:id` | `OrderDetailPage` (`src/orders.tsx:40-75`) | `CUSTOMER` | order detail, cancel |
| `/admin/catalog` | `AdminCatalogPage` (`src/catalog.tsx:39-56`) | `ADMIN` | admin categories/products/inventory CRUD |
| `/admin/orders` | `AdminOrdersPage` (`src/orders.tsx:104-132`) | `ADMIN` | admin orders + summary + status patch |
| `/admin/orders/:id` | `AdminOrderDetailPage` (`src/orders.tsx:134-141`) | `ADMIN` | admin order detail |
| `/login` | `LoginPage` (`src/App.tsx:78-103`) | none | CSRF + login |
| `/register` | `RegisterPage` (`src/App.tsx:105-131`) | none | CSRF + register |
| `/account` | `AccountPage` (`src/App.tsx:142-146`) | authenticated | auth bootstrap |
| `/admin` | `AdminPage` (`src/App.tsx:148-152`) | `ADMIN` | `/admin/access-check` |
| `*` | `<Navigate to="/" replace>` (`src/App.tsx:172`) | none | none — **no 404** |

Global providers in `src/App.tsx:154-174`: `AuthProvider → CartProvider → ErrorBoundary → Shell → Routes`. `ProtectedRoute` (`src/App.tsx:133-140`) shows a session-check state, then redirects or renders an “Access denied” panel.

### 3.4 Component inventory

No shared primitives exist. Components are page-local in four files:

- `src/App.tsx`: `ErrorBoundary`, `Shell`, `Overview`, `InformationPage`, `AuthLayout`, `LoginPage`, `RegisterPage`, `ProtectedRoute`, `AccountPage`, `AdminPage`, `App`.
- `src/catalog.tsx`: `CatalogPage`, `ProductDetailPage`, private `ProductCard`, `AdminCatalogPage`.
- `src/cart.tsx`: `CartProvider`, `useCart`, `CartPage`.
- `src/orders.tsx`: private `OrderItems`, `OrderCard`, `OrderHistoryPage`, `OrderDetailPage`, `CheckoutPage`, `AdminOrdersPage`, `AdminOrderDetailPage`.
- `src/auth.tsx`: `AuthProvider`; `src/auth-context.ts`: `useAuth`.

Everything needing reuse in the redesign (Button, Input, Field, Card, Badge, Modal, Toast, Skeleton, EmptyState, ErrorState, DataTable, Tabs, ThemeToggle, MotionToggle) must be built.

### 3.5 State and data fetching

- Local `useState` per page; two contexts: `AuthContext` (`{user, loading, login, register, logout}`) and `CartContext` (`{cart, loading, error, refresh, add, update, remove, clear}`).
- `request<T>()` in `src/api.ts:29-46` is a hand-rolled `fetch` wrapper with `credentials: 'same-origin'`. Only `getApiHealth()` uses an abort signal (`AbortSignal.timeout(3000)`, line 83).
- CSRF token is cached in a module variable (`src/api.ts:20`), fetched lazily (`48-51`) and reset only after login/logout (`124`, `130`).
- Cross-component invalidation uses `window` events `cloudresilience:unauthorized` and `cloudresilience:logout`.
- No React Query/SWR/Redux, no normalization, no polling, no optimistic rollback, no runtime response validation.

### 3.6 Styling and typography

- Plain CSS only; `src/styles.css` imported once in `src/main.tsx:5`.
- Hard-coded de-facto palette: blue `#1767d3`/`#255c9e`/`#3476cc`, page `#f7f9fc`, text `#182435`/`#34445a`/`#738195`, borders `#e9edf3`/`#e7ecf3`/`#dce3ec`, success `#187447`/`#20a47d`, warning `#b42318`/`#e7aa44`, surfaces `#fff`/`#eef6ff`/`#fff7e8`.
- `:root` sets only font/color/background/render flags; **no CSS custom-property token system**.
- `DM Sans` and `Manrope` are referenced but never loaded; no `@font-face`, `@import`, `<link>` or local font files.
- Fixed 252 px sidebar; breakpoints at 1000/800/720 px; ≤720 px sidebar collapses to a 58 px icon rail using `font-size:0`.
- One infinite animation: `cart-shimmer 1.5s` with no reduced-motion fallback.
- Focus-visible rules exist only for three auth/nav selectors.

### 3.7 CSP and deployment shell

`apps/web/nginx.conf` sets, with `always`:

```text
Content-Security-Policy: default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self'; img-src 'self' https: data:; font-src 'self' data:; connect-src 'self'
Referrer-Policy: strict-origin-when-cross-origin
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

Implications: external same-origin `theme-init.js` is allowed; inline scripts/styles are blocked; cross-origin scripts/fonts/CDN hosts are blocked. `img-src https:` permits API-supplied HTTPS image URLs. CI asserts the header strings verbatim and runs passive ZAP.

### 3.8 Tests

- 21 Vitest tests across 6 files: `App.test.tsx` (4), `api.test.ts` (4), `auth-flow.test.tsx` (6), `cart.test.tsx` (4), `catalog.test.tsx` (2), `orders.test.tsx` (1).
- All selectors are role/label/text based; there are **no `data-testid` hooks**.
- `e2e/shopper.spec.ts` has 3 journeys; two are skipped unless `E2E_CHECKOUT=1`. CI sets that flag and seeds `e2e/fixtures/seed-catalog.sql`.
- `playwright.config.ts` uses only `devices['Desktop Chrome']`, port 5174, `baseURL http://127.0.0.1:5174`, `reuseExistingServer: !CI`.
- Gaps: no axe, no mobile project, no keyboard journey, no component tests for checkout/admin/detail/Shell, no coverage thresholds, no `data-testid`, brittle copy assertions.

---

## 4. Defect register

Severity: blocker / high / medium / low. All rows are currently **Open**.

| ID | Sev | Area | File:line | Symptom | Root cause | Proposed fix | Test to add |
|---|---|---|---|---|---|---|---|
| D01 | high | Perf | `vite.config.ts:4-8`, `App.tsx:6-8` | 310 kB single JS bundle; admin/catalog code shipped to anonymous users | All routes statically imported | `React.lazy` per route; lazy landing-animation chunk | Build assertion: initial JS ≤ 180 kB gzip; inspect emitted chunks |
| D02 | high | Styling | `styles.css:1` | No tokens, dark mode or reduced-motion support | Hard-coded colors, no `:root` variables | Add `tokens.css` with dark/light tokens and reduced-motion rules | Token contrast script; theme snapshot test |
| D03 | high | Typography | `styles.css:1`; `index.html:1-13` | `DM Sans`/`Manrope` referenced but never loaded | No font files or font-face declarations | Self-host via `@fontsource-variable/*`, preload above-fold files | Network test: fonts from `/assets`, no external host |
| D04 | high | Fetching | `api.ts:29-46` | No cancellation; hung requests leave permanent spinners | Only health uses `AbortSignal` | Add `signal` to all reads; debounce + abort on search/filter/page | Vitest: abort called on unmount and query change |
| D05 | high | StrictMode | `catalog.tsx:16,32`; `orders.tsx:33,55,117,139`; `cart.tsx:22` | Duplicate requests; possible setState after unmount | No `active`/cleanup guards | `let active = true` + `return () => { active = false }` + abort | Vitest strict-mode double-render test counts calls |
| D06 | high | Cart | `cart.tsx:67` | Quantity input PATCHes on every keystroke; out-of-order responses | `onChange` directly calls `update()` | Commit on blur/Enter/debounce; track request sequence | Vitest: typing `12` issues one PATCH |
| D07 | high | Cart | `catalog.tsx:35` | Product-detail add button not pending; repeat clicks add duplicates | No pending state (unlike `ProductCard:37`) | Add pending state/disabled + `aria-busy` | Component test with two rapid clicks |
| D08 | blocker | Checkout | `orders.tsx:81-99` | Idempotency key generated once per mount, never rotated; no in-flight guard inside `submit()` | `useRef` key + only UI `disabled` | Generate per attempt; expose “New attempt” after failure; guard `submitRef` | Vitest: retry after 409 sends new key; double submit sends one POST |
| D09 | high | States | `orders.tsx:104-132` | Admin orders shows “No orders match these filters” before load | No `loading` state | Add skeleton/loading/error/retry | Component test initial paint |
| D10 | high | States | `orders.tsx:78,95` | Checkout shows “Nothing to check out” when cart request failed | `error` from `useCart()` ignored | Distinguish error from empty; add retry | Component test 503 → retry button |
| D11 | medium | States | `catalog.tsx:16,21,33`; `orders.tsx:134-141`; `App.tsx:58-63` | Several error views have no Retry | Error branches omit action | Standard `ErrorState` component | Vitest retry callback per page |
| D12 | high | CSRF | `api.ts:20,48-51` | Concurrent first mutations each fetch CSRF; rotated token never retried | Module cache has no in-flight promise / 403 recovery | Dedupe promise; one-shot 403 refresh-and-retry | Vitest concurrent mutation test |
| D13 | high | Auth | `api.ts:36` → `auth.tsx:11-12` → `App.tsx:137` | 401 redirects with no “session expired” notice | `state.notice` only set for registration | Set notice on unauthorized redirect | Playwright session-expiry journey |
| D14 | medium | Auth | `App.tsx:89,137` | Return path loses query/hash | `state.from = location.pathname` only | Store `pathname + search + hash` and sanitize | Vitest redirect sanitizer test |
| D15 | medium | Auth | `auth.tsx:31-35`; `App.tsx:33-36` | Logout failure leaves stale user; repeated clicks possible | Local state cleared only after success; disabled by wrong flag | Clear local state in `finally`; in-flight logout flag | Vitest logout failure clears user |
| D16 | medium | A11y | `index.html:10-13`, `App.tsx:38-52` | No skip link | Missing markup | Add “Skip to content” link to `<main id="main">` | axe + keyboard test |
| D17 | medium | A11y | `App.tsx:51,68` | `<header>`/`<footer>` nested in `<main>`; wrong landmarks | Layout structure | Move header/footer to shell landmarks | axe landmark assertions |
| D18 | medium | A11y | `App.tsx:154-174` | No focus move on route change | No focus management | Focus `<main tabIndex=-1>`/`<h1>` on navigation | Playwright keyboard journey |
| D19 | medium | A11y | `styles.css:5` only | Most buttons/links lack visible focus ring | Focus rules scoped to three selectors | Global `:focus-visible` token ring | axe + screenshot check |
| D20 | medium | A11y | `catalog.tsx:35,37` | Product images `alt=""`, no `width`/`height`, detail not lazy | Image markup incomplete | Meaningful alt, intrinsic dimensions, lazy loading | axe + CLS check |
| D21 | medium | A11y | `catalog.tsx:35` | `<h2>` used for price | Non-heading content marked as heading | Use `<p class="price font-mono">` | axe heading-order test |
| D22 | medium | A11y | `styles.css:1,2` | 8–11 px muted text likely below 4.5:1 | Hand-picked low-contrast colors | Contrast script over token pairs; raise lightness | Automated contrast gate |
| D23 | medium | UX | `App.tsx:172` | Unknown URLs silently redirect to `/` | Catch-all uses `Navigate` | Designed 404 page | Playwright 404 journey |
| D24 | medium | UX | `index.html:8` | One static title for all routes | No title strategy | Per-route `useDocumentTitle` | Vitest title hook |
| D25 | medium | UX | `api.ts:37-42` | Raw `Request failed (502)` shown to users | Error body cast with no friendly mapping | Error envelope → actionable copy + error ID | Vitest error mapper |
| D26 | medium | UX | `catalog.tsx:35,37` vs `cart.tsx:66,70` | `$25.00 USD` vs `USD 25.00`; hardcoded `$` | No `Intl.NumberFormat` | `formatCurrency(value, currency)` | Unit test for USD formatting |
| D27 | low | UX | `orders.tsx:18,67,72,140` | Locale/timezone-dependent dates | Bare `toLocaleString()` | Deterministic `Intl.DateTimeFormat` with explicit zone | Snapshot test |
| D28 | low | UX | `index.html`, `App.tsx:48,51` | No favicon/manifest; dev-oriented copy in production shell | Assets absent; static copy | Add favicon/manifest/theme-color; rewrite shell copy | axe/BP audit |
| D29 | medium | Security | `nginx.conf:7` | CSP has no `worker-src`/`frame-src` and no reporting; `img-src https:` broad | Minimal policy | Keep header prefix; evaluate additions only with owner approval | Nginx header assertion unchanged |
| D30 | medium | Security | `api.ts:19`, `.env.example` | Cross-origin `VITE_API_BASE_URL` would be blocked by `connect-src 'self'` with no explanation | Build-time origin override | Document constraint / fail fast in dev only | Config test |
| D31 | medium | Types | `api.ts:39,45` | Unchecked JSON casts; shape drift crashes full app | Compile-time `as` only | Runtime schema guards for critical responses | Vitest malformed payload test |
| D32 | low | Types | `App.tsx:86,89,137`; `catalog.tsx:28`; `orders.tsx:41,135` | Unsafe `as` casts and empty-id requests | Route/state types not narrowed | Typed location state + param validation | Type-level + unit tests |
| D33 | medium | Tests | `catalog.test.tsx:14-15` | Missing `cleanup()` — possible cross-test DOM leakage | No global cleanup configured | Enable globals or add `afterEach(cleanup)` | Test run with randomized order |
| D34 | medium | Tests | `shopper.spec.ts:34,53` | Two of three journeys skipped without `E2E_CHECKOUT=1` | Fixture-dependent design | Keep CI flag; add mock-backed local journey | Playwright config assertion |
| D35 | medium | Tests | `playwright.config.ts:12` | Desktop-only; no mobile/a11y/keyboard coverage | Single device project | Add mobile project + axe scan + keyboard journey | New Playwright specs |
| D36 | medium | Motion | `styles.css:11` | Infinite shimmer ignores reduced motion | No media query | Reduced-motion + `data-motion="off"` guard | CSS/unit check |
| D37 | low | UX | `App.tsx:151`, `catalog.tsx:53`, `orders.tsx:120` | `window.confirm`/`window.prompt` for destructive/admin actions | Native dialogs | Accessible `Modal`/`Drawer` with focus trap | Playwright dialog interaction |
| D38 | low | Code | `cart.tsx:39` | `eslint-disable` on `useCart` export | `react-refresh/only-export-components` warning | Split context/hook into `cart-context.ts` | Lint remains green |

---

## 5. Redesign plan

### 5.1 Styling migration

1. Add `src/styles/tokens.css` with all dark/light tokens, radii, spacing, typography and motion custom properties.
2. Add `src/styles/base.css` (reset, focus ring, selection, scrollbar, reduced-motion, Lenis-scoped CSS).
3. Rewrite `src/styles.css` as layered, readable CSS using tokens; preserve existing class names initially so tests and behavior stay stable.
4. If Tailwind is ever adopted later, expose tokens through `@theme inline`; it is **not** used in this redesign.

### 5.2 Information architecture

Keep all 17 existing routes. Add two new showcase routes:

- `/` becomes a premium landing hero while retaining the existing health/status content below it and a link to the catalog.
- `/platform` is a new lazy-loaded “how it works” showcase (architecture diagram, failure drill, order story, capabilities, numbers, observability, gates, status, team).

Replace `*` redirect with a designed 404. Add a root error boundary page with an error ID and reload support.

### 5.3 Components to build

`Button`, `IconButton`, `Card` (+ spotlight), `Badge`/`StatusPill`, `Input`, `Select`, `Textarea`, `Checkbox`, `Field`, `Modal`/`Drawer`, `Toast`, `Skeleton`, `EmptyState`, `ErrorState`, `DataTable`, `Tabs`, `Tooltip`, `Stat`, `Pagination`, `ThemeToggle`, `MotionToggle`, plus a DEV-only `/__design` gallery.

### 5.4 Motion split

- **Motion (`motion/react`)** for route transitions, reveals, stagger, count-up, spotlight, magnetic CTA, scroll progress and component state.
- **GSAP + ScrollTrigger (`useGSAP`, `gsap.matchMedia`)** only for the desktop pinned “Life of an order” story.
- **Lenis (`lenis/react`)** only in the lazy `/` and `/platform` tree; never on shop/cart/checkout/auth/orders/admin.
- Respect `prefers-reduced-motion` and `data-motion="off"` everywhere; pause any loop over 5 s.

### 5.5 Dependency policy

Install pinned, stable, ≥14-day-old versions; record each in `docs/ui-redesign/DEPENDENCIES.md` with purpose, license and bundle impact. Planned: `motion`, `gsap`, `@gsap/react`, `lenis`, `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority`, `@fontsource-variable/inter`, `@fontsource-variable/space-grotesk`, `@fontsource-variable/jetbrains-mono`, `@axe-core/playwright`. Add `recharts` only if a real dashboard needs it. No Tailwind packages.

### 5.6 Phase order and gates

1. Phase 1 — tokens/theme/fonts/primitives; keep gates green per sub-step.
2. Phase 2 — document final IA and shell.
3. Phase 3 — lazy landing + `/platform`.
4. Phase 4 — customer flows with native scroll and light motion.
5. Phase 5 — admin/operator/observability UI.
6. Phase 6 — defect sweep, axe, contrast script, Lighthouse, reduced motion, browser matrix, tests.
7. Phase 7 — docs/handoff.

Each phase ends with `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and a commit. Full Playwright/Nginx/ZAP gates are deferred until Docker is available or CI runs them; this will be recorded, not claimed as PASS.

---

## 6. Open questions and assumptions

1. **Docker daemon unavailable.** Cannot run full-stack Playwright, Nginx CSP assertions or ZAP locally. Assumption: CI remains the authority; Phase 6 records `BLOCKED locally / CI required` rather than PASS.
2. **Existing local doc edit.** `docs/09-testing/FINAL_VALIDATION_MATRIX.md` is modified in the working tree from before this task. It will remain uncommitted on the redesign branch.
3. **Merge policy.** Prompt says do not merge or push to `main` without explicit owner approval. This branch will not be pushed unless asked.
4. **Font license.** `@fontsource-variable/*` packages are OFL-licensed; exact version licenses will be read and recorded in `DEPENDENCIES.md`.
5. **Product images.** There are no local image assets; API-supplied image URLs may be cross-origin HTTPS and are allowed by `img-src https:`. If none are supplied, use CSS/SVG placeholders with explicit dimensions and neutral alt text.
6. **No real data for dashboards.** Any showcase chart must be labelled “Sample data” or “Illustrative simulation”; no invented live metrics.
7. **404 vs redirect.** Replacing `*` redirect with a 404 changes behavior. Tests do not assert the redirect, so it is safe, but it will be called out in the changelog.
8. **Admin convenience dialogs.** Replacing `window.confirm`/`prompt` changes interaction but not API contracts; Playwright admin journeys do not currently exist.
9. **Tailwind.** Explicitly declined; revisit only with owner approval.
10. **CSP changes.** None planned. The external `theme-init.js` must be same-origin under `public/`.

---

## 7. Exit gate for Phase 0

- [x] Branch `feat/frontend-redesign` created.
- [x] All requested documents and all `apps/web` files read.
- [x] Baseline lint/typecheck/test/build recorded and passing.
- [x] Bundle sizes recorded.
- [x] Lighthouse baseline recorded for `/`, `/catalog`, `/cart`.
- [x] 51 before-screenshots saved at 390×844, 820×1180 and 1440×900.
- [x] This audit written before any application-code edit.
- [ ] Full-stack Playwright/Nginx/ZAP baseline — **BLOCKED locally: Docker daemon unavailable**.
