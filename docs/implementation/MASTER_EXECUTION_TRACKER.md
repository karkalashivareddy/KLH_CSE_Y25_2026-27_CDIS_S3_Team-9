# Master execution tracker

Checkpoint 2026-12-03. Main, base cace6456f2d3fd7aa9fcd02bb2aabec5477d77ea, initially clean. This tracker was absent. Results below describe local uncommitted changes.

| ID | Priority | Status | Change, evidence and acceptance still required |
|---|---|---|---|
| CHECKOUT-01 | P1 | VERIFIED | CheckoutRequest requires a nested shipping address. CheckoutService rejects omission before preparing a transaction. OrderIntegrationTest verifies HTTP 400 and zero new orders or idempotency rows. Existing historical rows require no migration. |
| EVENTS-01 | P1 | VERIFIED | Updated order and event test fixtures to include real shipping fields. OrderIntegrationTest (11), EventDrivenIntegrationTest (7), OutboxLeaseIntegrationTest (4) passed in dedicated Testcontainers with zero skips. |
| STORE-01 | P1 | PARTIAL | AppShell, MobileNav, Footer and nav-items now scope navigation by workspace and omit engineering phase banners on commerce pages. Shared header, admin chrome, mobile layout and visual acceptance still require review. |
| SEARCH-01 | P1 | IMPLEMENTED | CatalogController, api.ts and catalog.tsx include price bounds and availability in URL, count and result queries. Frontend production build passed. Verify combined filters, invalid bounds, reserved stock, page counts and browser history on isolated data. |
| CI-01 | P1 | PARTIAL | Reproduce historical WebKit warning and font checks, GSAP teardown and mobile Lighthouse on this working tree. Hosted CI status unverified. |
| ADMIN-01 | P1 | PARTIAL | Replace admin LIMIT 200 with bounded paging and matching management UI. Verify with 201 products. |
| ACCOUNT-01 | P1 | PARTIAL | Persist owner-scoped reusable addresses and test default changes, concurrent edits and immutable order snapshots. |
| OPS-01 | P1 | PARTIAL | Existing outbox tests passed. Isolated broker, Redis, API interruption and populated restore measurements remain open. |
| EXTRA-01 | P3 | DEFERRED | Wishlist, reviews, promotions and returns follow verified core lifecycle. |
| RELEASE-01 | P1 | PARTIAL | Full regression, current browser matrix, accessibility, security, performance and recovery evidence pending. |

## Reproduce the checkpoint

From apps/api run `.\mvnw.cmd -o -B '-DrunIntegrationTests=true' '-Dtest=OrderIntegrationTest,EventDrivenIntegrationTest,OutboxLeaseIntegrationTest' test`. Docker Desktop must be running. The initial run skipped all 22 tests when Docker was offline. The repeat executed all 22. Local output is in target/checkout-verification.log. From apps/web run `npm.cmd run build`.

Resume with a catalog integration test for combined price and available-stock predicates, then run affected browser tests and complete administrative pagination. Preserve these uncommitted changes.

## Catalog and browser checkpoint, 2026-12-03

- SEARCH-01 VERIFIED at the API boundary. CatalogFilterIntegrationTest exercises both price boundaries, category, search, reserved stock, sorting, pagination, counts, empty results and invalid range against isolated PostgreSQL. Chromium desktop and mobile WebKit passed the filter submission, URL, reset and back-navigation test using the mocked API.
- ADMIN-01 IMPLEMENTED. The admin endpoint now shares parameterized catalog queries and returns page metadata. The admin screen submits search and status filters and navigates server pages. The 201-product integration fixture reaches page eleven and verifies its count. CatalogFilterIntegrationTest ran 2 tests with zero failures or skips after both changes. Live authenticated admin browser workflow remains open.
- CI-01 PARTIAL. Reproduced mobile WebKit font check failure, added missing local font-face declarations and verified actual font loads in the asset test. All five configured browser projects passed. Catalog, useLenis and Overview unit suites passed 17 tests. After response validation was updated, catalog and API suites passed 15 tests. These runs overlap. Production build passed.
- Next: reproduce the mobile stock-warning workflow and measure Lighthouse against the current build. Address book, full storefront redesign, security regression, dependency interruptions and populated restore remain open.

## AURORA storefront checkpoint

Replaced the customer workspace sidebar with a shopping header, account and bag links, real category links and order-history access. Added forest and ivory store tokens, champagne CTA accent, responsive original AI-generated WebP editorial photography, keyboard focus styles and reduced-motion-aware image reveal. Engineering and administration retain their navigation. Catalog filters use a native expandable panel. Saved addresses still require a backend API.

Production build passed. Chromium decoded the hero and measured no homepage horizontal overflow at 320, 375, 390, 768, 1024, 1440 and 1920 pixels. Desktop and mobile screenshots are under evidence/aurora. These are frontend preview checks. Live checkout, admin, WebKit warning and Lighthouse acceptance remain outstanding.

Live storefront checkpoint on main at cace645 plus working changes. Rebuilt and restarted only the project web and API containers. Applied the additive development catalog seed (four products). Updated the method-security reflection test for current endpoint signatures. Chromium verified live registration, login, merchandise browsing, account, cart addition and quantity change, and checkout form. Seven page/viewport screenshots plus tablet home are in evidence/aurora/live. Homepage overflow was zero at 390, 768 and 1440. Catalog and Lenis targeted suites passed 13 tests. Payment submission, authorized admin, mobile WebKit warning and Lighthouse remain unverified in this batch.

