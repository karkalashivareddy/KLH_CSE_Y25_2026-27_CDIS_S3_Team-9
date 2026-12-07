# AURORA Signature storefront redesign checkpoint

Date: 2026-12-04. This is a current local implementation checkpoint, not a release-complete claim.

## Current implementation

- The React/Vite storefront retains its PostgreSQL-backed API integration, existing authentication/session flow, cart logic, and route architecture.
- The homepage now uses the complete live category list, an API-backed sample catalog collection, three editorial discovery panels, an architecture bridge, and a newly generated responsive hero image.
- Search supports `/` and Ctrl/Cmd+K to open a keyboard-managed catalog palette. Product cards have a local wishlist toggle.
- AURORA styling includes forest, brass, sage, cream, and copper surfaces; scroll-tone atmosphere; reduced-motion handling; product-type studio illustrations; distinct login and registration artwork; reveal transitions; and a responsive signature footer.
- Local generated product imagery is assigned per explicit SKU. Product-type SVG artwork is used for unmapped items rather than an empty broken-image box.
- Pages include the storefront, catalog, product detail, cart/checkout/order routes, account/admin views, and `/platform`, `/architecture`, `/recovery` engineering routes.
- The new hero campaign is original generated editorial imagery with responsive local WebP derivatives; it does not use an external runtime asset host.

## Read-only catalog inventory

See `docs/assets/product-image-inventory.json`, `docs/assets/IMAGE_CREDITS.md`, and `docs/reports/STOREFRONT_DATA_REVIEW.md`. The snapshot was fetched from the existing public catalog API; no database writes or checkout operations were performed. It reports 304 products across 13 categories and 64 derived name types. Only 23 SKUs currently resolve through the explicit local image map (3 licensed type photos, 16 generated concept photos, and 4 older demo assets); 281 still use type-aware SVG concept artwork. Photographic coverage is NOT COMPLETE.

## Motion and accessibility

The current storefront includes one-time scroll reveals, page scroll-tone changes, hover image scale, department-card image motion, footer reveal, and auth-card entrance motion. Reduced-motion styles disable or simplify these. The complete specified introduction, pinned story band, command-palette focus trap, cart drawer fly-to-cart, product gallery zoom/swipe, and full motion-evidence suite are NOT COMPLETE.

## Verification snapshot

Previously executed against this worktree: unit tests 109/109; lint; typecheck; production build; bundle budget; contrast 54/54; CSP; dependency pin and traceability/evidence checks; mocked browser suite 82 passed/3 expected mobile-only skips; responsive sweep 20/20. Local route checks returned HTTP 200. These historical/current-run details are also recorded in `docs/implementation/MASTER_EXECUTION_TRACKER.md`; they should be rerun after further code changes.

Lighthouse is NOT PASSING the requested mobile targets: the latest local run had mobile performance scores 76–89 and LCP 2.6–4.9 seconds on tested routes. Desktop measurable thresholds passed. INP was not measurable in the local lab. Do not interpret this checkpoint as meeting the performance budget.

## Current blockers and next work

1. Add reviewed, type-specific media for the 281 unmapped catalog records; visually audit a SKU contact sheet before publishing the coverage claim.
2. Complete the cart drawer, product image gallery, recently-viewed behavior, and remaining requested page interactions.
3. Complete all requested scroll-story/motion elements and capture visual/motion evidence at each viewport.
4. Optimize mobile LCP with measured production traces and rerun Lighthouse without changing thresholds.
5. Run updated visual smoke screenshots and full Chromium/Firefox/WebKit suite after edits.

No commit, push, deployment, backend edit, database mutation, or CI workflow edit was performed in this checkpoint.

## Living Canvas continuation, 2026-12-04

