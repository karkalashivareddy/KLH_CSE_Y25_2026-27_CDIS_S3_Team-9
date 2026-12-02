# Final deployment guide

**Status:** local Compose and CI flows are implemented. Cloud provisioning and deployment are out of scope.

## Local development

Use [Local development](LOCAL_DEVELOPMENT.md) for prerequisites, environment setup and commands. The local system is Docker Compose: React static assets served through unprivileged Nginx, Spring Boot API, PostgreSQL, Redis sessions and RabbitMQ. Optional observability uses the documented Compose profile. Use only synthetic/local credentials from `.env.example`; replace them for local use and never place secrets in source or browser bundles.

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Keep PostgreSQL, Redis and RabbitMQ bound to local/private interfaces. The Compose RabbitMQ management endpoint is for local development only. Do not expose development dashboards publicly.

## CI validation

The main-branch workflow runs frontend lint/typecheck/unit tests/build, backend Maven verification with Testcontainers, container builds/scans, Gitleaks and OSV. The browser job uses a disposable Compose database and synthetic fixture, runs Playwright, executes an isolated PostgreSQL order/payment restore, and then checks the deployable web image and passive ZAP target. Each check is PASS only when the exact hosted job executed successfully; inspect [the final validation matrix](../09-testing/FINAL_VALIDATION_MATRIX.md) for the latest verified run.

GitHub Actions has read-only repository contents permission in the normal workflow. It does not deploy to AWS. No static cloud access keys are used.

## Cloud deployment

Cloud infrastructure and deployment are not implemented or supported by this repository. The AWS design document is historical context, not a deployment guide.

## Recovery and rollback

Use [restore runbook](../07-disaster-recovery/RESTORE_RUNBOOK.md) and [final recovery summary](../12-disaster-recovery/FINAL_RECOVERY_SUMMARY.md) to recover local database state. The tested CI drill is synthetic and does not qualify as production recovery. AWS rollback, RDS restoration, managed cache/broker recovery and region failover remain design-only until provisioned and exercised.

## Current deployment status

| Capability | Status |
|---|---|
| Local Docker Compose | Implemented; run using synthetic/local settings |
| Main CI | Implemented; consult run-specific job results |
| Cloud deployment | Out of scope; no provider infrastructure is implemented |
| AWS/Azure/GCP resources | None provisioned |
| Production traffic/data | None |
| Costed environment | Not estimated; region and workload assumptions are open |
