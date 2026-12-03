# Current release status

Local implementation checkpoint on main at base cace6456f2d3fd7aa9fcd02bb2aabec5477d77ea plus uncommitted changes. PostgreSQL stores commerce records, Redis manages sessions and RabbitMQ delivers order events. Payments are simulated.

The 22 targeted order and event integration tests passed after Docker Desktop started. The frontend production build passed. Workspace navigation and new catalog filters await integrated browser checks. Current release security scans, Lighthouse measurements and populated recovery times are outstanding.

Start the local app with `docker compose up --build` from the repository root and visit http://localhost:5173. Current work, commands and verification gaps are recorded in [the execution tracker](implementation/MASTER_EXECUTION_TRACKER.md).

The catalog checkpoint adds verified PostgreSQL price/stock filtering and server-side admin pagination through a 201-product fixture. Five browser projects passed the font and asset test. Two browser projects verified the filter request contract with a mocked API. The current production build passed. See the latest tracker entry for test boundaries and remaining release work.

## 2026-12-03 local storefront update

The local Compose storefront and API were rebuilt. The public catalog now contains 304 published fictional demo products across 13 active categories. scripts/seed-full-demo-catalog.sql is rerunnable and preserves existing records and inventory. Generated product artwork is illustrative SVG, not photography. Browser screenshots and validation are in docs/implementation/evidence/aurora/live. Verified homepage zero overflow at 390, 768 and 1440 px and product images on desktop. Core commerce, security, operational, and recovery acceptance remains partial and is not represented as release complete. Root: http://localhost:5173. Engineering: http://localhost:5173/engineering. Admin: http://localhost:5173/admin.

## Storefront verification — 2026-12-03

The frontend at http://localhost:5173 was rebuilt and returned HTTP 200. Typecheck, lint, 107 frontend tests, production build, one focused Chromium interaction test, and backend Maven verification (80 tests) passed. Product-specific photos are currently mapped to only four SKUs; remaining catalog entries use unique product-type concept artwork. This is not complete photographic coverage. Details and screenshot locations are in implementation/MASTER_EXECUTION_TRACKER.md.
