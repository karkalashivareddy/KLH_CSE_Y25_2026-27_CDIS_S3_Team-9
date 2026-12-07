# CloudResilience repository instructions

Follow [the master specification](docs/implementation/CLOUDRESILIENCE_MASTER_SPECIFICATION.md). Resume from [the execution tracker](docs/implementation/MASTER_EXECUTION_TRACKER.md) and reconcile verified behavior with [release status](docs/CURRENT_RELEASE_STATUS.md). Preserve existing work, approved design and full scope. Test business invariants and live workflows before marking a gate verified. Keep fixture and recovery mutations isolated from normal demo data.

## Execution and release rules

- Read the latest checkpoint first and continue its next actionable item; do not repeat completed audits or replace the tracker with another plan.
- Mark a requirement `VERIFIED` only with fresh evidence from the current working tree and the environment appropriate to that requirement. Keep mocked UI tests distinct from real API/database/browser integration.
- Treat generated fictional product visualizations and licensed representative product-type photos as distinct media classes. Never describe them as exact-model or manufacturer photography without SKU-level semantic review.
- Keep source masters and temporary acquisition/review artifacts out of release packaging unless they are explicitly curated. Preserve them locally; do not delete owner work to clean the tree.
- Run mutating commerce and recovery tests only against isolated synthetic databases and services. Never apply candidate migrations to the primary customer database without explicit authorization.
- Preserve security, CSP, accessibility, performance and test thresholds. Do not hide failures with skips, relaxed assertions or unsupported claims.
- Monitor system load during verification. Prefer bounded workers and avoid overlapping CPU- or memory-heavy test/build jobs; if a run is interrupted for machine health, record it as incomplete rather than passing.
- Do not commit or push until mandatory release gates are genuinely closed and the owner explicitly authorizes release. Never claim remote CI passed without a successful workflow on the candidate commit.
