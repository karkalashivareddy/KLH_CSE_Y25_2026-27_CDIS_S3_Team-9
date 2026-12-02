# Remaining work after Codex verification pass

> See [`CODEX_FINAL_REMAINING_TASKS.md`](CODEX_FINAL_REMAINING_TASKS.md) for the current consolidated blockers. This earlier list predates subsequent verification runs.

Branch: `feat/mongodb-premium-redesign`  
Current persistence authority: PostgreSQL. MongoDB is not active.

## Blocking engineering work

1. Implement MongoDB domain documents and repositories for identity, catalog, inventory, cart, checkout, orders, payments, event outbox, and inbox. The current `modules/mongo` package contains only generic shadow primitives and does not serve application requests.
2. Define replica-set local/CI topology and transaction semantics. Prove inventory reservation, idempotent checkout, order/payment changes, and outbox writes under concurrency and rollback.
3. Implement a controlled PostgreSQL export/import and full data reconciliation tool. Preserve IDs, monetary precision, timestamps, statuses, relationships, indexes, and business invariants. Keep a documented rollback path and preserve PostgreSQL history/data.
4. Add MongoDB migration, parity, transaction, repository, and failure-recovery integration tests with Testcontainers. Do not enable the MongoDB flag or remove PostgreSQL runtime dependencies before these pass.
5. Run backend Maven verification and Docker-backed services on a Docker-capable runner; this local environment has no Docker CLI, and Maven verification did not execute.
6. Run Playwright E2E on Chromium, Firefox, and WebKit against the real local API and database. Run keyboard/accessibility/responsive sweeps for all required widths.
7. Complete Gitleaks, OSV/Maven, container, Terraform/IaC scans against the final tree and record findings. Only the npm audit is verified in this pass (zero findings after updating `cross-spawn`).
8. Run Terraform formatting and validation with the pinned CLI/provider lockfiles on a capable environment. Do not apply or destroy infrastructure.
9. Lighthouse targets remain unmet for `/` and `/platform`. Optimize substantively, obtain authorization for a new measurement allowance, then record actual results; no target was changed.
10. Update the final status copy and all architecture diagrams after the real MongoDB cutover decision. Keep public claims aligned with the database actually used.

## Browser and infrastructure limits

`docker.exe` and `terraform.exe` were not available in PATH during this pass. `compose.yaml` parsed as YAML only. No cloud resources, containers, or persistent volumes were modified. The full validation table is in `CODEX_FINAL_VALIDATION_MATRIX.md`.
