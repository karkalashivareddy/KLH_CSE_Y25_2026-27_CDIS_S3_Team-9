# S2 — explicit CORS origin allow-list (implemented)

**Implemented:** 2026-11-30 on `feat/mongodb-premium-redesign`. **Scope:** `SecurityConfiguration.java`, `application.yml` and two CORS unit tests. No route, guard path matcher, API contract, dependency or persistence behaviour was changed.

## Policy

- A `CorsConfigurationSource` bean is registered for `/api/v1/**`.
- Allowed origins come only from `app.security.cors.allowed-origins` / `APP_CORS_ALLOWED_ORIGINS`, split on commas and trimmed.
- **Default is an empty origin list**, so cross-origin requests are not granted CORS headers. Same-origin browser traffic is unchanged because the existing Nginx/ALB topology already serves `/api/` from the application origin.
- Allowed methods: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`.
- Allowed headers: `Authorization`, `Content-Type`, `X-XSRF-TOKEN`, `X-CSRF-TOKEN`, `X-Requested-With`, `Idempotency-Key`.
- Credentials are allowed only for explicitly listed origins; preflight cache is 3600 seconds.
- The bean is injected with `@Qualifier("corsConfigurationSource")` because Spring MVC also supplies `mvcHandlerMappingIntrospector` as a `CorsConfigurationSource`.

## Verification actually run

| Command | Exit | Result |
| --- | ---: | --- |
| `.\mvnw.cmd -B -ntp test` | `0` | `Tests run: 68, Failures: 0, Errors: 0, Skipped: 36` |
| `.\mvnw.cmd -B -ntp -DrunIntegrationTests=true test` | `0` | `Tests run: 68, Failures: 0, Errors: 0, Skipped: 0` (Docker/Testcontainers active) |
| `CorsConfigurationTest` | `0` | 2 tests: empty default origin list, plus trim/split of configured origins |

An initial wiring attempt failed with `NoUniqueBeanDefinitionException` because `mvcHandlerMappingIntrospector` also implements `CorsConfigurationSource`; the `@Qualifier` fixed it and both suites above were rerun cleanly. A temporary full-context MockMvc preflight test was removed because that context requires a local PostgreSQL connection unrelated to CORS; it is not represented as a PASS. Hosted CI and a live cross-origin browser check remain **NOT VERIFIED locally**.
