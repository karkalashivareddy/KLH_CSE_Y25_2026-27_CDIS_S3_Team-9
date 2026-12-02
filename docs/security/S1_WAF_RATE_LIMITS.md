# S1 follow-up — AWS WAF rate-based rules (design implemented, static validation only)

**Date:** 2026-11-30. **Branch:** `feat/mongodb-premium-redesign`. **Status:** Terraform added and statically validated; **not applied**, no AWS resources deployed. No new provider and no new dependency was added.

## Why this exists

`docs/security/S1_RATE_LIMITING.md` records the verified finding that ALB listener rules route `/api/*` directly to the API target group. Nginx therefore cannot enforce S1 in AWS. These WAF rules are the actual edge control for the deployed topology.

## Rules added

Existing Web ACL: `aws_wafv2_web_acl.application` in `infrastructure/terraform/environments/dev/app.tf`.

| Rule | Priority | Scope | Threshold | Action |
| --- | ---: | --- | --- | --- |
| `AuthCheckoutRateLimit` | 30 | URI path starts with `/api/v1/auth/` (includes csrf/login/register) or exactly `/api/v1/checkout` | 60 requests per IP per 300 s | `block` |
| `GeneralRateLimit` | 40 | All requests | 1000 requests per IP per 300 s | `block` |

Defaults are variables in `infrastructure/terraform/environments/dev/variables.tf`:

- `waf_auth_checkout_rate_limit = 60`
- `waf_general_rate_limit = 1000`
- `waf_rate_evaluation_window_sec = 300` (validated against AWS-supported `60`, `120`, `300`, `600`)

Thresholds were chosen to be looser than local Nginx burst behaviour while still blocking sustained abuse. WAF evaluates roughly every 10 seconds over the rolling window, so these are not exact equivalents of Nginx `r/m` limits.

## Aggregation key and forwarded IP

Both rules use `aggregate_key_type = "IP"` with no `forwarded_ip_config`.

- WAF inspects the request at the ALB and sees the direct client source IP. The client cannot change its WAF bucket by sending its own `X-Forwarded-For`.
- Nginx `real_ip_*` directives affect only `$remote_addr` inside the web container. They do not affect WAF evaluation.
- If a future proxy is placed in front of the ALB, using XFF for WAF aggregation would require an explicit `forwarded_ip_config` with a trusted proxy CIDR and a fallback behaviour. That is **not configured here** because the current design has the ALB as the first hop.
- `sampled_requests_enabled = false` on both rules avoids capturing auth/checkout request payloads in WAF samples.

## Static validation actually run

All commands used pinned container image digests and did not modify AWS.

| Check | Image digest | Exit / result |
| --- | --- | --- |
| `terraform fmt -check -recursive infrastructure/terraform` | `hashicorp/terraform@sha256:a5d5a5a892c98f60fcbfa81eac2a40fc19e7b3fa7719bccae10ff6111d22524a` | `0` |
| `terraform init -backend=false -input=false` in a container copy | same | `0` |
| `terraform validate` in a container copy | same | `0`; `Success! The configuration is valid.` |
| `tflint --init` with `.tflint.hcl` | `ghcr.io/terraform-linters/tflint@sha256:1c595f42d794c32c45a6ea8b58655fd66433d4ca3b1bc631c574a48d120bd19f` | `0` |
| `tflint --recursive --format json` | same | `2` — one pre-existing **info** issue only; no WAF issues |
| `checkov -d infrastructure/terraform --framework terraform --output json` | `bridgecrew/checkov@sha256:079148f3df7777a62f196f1ffdbaeca5b41a72a3a66412df1d4a5cecc6aaf08a` | `0`; `passed=155, failed=0, skipped=14, parsing_errors=0` |

Raw outputs: `docs/qa/evidence/scans/terraform-fmt.log`, `terraform-init.log`, `terraform-validate.log`, `tflint.json`, `tflint-init.log`, `checkov.json`.

## TFLint finding (not suppressed, not fixed)

| Severity | Component | Finding | Exploitability | Fix | Decision |
| --- | --- | --- | --- | --- | --- |
| `info` | `environments/dev/redis.tf:15`, `aws_elasticache_replication_group.application` | `"default.redis7" is default parameter group. You cannot edit it.` | Low: configuration cannot be tuned, not directly exploitable | Create and reference a custom Redis 7 parameter group | Out of scope for S1; reported, not suppressed |

Checkov's 14 skipped checks are pre-existing documented suppressions in the Terraform; none were added by this change.

## Not claimed

- No `terraform apply`, deployment, or live WAF enforcement.
- No CAPTCHA/Challenge/Bot Control rules; only rate-based blocking.
- No application-level rate limiting and no new dependency.