## Specification and fixture isolation checkpoint, 2026-12-03

Created docs/implementation/CLOUDRESILIENCE_MASTER_SPECIFICATION.md with approved complete release scope and AGENTS.md pointer. Identified E2E fixture seeding in CI against the regular Compose database. CI now uses a dedicated cloudresilience-e2e project/database and its seed SQL refuses other databases and no longer resets fixture inventory. Archived only the known legacy E2E product by stable ID/SKU in the local database, deactivated its category when empty, and preserved identifiers, stock, and historical references. scripts/Test-DemoCatalogIsolation.ps1 passed against live API: 4 published products, 2 departments, fixture absent from category/search/detail. Runtime is healthy, web/API 5173/8080. Existing public catalogue data remains the four development seed products. Full 300-item catalog, fixture CI run, broader commerce scope, admin/live payment and resilience verification remain incomplete.

## Demo catalog and corrected runtime checkpoint, 2026-12-03

Added an idempotent local full-catalog seed, 300 distinct fictional demo products across 12 generated departments, a media manifest, and one original SKU-specific SVG illustration per generated product. Existing four seed products remain intact. Applied seed to the existing PostgreSQL database without deleting data. Live API returns 304 products across 13 active categories (including existing categories). Rerunning seed returned zero product/category/inventory inserts. Browser showed root storefront and zero horizontal overflow at 390/768/1440. All 12 visible desktop product images loaded; mobile images were rechecked after entering viewport. Fresh evidence: evidence/aurora/live/final-home-{390,768,1440}.png. Web/API/PostgreSQL are healthy at localhost ports 5173/8080.

The 300-item seed is supplemental, fictional generated artwork rather than product photography. Variants, address book, full lifecycle, production-quality per-product photos, fixture-isolated CI execution, authenticated administration, checkout submission, Lighthouse, security and recovery gates remain incomplete. Main is uncommitted at cace645 with prior user changes preserved.

## Retail layout and motion pass, 2026-12-03

Applied product-list hierarchy from Baymard product-list guidance: stable 4-column desktop grid, 3-column tablet, 2-column mobile, aligned image ratios, flex-aligned card pricing, tighter product description, smaller in-stock checkbox, forest search/filter CTAs. Added two photographic department editorial tiles, local responsive optimized Unsplash images and source provenance. Refined the generated per-SKU vector product art with better contrast and richer silhouettes. Added restrained card entrance, image hover zoom, button press, editorial image transitions, hero and header movement, with reduced-motion override. Used Apple Store product-first department navigation and Flipkart's prominent search/cart/category structure as references. Built frontend and restarted its container. Live Playwright verified 304-result catalog, all first-page images load, two editorial images load, forest filter CTA rgb(22,61,49), zero browser errors. Fresh screenshot evidence/aurora/live/retail-catalog-latest.png. Image-generation tool unavailable in this session. Product-specific catalog art remains SVG illustration, not photography, so photography coverage and visual assets remain partial. Other mandatory commerce and resilience release gates remain incomplete.

## Screenshot-led catalog and account polish, 2026-12-03

Responded to user screenshots. Category pages now show breadcrumb and active department heading, hide repetitive synthetic description text in product tiles, and only use photographic assets for matching product types (tech/workspace peripherals, headphones, travel pouch/tote); SKU artwork remains for unmatched products. Reworked sign-in and registration shared shell into editorial photo + focused form panel, with mobile stacked layout and no implementation jargon. Verified in live Chromium at 1440px catalog/login and 390px login: zero horizontal overflow, all visible images decoded, zero JS errors. Frontend production build passed, Docker web rebuilt. Fresh screenshots: evidence/aurora/live/catalog-final.png, login-final.png, login-final-390.png. Research reference patterns: Apple Store department-led product discovery, Flipkart prominent search/cart/category access, Baymard product listings and checkout. Catalog still has some illustrative per-SKU art; photography does not cover every product. Full release scope remains open.

## Storefront polish and final verification — 2026-12-03

Added scroll-reactive Aurora background tone, pointer-follow product-card highlight, logo hover motion, scroll reveals, distinct login/registration imagery, product overview facts, and corrected product-detail artwork sizing. Four licensed product-type photographs are assigned to four distinct SKUs; the same downloaded photo is not reused. The rest of the demo catalog still uses per-product-type SVG concept art, not product photography, so all-SKU photographic coverage is NOT COMPLETE.

Verified: `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test -- --run` (32 files, 107 passed), `npm.cmd run build`; `.\\mvnw.cmd -o -B '-DrunIntegrationTests=true' verify` (80 tests, 0 failures/errors/skips); `npx.cmd playwright test e2e/storefront-polish.spec.ts --project=chromium-desktop` (1 passed). Rebuilt only the Compose `web` service. `http://127.0.0.1:5173/` returned HTTP 200. Browser review covered homepage, catalog, product detail, login, search, mega menu, scrolling, reduced motion, and 320–1920px responsive widths; no horizontal overflow or browser page errors. Current captures: `docs/implementation/evidence/aurora/review/`. Full all-SKU photography, performance measurement, full commerce/admin E2E, and broader security/recovery gates remain open. PostgreSQL data and named volumes were not changed by this pass.
