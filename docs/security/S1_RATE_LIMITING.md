# S1 — edge rate limiting (implemented)

**Implemented:** 2026-11-30 on `feat/mongodb-premium-redesign`. **Scope:** `apps/web/nginx.conf` only. No dependency, route, guard, API contract or application code was changed. The CSP header at line 13 remains exactly `img-src 'self' https: data:`; S5 is unchanged.

## Policy

| Route | Zone | Sustained rate | Burst (`nodelay`) | Limited status |
| --- | --- | ---: | ---: | ---: |
| `POST /api/v1/auth/login`, `POST /api/v1/auth/register` | `cr_auth` | 10 requests/minute per peer | 5 | 429 |
| `GET /api/v1/auth/csrf` | `cr_csrf` | 60 requests/minute per peer | 20 | 429 |
| `POST /api/v1/checkout` | `cr_checkout` | 20 requests/minute per peer | 10 | 429 |

All other `/api/` routes still use the unchanged generic proxy location. The key is the direct peer address (`$binary_remote_addr`). Behind a trusted load balancer, deployment configuration must substitute a validated client address before this control can be relied on for per-client throttling; that topology is **NOT VERIFIED locally**.

## Verification actually run

| Check | Result |
| --- | --- |
| `docker run ... nginx:1.31.8-alpine3.24 nginx -t` with the edited `nginx.conf` and `nginx-unprivileged.conf` mounted | `syntax is ok`, `test is successful`, exit `0` |
| Temporary Nginx container on `cloudresilience_application`, 20 rapid `POST /api/v1/auth/login` | `403=6, 429=14` (403 is the API rejecting an unauthenticated/CSRF-less request; 429 proves edge throttling) |
| 30 rapid `GET /api/v1/auth/csrf` | `200=22, 429=8` |
| 20 rapid `POST /api/v1/checkout` | `403=11, 429=9` |
| `GET /api/v1/health` after the bursts | `200` — unthrottled routes are unaffected |
| Temporary container cleanup | `docker rm -f cr-rate-limit-test`, exit `0` |
| `npm run check:csp` | exit `0`; 108 source files plus `dist` scanned; CSP unchanged |
| `docker compose config --quiet` | exit `0` |

No hosted CI or ALB/WAF behaviour is claimed.
