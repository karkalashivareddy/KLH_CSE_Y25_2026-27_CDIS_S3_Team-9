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

`manifest.json` contains the machine-readable list of all 30 captures with route, theme, viewport size and relative file path.
