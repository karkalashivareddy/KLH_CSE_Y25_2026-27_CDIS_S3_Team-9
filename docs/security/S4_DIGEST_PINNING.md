# S4 — immutable image digests (implemented)

**Implemented:** 2026-11-30 on `feat/mongodb-premium-redesign`. **Scope:** `compose.yaml`, `apps/api/Dockerfile`, `apps/web/Dockerfile` and the OWASP ZAP image in `.github/workflows/ci.yml`. No dependency, service definition, route, guard, API contract or E2E hook was changed.

## Policy

- Every external image reference now uses `@sha256:<manifest-list digest>`.
- The original human-readable tag is retained as a comment beside the reference.
- Digests were resolved from the registries with `docker buildx imagetools inspect <tag>` on 2026-11-30. The value recorded is the top-level `Digest:` (manifest list), not a platform-specific child digest, so multi-architecture builds continue to resolve their own platform image.
- GitHub Actions continue to use existing commit-SHA pins. The Trivy action `version: v0.76.2` input is unchanged; no new dependency was introduced.

## Resolved references

| Human-readable tag | Immutable digest |
| --- | --- |
| `postgres:17.7-alpine3.22` | `sha256:6b591f995765a189e69276dd55e0b362342d65d10d0359bb1fab67bc3391f20f` |
| `redis:8.4.0-alpine3.22` | `sha256:4eec4565e45aa0b3966554c866bc73211e281b0b3d89fe9a33c982e6faca809d` |
| `rabbitmq:4.0-management-alpine` | `sha256:ed36c11bd656ebe8d91c00466e6b1c26752c2832230b54ea5bf1d09127927e4f` |
| `prom/prometheus:v3.16.0` | `sha256:e04987641b57704f408e31f6373ba4138ecf27cb4a165d24aabb6c38fddd0f06` |
| `grafana/grafana:13.3.1` | `sha256:0615ec4fbd4072004b7d86b46ded63013a74b7d6eb1119273dd89e8fa25c13cf` |
| `grafana/loki:3.7.10` | `sha256:b43c257ccfc925d4a50b8717cac61a3b51df8c48d01847936057e5c4075a24a7` |
| `grafana/tempo:3.1.1` | `sha256:64e2fbd56d9c2b3412a4b430a58ea59e91a670b1e75f920a0c702213ad145044` |
| `otel/opentelemetry-collector-contrib:0.165.0` | `sha256:e40d61f10c9a617cca1ffd1be4d7e2b3a4b0f0001798ff07e58cabe82e618cea` |
| `grafana/alloy:v1.22.0` | `sha256:9acc2529bc1edb7f5b2bd801dd8334ebc80c158e3a9e5526ecd7c9a273d43189` |
| `grafana/k6:2.4.0` | `sha256:d41bb79cd8de5a7ad619b53570e3712633e8bff0937010a5c6c57a4747e7a276` |
| `maven:3.9.11-eclipse-temurin-25` | `sha256:407c4423cec0cf2981055bc2c6c0dc211d9605b6669279b95997f2d1c7e91e2c` |
| `eclipse-temurin:25.0.5_8-jre-alpine-3.24` | `sha256:e1898fd6a11fc965a994d8ace186fd3585aeb636cf8f05f47a723fcfee0b0918` |
| `node:24.22.0-alpine3.24` | `sha256:44fce696f38ba8c987c4db89954051000bbd05ffd8d8659ba15ed4a8602e937f` |
| `nginx:1.31.8-alpine3.24` | `sha256:fed7e14be83cbd2661a75cdc5b872d936cf155d46c327084d30b8df19ae88d72` |
| `ghcr.io/zaproxy/zaproxy:2.17.0` | `sha256:9624669db72f54d86c4b46a7064518bd9bf79d8c61a4c31befa9923489f328af` |

## Verification actually run

| Command | Exit | Result |
| --- | ---: | --- |
| `docker compose config --quiet` | `0` | Default-profile Compose file parses |
| `docker compose --profile two-api --profile observability --profile load-test config --quiet` | `0` | All profiles parse |
| `docker compose --profile two-api --profile observability --profile load-test config --images` | `0` | All external service images resolve to `@sha256:`; `cloudresilience-{api,api2,web}` remain local builds |
| `docker buildx imagetools inspect <pinned reference>` for all 15 references | `0` | 15/15 returned the recorded digest; `digest_checks_failed=0` |
| `docker build --check ./apps/api` | `0` | `Check complete, no warnings found.` |
| `docker build --check ./apps/web` | `0` | `Check complete, no warnings found.` |
| `python -c "...yaml.safe_load(open('.github/workflows/ci.yml'))..."` | `0` | `ci_yaml_parse=OK` |

## Not claimed

- Full container builds, Trivy scans, ZAP baseline and hosted GitHub Actions were **not rerun locally**; their current results remain **NOT VERIFIED locally**.
- Digest pinning prevents tag repointing but does not by itself prove image contents are vulnerability-free.
- No deployment, push, merge or PR was performed.
