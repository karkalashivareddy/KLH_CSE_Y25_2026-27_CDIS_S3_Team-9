# Trivy `pom.xml` online retry

Date: 2026-12-01. This is the single non-offline retry requested for backend dependency scanning.

## Command

Pinned image: `aquasec/trivy@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb`.

```powershell
docker run --rm -v "${root}:/repo:ro" -v "${out}:/out" -v 'cr-trivy-cache:/root/.cache' $image fs --scanners vuln --format json --output /out/trivy-pom-online.json /repo/apps/api/pom.xml
```

No `--offline-scan` and no `--skip-files pom.xml` were used.

## Result

- Exit code: **1**
- Console: `trivy-pom-online.log`
- JSON report: not produced (`trivy-pom-online.json` absent)
- Failure: Maven Central returned HTTP `429 Too Many Requests` for `spring-data-bom` with `Retry-After: 1800` and stated that all subsequent requests from this IP are blocked until the block clears.

Gate: **NOT VERIFIED locally**. The pinned online Trivy filesystem scan could not resolve the Maven BOM. Hosted CI will cover Maven dependency scanning via the existing OSV/Maven workflow and the API-image scan. The prior local API-image and OSV source scans remain at 0 findings.