Applied a read-only catalog audit and updated the SKU media manifest. The live public API still reports 304 products and 13 categories. 23 SKUs have local media mappings (3 licensed product-type photos, 16 original generated concept photos, 4 legacy demo concepts); 281 products still render type-aware SVG studio artwork. The 23-item contact sheet was visually reviewed for product-type relevance and has zero exact duplicate file-hash groups. It is not proof of exact variant accuracy; perceptual duplicate analysis and all-SKU photographic coverage remain open. No pricing or catalog records were changed.

The desktop catalog now opens filters at wide viewports, uses a four-column product grid at 1440px, and keeps 4:5 media frames; small screens use two columns without horizontal overflow. The homepage’s live featured products now use a keyboard-operable scroll-snap rail. Product-card hover scale was confirmed in Chromium. Product details now show live related items and provide an enlarged-image dialog with focus return and Escape-to-close. The dialog is rendered in a body portal to avoid transformed-route fixed-position clipping. Scroll atmosphere changes by observed editorial section; reveal effects no longer hide content when a scroll intersection is missed.

Current verification in this continuation: `npm.cmd run lint` passed; `npm.cmd run typecheck` passed before the final portal adjustment; `npm.cmd run build` passed before that adjustment; contrast check passed 54/54; focused catalog/media tests passed 14/14 before the final portal selector correction. One full Vitest run reported 108 passed and four failures (three auth-flow assertions/timeouts and one overview timeout); the registration and overview cases pass when run independently, while the protected-account redirect still needs a stable isolated rerun. The portal adjustment needs a fresh full build and test rerun. Live Chromium verified rail scroll, product-image hover transform, product-image zoom, Escape close, four related cards and no page errors. Responsive sweep measured no horizontal overflow from 320px through 1920px. Fresh evidence: `docs/implementation/evidence/aurora/review/home-featured-viewport-latest.png`, `product-detail-gallery-latest.png`, `product-detail-zoom-latest.png`, and `docs/implementation/evidence/aurora/living-canvas/mapped-product-media-contact-sheet.png`.

Lighthouse was not rerun. Its previously reported mobile performance/LCP failure remains unresolved. This continuation did not exercise checkout or mutate PostgreSQL, customer records, Docker volumes, CI or git history. Do not mark storefront media, performance or full frontend regression acceptance complete.

## Verification correction - 2026-12-04

The controlled full unit run `npm.cmd test -- --maxWorkers=4` passed 112/112 tests across 33 files (98.37 seconds). This supersedes the earlier note about four timeouts from a parallel run. The current source also passed lint, typecheck, production build, contrast (54/54), CSP and bundle checks. The live URL returned HTTP 200. Chromium verified the featured product rail, hover transform, product image zoom and Escape close, related products and responsive overflow checks from 320px to 1920px.

This does not close the media or performance gates: only 23/304 products have explicit local image mappings and 281 still use SVG concept artwork; perceptual duplicate review and all-SKU photographic coverage remain incomplete. The latest reported mobile Lighthouse result remains below target (performance 76-89, LCP 2.6-4.9s); Lighthouse was not rerun in this continuation. Full cross-browser E2E was not rerun. No checkout or database mutation was performed, and no commit or push was made.
## Stale local Docker frontend correction - 2026-12-04

The browser-visible difference was partly explained by a stale image: the `cloudresilience-web-1` container had been created at 04:42 UTC, before the current frontend build. Rebuilt the web image and recreated only that service (`docker compose build web`; `docker compose up -d --no-deps web`). The container is healthy; served JS/CSS SHA-256 values match the local `apps/web/dist` build. No volumes, API service, database, or other containers were changed.

Address routing on this machine is unusual: `http://127.0.0.1:5173/` is the Vite dev server with hot updates; `http://localhost:5173/` resolves to Docker Nginx. Both return HTTP 200. Use the first for live source edits, or hard-refresh the second for the rebuilt Docker version. There is no service worker registered. A separate visual gap remains: 281/304 products still use concept artwork instead of individually mapped product photography. Orphan MongoDB containers were reported by Compose and left untouched.