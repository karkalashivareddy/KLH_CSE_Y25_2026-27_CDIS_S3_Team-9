# Codex final validation matrix

> Historical matrix superseded by [`CODEX_FINAL_ACCEPTANCE_MATRIX.md`](CODEX_FINAL_ACCEPTANCE_MATRIX.md). Results in this file reflect an earlier attempt and are not the final execution evidence.

Date: 2026-12-01  
Branch: `feat/mongodb-premium-redesign`  
Starting HEAD: `b932a947ededdccd1d209f85e7c2ff4cba849087`  
No commit, push, merge, PR, deployment, or cloud operation was performed.

| Area | Command/evidence | Result | Notes |
| --- | --- | --- | --- |
| Frontend lint | `cd apps/web; npm run lint` | PASS | Exit 0 after current source changes. |
| Frontend TypeScript | `cd apps/web; npm run typecheck` | PASS | Exit 0 after current source changes. |
| Frontend unit tests | `cd apps/web; npm test` | PASS | 31 files, 102 tests. A stale lazy-route assertion was corrected to wait up to 5 seconds for the actual hero heading. |
| Frontend build | `cd apps/web; npm run build` | PASS | Vite production build completed. |
| CSP | `cd apps/web; npm run check:csp` | PASS | Re-run after final build; scanned 118 source files and built output. |
| Bundle budget | `cd apps/web; npm run check:bundle` | PASS | Re-run after final build; initial route JavaScript gzip 97,630 bytes; budget 184,320 bytes. |
| Frontend dependency audit | `cd apps/web; npm audit` | PASS | Initial scan found critical `cross-spawn` issue. `npm audit fix` updated the lock-resolved dependency to 7.1.2; subsequent audit reports 0 vulnerabilities. |
| HCL visitor-copy search | `rg -n "HCL|HashiCorp Configuration Language" apps/web/src apps/web/index.html` | PASS | No matches; Terraform configuration is preserved. |
| Compose syntax | Python `yaml.safe_load` for `compose.yaml` | PASS | Syntax parse only; Docker Compose schema/engine validation not run. |
| Git whitespace | `git diff --check` | PASS | No whitespace errors after documentation and code updates. |
| Backend Maven verify | `cd apps/api; .\mvnw.cmd -o -B verify`; retry `& '<local Maven bin>\mvn.cmd' -o -B -Dmaven.repo.local=C:\Users\karka\.m2\repository verify` | BLOCKED | First attempt could not create the configured `C:\.m2\repository`; retries parsed the `-Dmaven.repo.local` argument as a Maven plugin prefix. No backend tests executed. |
| MongoDB integration | Testcontainers / replica set | NOT RUN | Docker CLI is unavailable. No MongoDB service/topology exists in Compose. |
| Docker Compose validation | `docker compose config` | NOT RUN | `docker.exe` unavailable in PATH. No containers were started, stopped, or removed. |
| Playwright (Chromium, Firefox, WebKit) | `npm run test:e2e` | NOT RUN | No browser E2E command was executed in this pass. |
| Responsive and accessibility browser sweep | Prior evidence in `docs/qa/evidence/gate1/` | NOT RE-RUN | Existing OpenCode report claims Chromium sweeps; Firefox/WebKit and current-head hosted evidence are not verified here. |
| Lighthouse | Existing `docs/qa/evidence/gate1/lighthouse-median/median-summary.md` | FAIL | No new run: the documented three-attempt allowance is exhausted. `/` median performance 86, LCP 3095.726 ms, TBT 356 ms; `/platform` LCP 3023.390 ms. `/catalog` medians meet stated targets. |
| Terraform fmt/validate | `terraform fmt -check -recursive`, `terraform validate` | NOT RUN | Terraform CLI unavailable in PATH. No apply/destroy or cloud provisioning performed. |
| Gitleaks / OSV / container / IaC scans | Existing OpenCode report and CI workflow | NOT VERIFIED | This local pass only ran npm audit; hosted CI evidence for the current working tree is unavailable. |
| Data migration / reconciliation | None | NOT RUN | PostgreSQL remains the active source of truth. No source or destination data was modified. |

## Status semantics

PASS means a command executed successfully in this checkout. BLOCKED means the command did not complete due to an environment/configuration limitation. NOT RUN means no execution was attempted. Historical reports are not treated as current-head verification.
