# CloudResilience — End-to-End Project Status Report

**Report date:** 2026-12-06  
**Release decision:** **NOT READY — do not merge or push this working tree yet.**  
**Branch / base:** `main`, local `HEAD` `9202fa8`; changes remain uncommitted.  
**Authoritative local storefront:** <http://127.0.0.1:5179/>  
**Data safety:** live commerce verification used isolated synthetic data. The primary customer database at V10 was not migrated or mutated.

This report distinguishes verified behavior, owner-confirmed visual review, recorded-but-not-current results, and open release gates. It does not treat a previous test run as a fresh pass after later code changes.

## 1. Executive summary

The current local implementation contains a substantially redesigned AURORA Signature storefront, a 304-item catalog, customer account and cart improvements, an isolated V15 release-candidate backend, product media mapped to all catalog SKUs, updated documentation, and browser/unit/integration evidence.

The owner reviewed the refreshed contact sheet and confirmed the imagery matches the listed products. Media is still classified honestly: **193 generated fictional-product visualizations, 82 licensed representative product-type photographs, and 29 generated concept photographs**. These are not all manufacturer photographs. Owner review confirms product-type match for the contact-sheet snapshot; provenance and licensing remain separate checks.

The release is **not ready** because the latest Lighthouse runs fail performance and layout-stability thresholds, the latest CSS split has only focused browser regression (not the complete matrix), approved commerce and resilience requirements remain unverified/incomplete, remote CI has not been run on a candidate commit, and the working tree has not been curated or committed.

## 2. Runtime and data environment

| Item | Current evidence |
|---|---|
| Storefront | `http://127.0.0.1:5179/` returned HTTP 200 during report preparation. |
| Frontend/API proxy | `http://127.0.0.1:5179/api/v1/health` returned HTTP 200. |
| Catalog | Isolated V15 candidate reported 304 products across 13 categories in the latest full-catalog check. |
| Candidate database | PostgreSQL database `cloudresilience_rc`, isolated from primary demo/customer data. |
| Schema | V15 on the isolated candidate; primary database remains at V10. |
| Dependencies | Candidate uses PostgreSQL, Redis, RabbitMQ, Spring Boot and the transactional outbox. Prior health checks reported the candidate dependencies healthy. |
| Direct actuator URL | `:18083/actuator/health` returned 404; the supported proxied `/api/v1/health` endpoint returned 200. Do not infer health from the unsupported actuator path. |
| Preview identity | `:5179` serves the rebuilt production preview. Other historical development/preview ports may serve different builds; use this URL for current visual review. |

The primary database was not migrated to V15. The migration path was exercised in disposable/Testcontainers environments; production/demo migration remains a separately controlled operation.

## 3. Product catalog and imagery

### Catalog coverage

- Inventory snapshot: **304 products**, **13 categories**.
- Current product media manifest resolves all **304 SKUs**.
- Latest contact-sheet build reported **304 entries** and **zero byte-identical duplicate groups**.
- Owner visual review: all displayed images were confirmed to match the listed merchandise in the exact sheet snapshot.

### Media classification

| Classification | Count | Interpretation |
|---|---:|---|
| Generated fictional-product visualization | 193 | Original generated visualization for fictional catalog merchandise; not a photo of an existing manufactured CloudResilience product. |
| Licensed representative product-type photo | 82 | Licensed representative image of the product type; source/provenance is recorded in the media inventory. |
| Generated concept photo | 29 | Generated concept image; classified separately from product photography. |
| **Total mapped** | **304** | Every current inventory SKU has a resolved image entry. |

Primary review asset: [304-SKU contact sheet](../implementation/evidence/aurora/living-canvas/mapped-product-media-contact-sheet.png). SHA-256: `BFB600996C7DBF773AA52E72759FC3965B88DF3858D53825E21E240ACFD3336A`.

Image implementation is under `apps/web/public/images/products/` and uses the authoritative manifest [mappedProductMedia.json](../../apps/web/src/assets/mappedProductMedia.json) with the shared resolver [merchandiseImage.ts](../../apps/web/src/lib/merchandiseImage.ts). The media inventory is [product-image-inventory.json](../assets/product-image-inventory.json); source and license notes are in [IMAGE_CREDITS.md](../assets/IMAGE_CREDITS.md).

