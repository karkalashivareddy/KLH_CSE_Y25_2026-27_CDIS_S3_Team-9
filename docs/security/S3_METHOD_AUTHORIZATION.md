# S3 — method-level authorization as defence-in-depth (implemented)

**Implemented:** 2026-11-30 on `feat/mongodb-premium-redesign`. **Scope:** `SecurityConfiguration.java`, controller annotations, and a unit annotation-inventory test. No route, API contract, guard path matcher, dependency or persistence behaviour was changed.

## Policy

- `@EnableMethodSecurity` is enabled in `SecurityConfiguration`.
- Existing deny-by-default path matchers in `SecurityConfiguration` remain in place as the primary HTTP guard.
- Method-level annotations are a second layer:
  - `@PreAuthorize("hasRole('ADMIN')")` on admin-only controllers: `AdminEventController`, `AdminOrderController`, `InventoryController`.
  - `@PreAuthorize("hasRole('CUSTOMER')")` on customer-only controllers: `CartController`, `OrderController`, `NotificationController`.
  - `CatalogController` keeps public read handlers public and adds `@PreAuthorize("hasRole('ADMIN')")` to admin write/read-admin handlers.
  - `AuthController` declares `permitAll()` on csrf/register/login, `isAuthenticated()` on `/auth/me`, and `hasRole('ADMIN')` on `/admin/access-check`.

## Verification actually run

| Command | Exit | Result |
| --- | ---: | --- |
| `.\mvnw.cmd -B -ntp clean verify` | `0` | `Tests run: 76, Failures: 0, Errors: 0, Skipped: 36` |
| `.\mvnw.cmd -B -ntp -DrunIntegrationTests=true test` | `0` | `Tests run: 76, Failures: 0, Errors: 0, Skipped: 0` (Docker/Testcontainers active) |
| `MethodSecurityAnnotationInventoryTest` | `0` | 5 tests covering `@EnableMethodSecurity`, admin/customer controller annotations, mixed Catalog/Auth handler intent |
| `MethodSecurityEnforcementTest` | `0` | 3 tests proving unauthenticated calls, wrong-role calls, and allowed admin/customer/public calls through real method-security proxies |

## Notes

- Method security is additive; URL matchers and `denyAll()` for unmatched `/api/v1/**` are preserved.
- Unauthenticated calls throw `AuthenticationCredentialsNotFoundException`; an authenticated caller with the wrong role throws `AccessDeniedException`. Hosted CI remains **NOT VERIFIED locally**.
