# Current UI screenshots — Step 3h

Captured from the local **production build** on `http://127.0.0.1:4320/` at `2026-11-30T13:56:24.701Z` (see `manifest.json`). The API health endpoint returned `UP` during capture. These are viewport screenshots, not full-page exports.

## Capture contract

| Item | Value |
| --- | --- |
| Viewports | `1440x900`, `820x1180`, `390x844` (exact PNG dimensions verified) |
| Themes | `dark`, `light` |
| Routes | `/`, `/platform`, `/architecture`, `/recovery`, `/catalog` |
| Motion | `cr-motion=off` and reduced-motion emulation for deterministic paint |
| Automation | `apps/web/scripts/capture-ui-screenshots.mjs` (`npm run capture:screenshots` in `apps/web`) |
| Browser | Playwright-managed Chromium, `deviceScaleFactor: 1` |
| No new dependency | Uses the already-installed `@playwright/test` |

Reproduce locally:

```bash
cd apps/web
npm run build
npx vite preview --host 127.0.0.1 --port 4320
npm run capture:screenshots
```

## Honesty notes

- Diagrams are in-repo SVG/CSS labelled **Illustrative simulation** or **Sample data** on screen; no stock or generated raster art is used. No `ASSET_BRIEFS.md` is needed because no raster asset was required.
- PostgreSQL is the current source of truth. MongoDB is shown only as a planned, gated migration on `/platform` and `/architecture`.
- Recovery copy remains explicitly unmeasured for RTO/RPO; local/hosted restore drills are labelled as drills, not availability guarantees.
- Checkout/payment is not represented here as a real charge. This index covers only the five informational and catalog routes.
- These screenshots are local evidence. They do not claim hosted CI, cloud deployment, or runtime Nginx header parity.

## Index

### Dark

| Viewport | Home | Platform | Architecture | Recovery | Catalog |
| --- | --- | --- | --- | --- | --- |
| `1440x900` | `dark-desktop-1440x900-home.png` | `dark-desktop-1440x900-platform.png` | `dark-desktop-1440x900-architecture.png` | `dark-desktop-1440x900-recovery.png` | `dark-desktop-1440x900-catalog.png` |
| `820x1180` | `dark-tablet-820x1180-home.png` | `dark-tablet-820x1180-platform.png` | `dark-tablet-820x1180-architecture.png` | `dark-tablet-820x1180-recovery.png` | `dark-tablet-820x1180-catalog.png` |
| `390x844` | `dark-mobile-390x844-home.png` | `dark-mobile-390x844-platform.png` | `dark-mobile-390x844-architecture.png` | `dark-mobile-390x844-recovery.png` | `dark-mobile-390x844-catalog.png` |

### Light

| Viewport | Home | Platform | Architecture | Recovery | Catalog |
| --- | --- | --- | --- | --- | --- |
| `1440x900` | `light-desktop-1440x900-home.png` | `light-desktop-1440x900-platform.png` | `light-desktop-1440x900-architecture.png` | `light-desktop-1440x900-recovery.png` | `light-desktop-1440x900-catalog.png` |
| `820x1180` | `light-tablet-820x1180-home.png` | `light-tablet-820x1180-platform.png` | `light-tablet-820x1180-architecture.png` | `light-tablet-820x1180-recovery.png` | `light-tablet-820x1180-catalog.png` |
| `390x844` | `light-mobile-390x844-home.png` | `light-mobile-390x844-platform.png` | `light-mobile-390x844-architecture.png` | `light-mobile-390x844-recovery.png` | `light-mobile-390x844-catalog.png` |

`manifest.json` contains the machine-readable list of the original 30 informational-route captures with route, theme, viewport size and relative file path; the Step 6 flow captures are appended below and to the same manifest.

## Additional flow screenshots (Step 6)

Captured from the production Nginx container `cloudresilience-web:flowshots` at `http://127.0.0.1:5174/` on 2026-11-30T17:24:06.672Z using `apps/web/scripts/capture-flow-screenshots.mjs`. See `flow-manifest.json` and `capture-flow.log` for the machine-readable list and raw runner output. These are viewport screenshots, not full-page exports.

- Customer routes use a disposable user registered through the real UI in the isolated `cr-e2e-baseline_postgres-data` TEST database. The random password existed only in the capture process and was never written to the repository, logs, screenshots or evidence.
- Admin routes use a mocked ADMIN session because the codebase has no admin-creation UI or API path. This is explicitly labelled as mocked rather than claimed as a real admin flow.
- Motion was disabled and exact viewport dimensions were set for deterministic paint.

### Real customer UI (disposable TEST-DB user registered and signed in through the UI)

