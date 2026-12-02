# CloudResilience final remaining tasks

> **M2 update (2026-12-01):** Additive Mongo repositories now cover identity, catalog, inventory, carts and orders, with processed-event/shadow event support. The M2 report records passing isolated replica-set tests. No production request path changed; PostgreSQL remains authoritative. Remaining work below is still pending unless the M2 report explicitly marks it implemented.

The project is not fully accepted. Complete these items before describing it as MongoDB migrated or production-ready.

Detailed source-schema findings and a candidate aggregate mapping are in [`CODEX_MONGODB_MIGRATION_REPORT.md`](CODEX_MONGODB_MIGRATION_REPORT.md).

## Blocking: persistence migration

1. Agree and document MongoDB aggregate/document boundaries for the actual identity, catalog, inventory, cart, order, payment, outbox and inbox workflows.
2. Implement domain Mongo repositories and replace the PostgreSQL runtime path. Do not use the current generic shadow primitives as a substitute.
3. Add a supported replica-set topology and prove transaction commit, rollback, duplicate request, concurrency and partial failure behavior.
4. The additive repeatable, batched snapshot copier is implemented for all 21 PostgreSQL tables, with explicit execution and write-freeze attestation gates; run it only against an approved disposable dataset, then refine it into the final aggregate/domain model before any cutover.
5. Reconciliation is implemented but has not been executed against real source/destination data. Generate and review its JSON and Markdown evidence, resolve all record-level discrepancies, and add domain invariant checks before cutover.
6. Run all API journeys and CI against MongoDB; verify readiness fails clearly and there is no silent PostgreSQL fallback.
7. Document rollback, backup, recovery, data ownership and the eventual disposition of PostgreSQL. Preserve historical migration records and source data.

## Blocking: complete browser and performance acceptance

1. Resolve the local Playwright Firefox tab process failure (observed on `about:blank`, with tab subprocess spawn and software framebuffer errors); rerun the suite to a completed summary in Chromium, Firefox and WebKit.
2. Verify responsive behavior at each required width: 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 pixels.
3. Existing Lighthouse `/` and `/platform` measurements fail required performance/LCP/TBT thresholds. Investigate LCP and optimize substantive code; only rerun when the project's measurement allowance/policy permits. Preserve all target thresholds.

## Security and evidence

1. Run complete Gitleaks, backend dependency, container, IaC security and local DAST checks; record exact tool versions, commands, outputs and remediation for any finding.
2. Complete Mongo-backed service read/write adapters and post-cutover backend integration, migration, Mongo transaction, Redis, RabbitMQ, failure/recovery and end-to-end tests.
3. Update project-level completion documentation only after those gates pass. Keep claims about cloud deployment, RTO/RPO and production scale limited to directly observed evidence.

## Current verified scope

Frontend lint/typecheck/build/unit checks (31 files, 102 tests), npm audit, and backend PostgreSQL/Redis/RabbitMQ integration plus Mongo-focused tests (full backend 99/99; Mongo-filtered 23/23) passed. Terraform format/init/validate, Compose syntax and limited isolated service health checks passed in the earlier pass. The isolated local test services were stopped without deleting their volumes. This pass did not execute a real-data migration or cutover. No commit, push, merge, deployment, Terraform apply/destroy or cloud provisioning was performed. See [`CODEX_FINAL_EXECUTION_REPORT.md`](CODEX_FINAL_EXECUTION_REPORT.md) and [`CODEX_FINAL_ACCEPTANCE_MATRIX.md`](CODEX_FINAL_ACCEPTANCE_MATRIX.md) for details.
