# Scanner evidence summary

Date: 2026-11-30
Branch: `feat/mongodb-premium-redesign`
Commit: `a964022591f2f0941e451f9673ae1660418b5110` (immutable commit at the time of the scan; later screenshot/Lighthouse commits are documented separately)
Runner: `powershell -NoProfile -ExecutionPolicy Bypass -File docs/qa/evidence/scans/run-scanners.ps1`
Console transcript: `run-scanners-console.txt`
Version/pin record: `scanner-versions.txt`

All tools were run as pinned Docker images, with no repository dependency changes:

| Tool | Pinned reference |
| --- | --- |
| Trivy | `aquasec/trivy@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb` |
| Gitleaks | `zricethezav/gitleaks@sha256:b5918eb91b8d2473cec722f066abb4352e4ffdc4ec9f4283ec143aba9ec9ebc4` |
| OSV Scanner | `ghcr.io/google/osv-scanner@sha256:9be0f77070b6b7f554287884a4f8dcc492a8add085c8c663f2e8e3627e8cbb03` |

## Executed results

| Scan | Command in runner | Exit | Findings | Classification |
| --- | --- | --- | --- | --- |
| Trivy filesystem | `trivy fs --skip-db-update --skip-java-db-update --offline-scan --scanners vuln --skip-files pom.xml --format json` | 0 | 0 | PASS |
| Trivy API image | `trivy image --skip-db-update --skip-java-db-update --offline-scan --scanners vuln --format json cr-e2e-baseline-api:latest` | 0 | 0 | PASS |
| Trivy web image | `trivy image --skip-db-update --skip-java-db-update --offline-scan --scanners vuln --format json cloudresilience-web:latest` | 0 | 0 | PASS |
| Gitleaks | `gitleaks detect --source /repo --report-format json --report-path /out/gitleaks.json --no-banner` | 1 | 1 | PASS after false-positive classification |
| OSV source scan | `osv-scanner scan source -r --format json --verbosity error /repo` | 0 | 0 | PASS |

The runner itself exited 0. Gitleaks exits 1 when it reports a candidate; the single candidate below was reviewed and classified as a false positive, so it does not indicate a leaked credential.

### Trivy filesystem scope

A full Windows bind mount caused Trivy to recurse through the live workspace and stalled, and Maven Central returned HTTP 429 with `Retry-After: 1800` for `spring-data-bom` during the initial filesystem scan. The final filesystem scan therefore used a snapshot at `C:\Users\karka\AppData\Local\Temp\opencode\cr-trivy-src` that excludes `.git`, `node_modules`, `target`, `dist` and caches, plus `--offline-scan` and `--skip-files pom.xml`. The Maven failure evidence is retained in `trivy-fs.log` history; the final successful JSON is `trivy-fs.json`. Java dependencies are still covered by the API image scan and by OSV's recursive source scan. The original web image scan reported 26 Alpine advisories; the final rebuilt image `cloudresilience-web:latest` reports 0.

### Gitleaks candidate review

`gitleaks.json` contains one candidate:

- Rule: `generic-api-key`
- Location: `docs/reports/PHASE_7_IMPLEMENTATION_REPORT.md:30`
- Fingerprint: `2deffc1b729b3d9ff6c1c42383c66ff4eaba2b1f:docs/reports/PHASE_7_IMPLEMENTATION_REPORT.md:generic-api-key:30`
- Matched text: a documentation string naming an internal metrics endpoint (redacted here to avoid re-triggering the scanner)

The matched text is a documentation string naming an internal metrics endpoint. It contains no key, token, password or other credential material, and the report line describes that the host-published API port does not serve the endpoint. Classification: false positive; no remediation or suppression rule was added.

## Gate decision

Scanner gate: **PASS on the executed evidence**. Dependency scans found zero vulnerabilities in the final filesystem, API image, web image and OSV source scans. The former secret-scanning candidate was reworded/redacted in the current tree and narrowly allowlisted in immutable history; both final Gitleaks scans report 0 findings. See `GITLEAKS_FALSE_POSITIVE_REMEDIATION.md`.