**Media limitations:** exact-duplicate detection is not semantic verification; the owner has now provided semantic match approval for this sheet, but this report does not claim the 304 items are manufacturer photos. Generated and representative classifications must remain visible and must not be described as exact brand-manufactured goods. Licensing/provenance audit and product-level gallery completeness remain distinct from the primary-image match review.

## 4. Storefront and customer-facing experience

Implemented areas visible in the current source/build include:

- AURORA Signature forest, ivory, sage and brass design system.
- Responsive home campaign and merchandising discovery.
- Shared storefront navigation, department disclosure/mega-menu patterns, search suggestions and account menu.
- Catalog filtering, sorting, pagination and URL-driven state.
- Shared SKU media across product cards, detail pages, search, cart, wishlist, compare, and order displays where those components have image data.
- Product detail views, galleries/zoom behavior, comparison and recently viewed utilities.
- Login, registration, account overview, addresses, account security and notifications.
- Guest cart persistence/merge behavior and authenticated cart operations.
- Simulated payment checkout and persisted order summary/detail flows for verified isolated journeys.
- Reduced-motion handling, keyboard focus, responsive layouts, CSP and local asset checks.

This is a project/course demo, not an externally deployed commercial retailer. Payments are simulated. Do not infer real payment processing, carrier integrations, commercial guarantees, or operational service levels.

## 5. Backend, persistence, security, and resilience

The verified architecture is a Spring Boot modular backend with PostgreSQL as authoritative commerce persistence, Redis-backed sessions, RabbitMQ event delivery, and a transactional outbox. The implementation preserves the existing PostgreSQL, Redis, RabbitMQ, authentication, CSRF and authorization boundaries.

Verified isolated workflows include account creation/login, profile/address changes, server-persisted wishlist, simulated checkout/order persistence, notification read state, guest-cart persistence/merge, insufficient-stock rejection, password recovery, single-use reset rejection, password change, session invalidation, and reauthentication. Synthetic customer/order data was confined to the isolated candidate/test databases.

Resilience evidence is incomplete. Full interruption/recovery testing for Redis and RabbitMQ, outbox replay/deduplication under broker interruption, populated database restoration, and formal measured RTO/RPO are not closed. No external cloud deployment or regional failover is claimed.

## 6. Test and quality evidence

| Check | Latest recorded result | Scope / qualification |
|---|---|---|
| Vitest | 123/123 passed | Latest complete run preceded the final admin-style CSS split. |
| Full Playwright | 142 passed, 28 expected skips, 0 failed (170 total) | Chromium, Firefox, WebKit; run preceded CSS split. Skips were gated isolated live-API journeys and compact-only cases; separate live suites were run. |
| Focused production-preview Playwright | 14/14 passed | Chromium desktop/mobile; run after CSS split, covering links/assets, navigation/account presentation, keyboard/focus and reduced motion. |
| Live shopper integration | 20/20 passed | Isolated V15 full-catalog candidate; includes cart merge, registration, profile/address, wishlist, simulated checkout, persisted order details/summary, notification read and insufficient-stock rejection. Pre-CSS split. |
| Live recovery/security | 10/10 passed | Isolated V15 and local mail sink, serially across Chromium/Firefox/WebKit desktop/mobile; verifies recovery, single-use reset, credential change, session invalidation and reauthentication. Pre-CSS split. |
| Backend Maven | 87/87 passed | Isolated/Testcontainers verification; no backend source changed in the subsequent CSS-only performance work. |
| Lint, typecheck, production build | Passed after CSS split | Local checks; this does not substitute for a full browser regression. |
| Contrast | 54/54 passed | Latest recorded complete scan preceded the CSS split. |
| CSP source scan | 1,522 files passed | After CSS split. |
| Bundle budget | Passed | After CSS split; initial-route JS was reported around 148.3 KB gzip against 184.32 KB. |
| `git diff --check` | Passed | Only Git line-ending normalization warnings were printed. |
| Remote GitHub CI | Not verified on this candidate | No candidate commit exists; historical workflow failures are not considered fixed remotely. |

Evidence references: [current release status](../CURRENT_RELEASE_STATUS.md), [execution tracker](../implementation/MASTER_EXECUTION_TRACKER.md), and [QA evidence](../qa/evidence/).

## 7. Performance results and gate

