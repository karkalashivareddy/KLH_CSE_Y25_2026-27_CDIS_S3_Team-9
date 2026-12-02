# S1 real-IP / spoofing evidence

**Date:** 2026-11-30. **Branch:** `feat/mongodb-premium-redesign`. All values below were produced by executed container commands; no hosted or deployed AWS behaviour is claimed.

## Rendered production configuration

Template source: `apps/web/nginx.conf`. Docker build/render uses `TRUSTED_PROXY_CIDR` with default `10.42.0.0/16`.

Command (equivalent):

```powershell
docker run --rm -e TRUSTED_PROXY_CIDR=10.42.0.0/16 `
  -v apps/web/nginx.conf:/template:ro `
  -v apps/web/nginx-unprivileged.conf:/etc/nginx/nginx.conf:ro `
  nginx@sha256:fed7e14be83cbd2661a75cdc5b872d936cf155d46c327084d30b8df19ae88d72 `
  sh -c 'envsubst ''${TRUSTED_PROXY_CIDR}'' < /template > /etc/nginx/conf.d/default.conf && nginx -t'
```

Result:

```text
nginx: the configuration file /etc/nginx/nginx.conf syntax is ok
nginx: configuration file /etc/nginx/nginx.conf test is successful
render_prod_nginx_t=0
```

Rendered trust directive:

```nginx
set_real_ip_from 10.42.0.0/16;
real_ip_header X-Forwarded-For;
real_ip_recursive on;
```

## Spoofing / key-selection test

Test-only Nginx config replicated the rendered trust directive and `limit_req_zone $binary_remote_addr zone=cr_csrf:10m rate=60r/m`. A static file response was served through `try_files` so `limit_req` ran in the preaccess phase.

Test networks and peers:

- Trusted network `10.42.6.0/24`, proxy peer `10.42.6.20`, Nginx `10.42.6.10`.
- Untrusted network `172.31.6.0/24`, peer `172.31.6.20`, Nginx `172.31.6.10`.
- XFF header used in every case: `203.0.113.99, 198.51.100.20`.

Observed remote address (response header and access log):

| Source | Observed `$remote_addr` | Interpretation |
| --- | --- | --- |
| Trusted `10.42.6.20` | `198.51.100.20` | Leading spoof `203.0.113.99` ignored; rightmost untrusted address selected |
| Untrusted `172.31.6.20` | `172.31.6.20` | XFF ignored entirely; direct peer used |

Raw evidence:

```text
TRUSTED_HEADER
X-Observed-Remote: 198.51.100.20
UNTRUSTED_HEADER
X-Observed-Remote: 172.31.6.20
ACCESS_LOG
198.51.100.20|203.0.113.99, 198.51.100.20|200
172.31.6.20|203.0.113.99, 198.51.100.20|200
```

## Rate-limit bucket separation

30 rapid requests per burst; rate `60r/m`, `burst=20 nodelay`.

| Burst | XFF legitimate address | Result |
| --- | --- | --- |
| Trusted A | `203.0.113.99, 198.51.100.20` | `200=20, 429=10` |
| Trusted B | `203.0.113.99, 198.51.100.21` | `200=21, 429=9` |
| Untrusted A | peer `172.31.5.20`, same spoof header | `200=20, 429=10` |
| Untrusted B | peer `172.31.5.21`, same spoof header | `200=21, 429=9` |

Trusted A and B share one trusted proxy peer but use different rightmost untrusted addresses; each received its own burst, proving separate rate-limit keys. Untrusted A and B sent identical spoofed XFF but had different direct peers; each received its own burst, proving XFF cannot set the key from an untrusted source. Minor 20/21 and 10/9 differences are token-bucket refill timing, not different policy.

A previous draft test used `return 200` inside the location, which short-circuits before `limit_req`; it produced all `200`s and was discarded. The final test used `try_files` so the limit was actually enforced.

## Cleanup

Temporary containers `cr-s1v3-nginx`, `cr-s1v4-nginx`, `cr-s1v5-nginx` and their networks were removed by the test scripts. No repository dependency was added.

## Not claimed

- No AWS deployment exists; the deployed proxy CIDR is **NOT VERIFIED**.
- No WAF rule enforcement was observed locally; WAF changes were only statically validated.