| Theme | Viewport | `catalog` | `product-detail` | `cart` | `checkout` | `orders` |
| --- | --- | --- | --- | --- | --- | --- |
| `dark` | `desktop-1440x900` | `flow-dark-desktop-1440x900-catalog.png` | `flow-dark-desktop-1440x900-product-detail.png` | `flow-dark-desktop-1440x900-cart.png` | `flow-dark-desktop-1440x900-checkout.png` | `flow-dark-desktop-1440x900-orders.png` |
| `dark` | `tablet-820x1180` | `flow-dark-tablet-820x1180-catalog.png` | `flow-dark-tablet-820x1180-product-detail.png` | `flow-dark-tablet-820x1180-cart.png` | `flow-dark-tablet-820x1180-checkout.png` | `flow-dark-tablet-820x1180-orders.png` |
| `dark` | `mobile-390x844` | `flow-dark-mobile-390x844-catalog.png` | `flow-dark-mobile-390x844-product-detail.png` | `flow-dark-mobile-390x844-cart.png` | `flow-dark-mobile-390x844-checkout.png` | `flow-dark-mobile-390x844-orders.png` |
| `light` | `desktop-1440x900` | `flow-light-desktop-1440x900-catalog.png` | `flow-light-desktop-1440x900-product-detail.png` | `flow-light-desktop-1440x900-cart.png` | `flow-light-desktop-1440x900-checkout.png` | `flow-light-desktop-1440x900-orders.png` |
| `light` | `tablet-820x1180` | `flow-light-tablet-820x1180-catalog.png` | `flow-light-tablet-820x1180-product-detail.png` | `flow-light-tablet-820x1180-cart.png` | `flow-light-tablet-820x1180-checkout.png` | `flow-light-tablet-820x1180-orders.png` |
| `light` | `mobile-390x844` | `flow-light-mobile-390x844-catalog.png` | `flow-light-mobile-390x844-product-detail.png` | `flow-light-mobile-390x844-cart.png` | `flow-light-mobile-390x844-checkout.png` | `flow-light-mobile-390x844-orders.png` |

### Guest routes

| Theme | Viewport | `login` | `registration` |
| --- | --- | --- | --- |
| `dark` | `desktop-1440x900` | `flow-dark-desktop-1440x900-login.png` | `flow-dark-desktop-1440x900-registration.png` |
| `dark` | `tablet-820x1180` | `flow-dark-tablet-820x1180-login.png` | `flow-dark-tablet-820x1180-registration.png` |
| `dark` | `mobile-390x844` | `flow-dark-mobile-390x844-login.png` | `flow-dark-mobile-390x844-registration.png` |
| `light` | `desktop-1440x900` | `flow-light-desktop-1440x900-login.png` | `flow-light-desktop-1440x900-registration.png` |
| `light` | `tablet-820x1180` | `flow-light-tablet-820x1180-login.png` | `flow-light-tablet-820x1180-registration.png` |
| `light` | `mobile-390x844` | `flow-light-mobile-390x844-login.png` | `flow-light-mobile-390x844-registration.png` |

### Mocked ADMIN session (no admin-creation code path exists)

| Theme | Viewport | `admin` | `admin-catalog` | `admin-orders` |
| --- | --- | --- | --- | --- |
| `dark` | `desktop-1440x900` | `flow-dark-desktop-1440x900-admin.png` | `flow-dark-desktop-1440x900-admin-catalog.png` | `flow-dark-desktop-1440x900-admin-orders.png` |
| `dark` | `tablet-820x1180` | `flow-dark-tablet-820x1180-admin.png` | `flow-dark-tablet-820x1180-admin-catalog.png` | `flow-dark-tablet-820x1180-admin-orders.png` |
| `dark` | `mobile-390x844` | `flow-dark-mobile-390x844-admin.png` | `flow-dark-mobile-390x844-admin-catalog.png` | `flow-dark-mobile-390x844-admin-orders.png` |
| `light` | `desktop-1440x900` | `flow-light-desktop-1440x900-admin.png` | `flow-light-desktop-1440x900-admin-catalog.png` | `flow-light-desktop-1440x900-admin-orders.png` |
| `light` | `tablet-820x1180` | `flow-light-tablet-820x1180-admin.png` | `flow-light-tablet-820x1180-admin-catalog.png` | `flow-light-tablet-820x1180-admin-orders.png` |
| `light` | `mobile-390x844` | `flow-light-mobile-390x844-admin.png` | `flow-light-mobile-390x844-admin-catalog.png` | `flow-light-mobile-390x844-admin-orders.png` |

The original 30 informational-route captures remain in `manifest.json`; the combined manifest now lists 90 captures.
