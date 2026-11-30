# Security review — accepted-risk register

**Document status:** decision record only. Created 2026-11-30 on `feat/mongodb-premium-redesign`. No code, configuration, dependency, route, guard, API contract or E2E hook is changed by this document.

## S5 — arbitrary HTTPS product image hosts under CSP `img-src`

| Field | Value |
| --- | --- |
| ID | S5 |
| Severity | **Medium** (design constraint) |
| Status | **ACCEPTED RISK - pending owner decision** |
| Affected policy | `apps/web/nginx.conf:7` — `img-src 'self' https: data:` |
| Configuration changed? | **No.** `apps/web/nginx.conf` is deliberately unchanged. |

### Verified source evidence

- `apps/api/src/main/java/com/cloudresilience/modules/catalog/api/CatalogController.java:27` accepts `imageUrl` up to 2048 characters; `:72,77` call `validateImage`; `:92` requires an HTTPS scheme and a host, and rejects user-info, but permits **any** HTTPS host.
- `apps/web/src/catalog.tsx:27-33` renders `product.image_url` directly as an `<img src>` with an in-repo SVG fallback.
- `apps/web/nginx.conf:7` therefore retains `img-src 'self' https: data:`. `npm run check:csp` passes against the source and `dist`.
- Runtime Nginx header parity is **NOT VERIFIED locally**; this document does not change that status.

### Risk statement

An administrator can enter an arbitrary HTTPS URL as a product image. The browser may then load that origin while rendering the catalog. This is intentional for admin-managed catalog content today, but it widens the CSP image allow-list beyond same-origin and relies on the API's scheme/host checks rather than an approved-host list. No evidence of active exploitation is claimed.

### Proposed fix (not implemented — requires owner decision)

1. **Backend allow-list validation (recommended):** add an explicit approved image-host allow-list to `validateImage` in `CatalogController`, reject unlisted hosts on create/update, and mirror the same list in a tightened CSP `img-src` directive. Keep `https:` only for the approved origins, not as a wildcard.
2. **Same-origin upload or proxy alternative:** store catalog images in the application's own origin (or proxy approved remote images through the API), then tighten CSP to `img-src 'self' data:`. This removes arbitrary third-party image loads but requires storage, validation and cache policy decisions.

Neither option is implemented. The current `img-src 'self' https: data:` stays in place until an owner selects one of the above and approves a separate change that preserves routes, auth guards, API contracts and E2E hooks.

### Related findings

S1 (no rate limiting), S2 (no CORS configuration), S3 (no method-level authorization) and S4 (tag-pinned images) remain report-only in `docs/migration/03-security-findings.md`. This register records only the accepted decision for S5; it does not convert any other finding to PASS or remediated.