The established gates are mobile Lighthouse performance **at least 90**, LCP **below 2,500 ms**, and CLS **at most 0.1** under the repository's verification conditions.

The earlier 2026-12-06 four-route run recorded mobile scores of 90/100/92/91 for home/catalog/cart/checkout, but LCP was **3,162 / 910 / 2,946 / 3,463 ms** respectively. Home, cart and checkout failed the LCP gate.

After the customer-entry CSS split, a six-route Lighthouse run produced unstable failures (mobile scores 44–60, desktop 52–85) with large CLS on several routes. A single-route rerun recorded homepage mobile performance 44 and LCP **4,750 ms**. During that rerun, system CPU load was 58% and about 7.9 seconds of Lighthouse's 9.8 seconds of total blocking time were attributed as unattributed work. Direct browser instrumentation on the same preview observed the hero's mobile LCP near **308 ms** and negligible CLS. These observations conflict; the environment may be affecting Lighthouse, but the failed recorded gate cannot be dismissed.

The latest Lighthouse evidence is in [CSS split, six-route run](../qa/evidence/phase-d/lighthouse-20261206-css-split/) and [single-route rerun](../qa/evidence/phase-d/lighthouse-20261206-single-route/). INP was not measured by the local Lighthouse runner. **Performance acceptance remains open.** A controlled low-contention run and an explanation for simulated render delay/CLS are required.

## 8. Remaining release blockers

1. **Performance:** pass the agreed mobile LCP/performance/CLS thresholds on all gated routes using reproducible conditions; distinguish system contention from application work.
2. **Regression:** rerun the full Chromium/Firefox/WebKit suite against the current CSS-split production build; 14 focused tests are not a replacement for the complete matrix.
3. **Commerce scope:** the tracker still lists guest checkout, complete variants/inventory, promotions, delivery, returns/partial returns/refunds/restocking, verified-purchase reviews, support workflows, collections/signature shopping features, and remaining administrative operations as incomplete or unverified. Reconcile each against the master spec before release.
4. **Resilience:** finish isolated Redis/RabbitMQ interruption, outbox retry/deduplication, populated restore, and measured recovery evidence.
5. **Media provenance:** retain owner-accepted image matches and complete any outstanding per-source license/provenance or gallery checks; do not misclassify generated/representative media.
6. **Repository hygiene:** review the 282 changed/untracked entries, generated evidence and assets; ensure only intended files are included and no secrets/private customer data enter release artifacts.
7. **Remote CI:** run workflows on the exact release candidate commit and fix any failures. Current local success is not remote CI evidence.
8. **Release:** no changes have been committed or pushed. Keep the candidate uncommitted until the mandatory gates pass; then use the already authorized release direction only after reviewing the exact staging/commit set.

## 9. Repository state and changes

- Branch: `main`.
- Local `HEAD`: `9202fa8` (the working tree contains later uncommitted work).
- `git status --short`: **283 entries** at report time (includes this report and the owner-review status updates).
- Diff summary: **162 tracked files changed**, approximately **38,618 insertions and 25,153 deletions**, plus untracked files/assets/evidence. This is a broad tree and needs deliberate release curation.
- `git diff --check`: no whitespace errors; Git reports CRLF/LF normalization warnings for Windows working-copy files.
- No commit or push was performed.

## 10. Immediate next steps

1. Run full Playwright on the exact current production build and preserve cross-browser results.
2. Re-run Lighthouse under the same controlled host/CI conditions used for release; inspect raw trace attribution for shared startup/layout work.
3. Close remaining mandatory commerce and isolated recovery requirements from the execution tracker.
4. Audit source/license records and gallery coverage without changing owner-confirmed image identities.
5. Curate the 282-entry worktree, run the complete final regression, and verify remote CI on the authorized release candidate.

## 11. Reference documents

- [Master project specification](../implementation/CLOUDRESILIENCE_MASTER_SPECIFICATION.md)
- [Master execution tracker](../implementation/MASTER_EXECUTION_TRACKER.md)
- [Current release status](../CURRENT_RELEASE_STATUS.md)
- [Product image inventory](../assets/product-image-inventory.json)
- [Image credits and provenance](../assets/IMAGE_CREDITS.md)
- [Mapped media manifest](../../apps/web/src/assets/mappedProductMedia.json)
- [Storefront data review](STOREFRONT_DATA_REVIEW.md)

