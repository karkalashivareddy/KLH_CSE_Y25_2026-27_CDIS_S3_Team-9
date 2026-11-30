# S5 — image URL host allow-list (DESIGN ONLY, NOT IMPLEMENTED)

**Document status:** design only. Created 2026-11-30 on `feat/mongodb-premium-redesign`. **No code, configuration, dependency, route, guard, API contract, E2E hook or CSP change was made by this document.**

**Standing instruction honoured:** `apps/web/nginx.conf` keeps exactly `img-src 'self' https: data:`. This document does **not** propose an `nginx.conf` CSP change as part of S5. Tightening CSP is listed only as a future, separately approved option.

## 1. Problem being designed for

`CatalogController.validateImage` currently accepts any URL with an HTTPS scheme, a host and no user-info. `apps/web/src/catalog.tsx` renders `product.image_url` directly into `<img src>`. Because the CSP image source is `https:`, an administrator-entered URL may cause the browser to contact an arbitrary HTTPS host. S5 in `docs/migration/03-security-findings.md` records this as a design constraint, not a remediated finding.

## 2. Proposed design (for a future, explicitly approved implementation)

| Component | Proposed behaviour |
| --- | --- |
| Configuration | New optional property `app.catalog.image-host-allowlist` / env `APP_CATALOG_IMAGE_HOST_ALLOWLIST`, comma-separated exact hostnames. Default: **empty** (fail closed for external hosts). Same-origin paths (`/images/...`, relative URLs) and `data:` images remain allowed because they do not introduce a new network origin. |
| Validation point | Extend the existing `CatalogController.validateImage` used by admin category/product create and update. Reject any absolute URL whose normalized host is not in the allow-list; keep the existing scheme, user-info, length and host-presence checks. |
| Normalization | Lowercase the host, strip a trailing dot, convert a punycode/IDN host to its canonical form, and compare the **exact** host including an explicit port. No wildcard suffixes (`*.example.com`) and no CIDR ranges in v1. IP-literal hosts are rejected unless explicitly listed. |
| Existing data | Before enforcement is enabled, run an audit query over stored `image_url` values and list every distinct host. Either add approved hosts to the allow-list or rewrite those rows to same-origin paths. No automatic rewrite is proposed. |
| Observability | A rejected admin request returns the existing validation error channel with a message naming the rejected host; no secret or credential is logged. |
| Rollout | Ship the config knob with an empty default only after the audit is complete; switch a single environment at a time and verify public catalog rendering after each switch. |

## 3. Residual risk that this design does NOT remove

- The CSP still permits `https:` and `data:` globally. The API allow-list only governs values written through catalog admin endpoints; it is **not** an equivalent CSP control and must not be reported as one.
- A browser `<img>` follows HTTP redirects. An allowed host can redirect to a non-allowed host; URL-parse-time validation cannot see the final target. Mitigation would require same-origin proxying or storing images locally, which is out of scope here.
- `data:` image URLs remain permitted by the unchanged CSP.
- Existing rows written before enforcement are not revalidated on public read by this design.

## 4. Required tests before any parity or PASS claim

1. Unit table test: allowed exact host (with and without explicit port), uppercase and trailing-dot variants, IDN canonicalization, and rejection of unknown host, wildcard-looking host, IP literal, user-info, non-HTTPS scheme and over-length URL.
2. Admin API negative test: create and update product with a non-allowed host return the existing validation error and do not persist the URL.
3. Admin API positive test: allowed host and same-origin path persist and render unchanged.
4. Data audit evidence: distinct stored hosts report retained, with an explicit decision for each.
5. `npm run check:csp` still passes and a source read confirms `img-src 'self' https: data:` is unchanged.

## 5. Status

**NOT IMPLEMENTED. NOT VERIFIED.** No allow-list code, environment variable, test, data migration, CSP edit or runtime header check was executed. Any implementation requires explicit approval and must preserve routes, auth guards, API contracts and E2E hooks.
