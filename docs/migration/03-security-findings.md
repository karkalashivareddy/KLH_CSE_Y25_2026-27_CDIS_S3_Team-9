# Step 3 — Security findings report (REPORT ONLY)

**Document status:** report only. Created 2026-11-30 on `feat/mongodb-premium-redesign` @ `953c028`.
**No code, configuration, dependency, Compose, Terraform, route, guard or E2E hook was changed by this step.** Findings below are source-verified observations, not remediations. Scanners and hosted CI were not run locally; their absence is recorded as `NOT VERIFIED`, never as PASS.

Source base: `docs/migration/00-baseline-audit.md` and direct source reads on this commit.

---

## 1. Findings

| ID | Finding | Severity (qualitative) | Source evidence | Impact | Recommendation (not implemented) |
| --- | --- | --- | --- | --- | --- |
| S1 | **No rate limiting** is implemented anywhere in `apps/api/src/main/java`. Search for `RateLimiter`, `Bucket4j`, `bucket4j`, `rateLimit`, `rate-limit`, `Resilience4j`, `@RateLimited` returned no matches. | Medium | `apps/api/src/main/java` (negative source scan); `00-baseline-audit.md:102` | Auth endpoints (`register`, `login`, `csrf`) and checkout are reachable without request throttling. Brute-force and resource-exhaustion attempts are bounded only by infrastructure, which is not configured here. | Add an explicit, configurable rate-limit policy at the Nginx/ALB edge or in Spring, with tested limits for auth and write routes; then verify in CI. |
| S2 | **No CORS configuration** exists. Search for `CorsFilter`, `WebMvcConfigurer`, `addCorsMappings`, `allowedOrigins`, `allowedOriginPatterns`, `cors(` in `apps/api/src/main/java` returned no matches. | Low in current topology / Medium if exposed | Negative source scan; Nginx proxies `/api/` from the same origin (`apps/web/nginx.conf:13-28`); Terraform ALB routes `/api/*` (`00-baseline-audit.md:124`) | Same-origin browser use works by construction, so there is no wildcard-origin hole today. If a browser client is ever served from a different origin, the correct explicit allow-list is undefined and ad-hoc workarounds become likely. | Define an explicit origin allow-list in Spring or at the edge if a cross-origin client is ever introduced; keep same-origin as default. No change made because it is not needed by the current topology. |
| S3 | **No method-level authorization annotations.** Search for `@PreAuthorize`, `@Secured`, `@RolesAllowed`, `@PostAuthorize` in `apps/api/src/main/java` returned no matches. Authorization is URL-pattern based in `SecurityConfiguration.java:82-91`. | Informational / defence-in-depth | Negative source scan; `00-baseline-audit.md:35-49,102`; role gating enforced by matcher order with unmatched `/api/v1/**` denied at `:91` | Current gating is verified and deny-by-default, so this is not an open hole. A controller added outside the expected path patterns could be missed by path matchers; method-level checks would catch that class of mistake. | If adopted, add method-level checks as a second layer while keeping the existing matchers and deny-by-default fallback. Do not remove path-based guards. No change made in this report-only step. |
| S4 | **Images are tag-pinned, not digest-pinned.** All `compose.yaml` service images and all `Dockerfile` `FROM` stages use mutable tags; no `@sha256:` digest appears in the repository. | Medium | `compose.yaml:105,123,138,158,181,200,210,220,230,242`; `apps/api/Dockerfile:1,8`; `apps/web/Dockerfile:1,8`; CI ZAP image `ghcr.io/zaproxy/zaproxy:2.17.0` (`:128-135`) | A tag can be repointed upstream, so an image pulled at deploy time may differ from the one scanned or validated. Supply-chain reproducibility is weaker than the pinned tags suggest. | Resolve and record immutable digests for every runtime and build image, keep human-readable tags as comments, and re-verify scans against digests. No change made in this report-only step. |
| S5 | **CSP `img-src` cannot be tightened to `'self'` from the current API contract.** `CatalogController.java:27` accepts `imageUrl` up to 2048 chars; `:72,77` call `validateImage`; `:92` requires an HTTPS scheme and host but permits **any** host. `apps/web/src/catalog.tsx:27-33` renders `product.image_url` directly into `<img src>`. `apps/web/nginx.conf:7` therefore keeps `img-src 'self' https: data:`. | Medium (design constraint) | `CatalogController.java:27,72,77,92`; `catalog.tsx:27-33`; `nginx.conf:7` | Admin-entered product image URLs may load from arbitrary HTTPS origins. This is intentional for admin-managed catalog content but widens the CSP image source beyond same-origin. | Either (a) keep `https:` and add an allow-list of approved image hosts enforced in `validateImage` plus a matching CSP `img-src` list, or (b) store images same-origin and tighten CSP to `'self' data:`. Per the governing instruction, **`img-src` was not changed** and this finding is reported instead. |

---

## 2. Controls verified in source (context, not new claims)

- **Server-managed sessions and CSRF:** Spring Session in Redis, HttpOnly cookies, session-ID rotation, cookie CSRF repository, fail-closed Redis filter — `00-baseline-audit.md:88-100`. No bearer token or localStorage session.
- **Deny-by-default API routing:** unmatched `/api/v1/**` denied at `SecurityConfiguration.java:91`; generic 401/403 JSON at `:76-80`.
- **CSP-safe frontend source:** exact policy at `apps/web/nginx.conf:7`; `npm run check:csp` passes locally (105 source files plus `dist`). Runtime Nginx header parity is **NOT VERIFIED** locally.
- **Image source restriction partially present:** `validateImage` rejects non-HTTPS URLs, URLs without a host and URLs containing user-info (`CatalogController.java:92`). Host allow-listing is absent (S5).
- **Pinned GitHub Actions and scanners configured:** SHA-pinned actions and Trivy/TFLint/Checkov/Gitleaks/OSV wiring in `ci.yml` (`00-baseline-audit.md:130-143`). **Actual current scanner results are NOT VERIFIED locally.**
- **No MongoDB implementation exists:** this report and the M1 contract are design documents; PostgreSQL remains authoritative (see `02-m1-invariant-contract.md:1`).

---

## 3. Explicitly not verified or blocked

| Item | Status |
| --- | --- |
| Hosted GitHub Actions results for this branch | NOT VERIFIED locally |
| OWASP ZAP active/passive scan results | NOT VERIFIED locally (configuration only) |
| Trivy / TFLint / Checkov / Gitleaks / OSV current results | NOT VERIFIED locally (configuration only) |
| Runtime Nginx CSP/security header parity | NOT VERIFIED locally |
| Backend build and Maven tests | BLOCKED — no Maven wrapper and no system Maven; Java 25 present |
| Firefox/WebKit local Playwright | BLOCKED locally — only Chromium installed |
| Lighthouse INP and CI perf gate | BLOCKED locally / CI required |
| Real payments, cloud deployment, measured RTO/RPO | Not implemented / not measured; public copy states this |

---

## 4. Stop statement

S1–S5 are reported for decision. This step makes **no code change**. In particular, CSP `img-src` remains `'self' https: data:` per the instruction not to change it while the API contract permits arbitrary HTTPS hosts (S5). Any remediation requires a separate explicit approval and must preserve routes, auth guards, API contracts and E2E hooks.
