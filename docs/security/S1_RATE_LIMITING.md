# S1 — edge rate limiting (status updated)

**Implemented:** 2026-11-30 on `feat/mongodb-premium-redesign`. **Status:** **effective locally; NOT effective in the AWS design as written.** No application dependency, route, guard, API contract or E2E hook was changed. The CSP header in `apps/web/nginx.conf` remains exactly `img-src 'self' https: data:`; S5 is unchanged.

## Critical topology finding

Terraform inspection showed that the ALB listener routes `/api/*` directly to the API target group (`infrastructure/terraform/environments/dev/app.tf:266-280`) and `/actuator*` to a fixed 404 (`:282-300`). The web target group receives only the default HTTPS action (`:252-264`) and health checks on `/`.

Therefore the Nginx `limit_req` locations for `/api/v1/auth/login|register`, `/api/v1/auth/csrf` and `/api/v1/checkout` **do not apply to AWS traffic**. They protect local/Compose traffic only, where Nginx proxies `/api/` to the API (`apps/web/nginx.conf`). The status is explicitly **effective locally; NOT effective in the AWS design as written**.

The AWS edge fix is a separate WAF change documented in `docs/security/S1_WAF_RATE_LIMITS.md`. No application-level rate limiting and no new dependency was added.

## Nginx policy (local / Compose only)

| Route | Zone | Sustained rate | Burst (`nodelay`) | Limited status |
| --- | --- | ---: | ---: | ---: |
| `POST /api/v1/auth/login`, `POST /api/v1/auth/register` | `cr_auth` | 10 requests/minute per resolved client IP | 5 | 429 |
| `GET /api/v1/auth/csrf` | `cr_csrf` | 60 requests/minute per resolved client IP | 20 | 429 |
| `POST /api/v1/checkout` | `cr_checkout` | 20 requests/minute per resolved client IP | 10 | 429 |

## Real-IP handling (configuration-driven)

`apps/web/nginx.conf` is now an envsubst template. It contains no hardcoded trusted CIDR. At image build and at container start the official Nginx entrypoint substitutes `TRUSTED_PROXY_CIDR` into:

```nginx
set_real_ip_from ${TRUSTED_PROXY_CIDR};
real_ip_header X-Forwarded-For;
real_ip_recursive on;
```

Defaults and wiring:

- Default value: `10.42.0.0/16`, from the Terraform dev `vpc_cidr` default (`infrastructure/terraform/environments/dev/variables.tf:24-28`).
- `apps/web/Dockerfile`: `ARG`/`ENV TRUSTED_PROXY_CIDR=10.42.0.0/16`; template copied to `/etc/nginx/templates/default.conf.template`; build-time render keeps `nginx -t` meaningful.
- `compose.yaml`: `TRUSTED_PROXY_CIDR: ${TRUSTED_PROXY_CIDR:-10.42.0.0/16}` on the `web` service.
- `infrastructure/terraform/environments/dev/app.tf`: ECS web task environment sets `TRUSTED_PROXY_CIDR = var.vpc_cidr`.

With `real_ip_recursive on`, Nginx walks the XFF chain right-to-left, skips addresses inside the configured trusted range, and uses the rightmost untrusted address. An ALB appends the real client IP to the chain, so a client-supplied leading XFF entry cannot choose the bucket. If a request arrives from outside the trusted range, its XFF is ignored entirely and the direct peer is used.

**Deployed value NOT VERIFIED.** No AWS resources are deployed and no tfvars/state exists in the repo. The user directed use of the default dev VPC CIDR. Deployment must confirm the actual VPC CIDR / ALB subnets and set `TRUSTED_PROXY_CIDR` accordingly. Trusting the whole VPC range is broader than trusting only ALB subnet IPs; it remains safe only while the security group restricts web port `8080` to the ALB security group.

## Verification actually run

| Check | Exit / result |
| --- | --- |
| `docker run ... nginx@sha256:fed7... sh -c 'envsubst ... && nginx -t'` with repo template and `TRUSTED_PROXY_CIDR=10.42.0.0/16` | `0`; rendered `set_real_ip_from 10.42.0.0/16;`; `syntax is ok`, `test is successful` |
| Trusted source `10.42.6.20`, XFF `203.0.113.99, 198.51.100.20` | observed remote `198.51.100.20` — leading spoof ignored |
| Untrusted source `172.31.6.20`, same XFF | observed remote `172.31.6.20` — XFF ignored |
| Trusted burst, legitimate `198.51.100.20`, 30 requests | `200=20, 429=10` |
| Trusted burst, legitimate `198.51.100.21`, 30 requests, same trusted proxy | `200=21, 429=9` — distinct bucket |
| Untrusted burst from `172.31.5.20`, identical spoof XFF, 30 requests | `200=20, 429=10` |
| Untrusted burst from `172.31.5.21`, identical spoof XFF, 30 requests | `200=21, 429=9` — distinct direct-peer bucket |
| Temporary test containers/networks | removed |
| `docker compose config --quiet` | `0`; `TRUSTED_PROXY_CIDR: 10.42.0.0/16` rendered |
| `npm run check:csp` (earlier S5 evidence) | `0`; CSP unchanged |

Full evidence: `docs/qa/evidence/s1-real-ip/README.md`.

## Earlier local burst evidence (still valid for Compose)

| Check | Result |
| --- | --- |
| Temporary Nginx container on `cloudresilience_application`, 20 rapid `POST /api/v1/auth/login` | `403=6, 429=14` |
| 30 rapid `GET /api/v1/auth/csrf` | `200=22, 429=8` |
| 20 rapid `POST /api/v1/checkout` | `403=11, 429=9` |
| `GET /api/v1/health` after bursts | `200` — unthrottled routes unaffected |

## Not claimed

- No deployed ALB/WAF behaviour is claimed.
- No hosted CI or runtime Nginx header-parity result is claimed.
- The WAF rules in `docs/security/S1_WAF_RATE_LIMITS.md` were statically validated only; no `terraform apply` was run.
