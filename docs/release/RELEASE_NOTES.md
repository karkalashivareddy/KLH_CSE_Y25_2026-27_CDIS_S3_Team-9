# CloudResilience V31 local review candidate

**Classification:** Local review candidate; not release ready. The owner has authorized a commit and push to `release/hardening` for this finalization. This does not authorize merge, tag, external deployment, or publication.

## Candidate access

- Storefront: `http://127.0.0.1:15180/`
- Visual review dashboard: `http://127.0.0.1:15182/`
- Direct isolated API: `http://127.0.0.1:18180/`
- Mailpit: `http://127.0.0.1:18027/`
- Compose project: `cloudresilience-release-20261230`
- Database migration checkpoint: V31
- Latest wrapper-validated web image: `sha256:3dadf623036f35a9c57a71a8c7288c9d4530b46424c3acfba586eb7e38490ce1`
- Wrapper-validated API image: `sha256:48a6f6956d893080346a8c36e33dbe66976685b86a535660c7dce0262191c916`

The release wrapper and isolated database are documented in `Invoke-IsolatedRelease.ps1`. The candidate uses synthetic local data and simulated payments.


## Current candidate status

The latest V31 wrapper-validated pair is web `sha256:3dadf623036f35a9c57a71a8c7288c9d4530b46424c3acfba586eb7e38490ce1` / API `sha256:48a6f6956d893080346a8c36e33dbe66976685b86a535660c7dce0262191c916`. Current working-tree source fingerprint: `ba4760d1dd22b3191f637df8d0d09b897ea50884dbd3de845d4a8dd63543f0dc`. The reconciled 29-area checklist is **5 VERIFIED / 21 PARTIAL / 1 FAILED / 1 BLOCKED / 1 NOT RUN**. This is a local review candidate, not a release acceptance claim.

## Implemented areas

- A React and TypeScript AURORA storefront with catalog, category navigation, populated collections, product details, filters, sorting, pagination, cart, comparison, wishlist, account, and invoice presentation.
- A Spring Boot modular-monolith API with PostgreSQL/Flyway V31, Redis-backed sessions, RabbitMQ, and transactional outbox processing.
- Product variants, persistent product-media administration, accessible product galleries, promotions, checkout, order persistence, fulfillment, tracking, returns, refunds, analytics, audit activity, and customer notifications.
- Eight published collections have persisted memberships and cover SKUs. Current read-only API checks returned product counts 25, 50, 25, 25, 25, 50, 50, and 25.
- The additional-view gallery pilot covers 10 active products. The master specification defines no numeric per-SKU additional-view minimum; full media provenance and live authenticated media-administration acceptance remain open.

Implementation presence does not itself establish acceptance of every workflow.

## Current verification evidence

- Fresh frontend regression passed **237/237** across 62 files in 455.20 seconds; lint, typecheck and production build passed. Contrast passed 58/58, CSP passed, and initial-route JS gzip measured 107,434/184,320 bytes.
- Current 3dad/48a browser matrix: **342 total, 280 passed, 61 skipped, 1 failed, 0 interrupted** across six projects. The single failure is a Firefox desktop page crash during axe evaluation. Focused axe verification passed 30/30. Skips remain unverified or structurally scoped, not passes.
- Current-image Trivy 0.76.2 found zero HIGH/CRITICAL findings for web and API. Current passive ZAP exited 0: 33 URLs, 65 PASS, 0 FAIL, three informational warning types/eight instances. npm audit found zero vulnerabilities. Gitleaks staged-candidate scan and 173-commit history scan found zero leaks; the full working-tree scan timed out after 300 seconds/2.92 GB and remains incomplete.
- The 86-row visual manifest has stale per-entry bindings; its captures are not represented as uniformly current-candidate evidence. Eight collection covers decode and the collection set has 18 index/detail captures.
- Last controlled Lighthouse batch is predecessor web 3c/48a: 36 samples; five mobile routes failed performance and/or LCP budgets. No exact-current 3dad rerun exists. Mobile performance remains a release blocker; navigation-only INP is not measured.
- Isolated PostgreSQL backup/restore matched source and restored snapshots; both independently reported latest successful Flyway version 31. One local drill observed a 66-second restore interval and a 62-second recovery-point-age upper bound; exact RPO was not measured.
- Isolated Redis recovery observed health recovery in 10,894 ms and the first successful authenticated/cart operation in 10,963 ms, with the acknowledged synthetic cart unchanged.
- Isolated RabbitMQ recovery observed the committed synthetic order/outbox reach two processed consumer effects in 15,624 ms, with one order delta and no duplicate business order.

These recovery observations are local single-drill evidence and do not depend on browser captures; no formal RTO/RPO acceptance is claimed.

The architecture proposes DR-001 RTO 4h/RPO 15m, pending stakeholder approval. These single local observations fall below the proposed intervals but are not formal acceptance or production guarantees. Separate test-gated workflows and historical measurements are not combined into a single acceptance claim.

## Open gates and dependencies

- Fresh comparable mobile and desktop Lighthouse acceptance for all required routes.
- Refresh screenshots/manifest and repeat browser verification on the wrapper-validated image pair above.
- Final browser-evidence reconciliation against the frozen candidate fingerprint; the current browser matrices do not close build, performance, security, administration, recovery, or packaging gates.
- The broad working-tree Gitleaks scan is incomplete due its 300-second deadline; staged source and all-ref history scans passed with zero findings.
- Authenticated administrator security evidence remains unavailable. The current unauthenticated passive ZAP and Trivy scans are recorded with exact image identities.
- Owner-authorized authenticated administrator review. Existing credentials must be supplied through the approved review helper; no account promotion or password reset is authorized.
- Remaining live commerce, recovery, inventory/financial reconciliation, and administration workflows beyond the separately listed checks.
- The evidence manifest and Lighthouse binding do not yet match the frozen current candidate; the evidence checker has not passed.
- Sanitized local archive generation, independent extracted install/build, SHA-256 and final diff review remain pending.
- Exact-candidate remote CI. No remote CI result is claimed.

The candidate remains **not release ready** while these gates are open. The authorized commit/push is a source handoff and does not imply release acceptance or publication.
