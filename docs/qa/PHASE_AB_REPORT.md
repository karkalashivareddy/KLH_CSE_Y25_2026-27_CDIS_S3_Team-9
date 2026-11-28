# Phase A/B Report — Audit and Specification

Branch: `feat/frontend-redesign`  
Scope: Phase A baseline, Phase B specification and traceability, followed by the Phase C shell/foundation work that made the specification executable.

## 1. What changed

- Captured the pre-redesign baseline in `docs/qa/BASELINE.md` and the 38-row UI defect register in `docs/ui-redesign/AUDIT.md`.
- Wrote `docs/qa/SPEC.md` before production changes, with the route map, content honesty rules, CSP constraints, accessibility targets and verification plan.
- Wrote `docs/qa/TRACEABILITY.md` with 63 requirement rows, each carrying an implementation location, test, evidence command and status.
- Added `docs/qa/BACKEND_ISSUES.md` so backend/API observations are logged without changing the backend or API contract.
- Built the Phase C shell/foundation: design tokens, self-hosted fonts, CSP-safe `theme-init.js`, theme/motion providers, landmarks, focus-visible styles, reduced-motion support and a deterministic contrast checker.

## 2. Real gate numbers

| Gate | Observed result | Source |
|---|---|---|
| `npm ci` | 231 packages, 0 vulnerabilities | `docs/qa/BASELINE.md` |
| Baseline `npm run lint` | exit 0 | `docs/qa/BASELINE.md` |
| Baseline `npm run typecheck` | exit 0 | `docs/qa/BASELINE.md` |
| Baseline `npm test` | 21 tests passed in 6 files | `docs/qa/BASELINE.md` |
| Baseline `npm run build` | exit 0, 93.75 kB gzip JS | `docs/qa/BASELINE.md` |
| Baseline full-stack E2E | 1 failed, 2 skipped because API unreachable (`ECONNREFUSED` / 502) | `docs/qa/BASELINE.md` |
| Baseline screenshots | 102 PNGs across 18 routes at 3 viewports, light and dark | `docs/qa/screenshots/before/` |
| Phase C `npm test` | 56 tests passed in 22 files | `docs/qa/evidence/phase-c-shell/test.log` |
| Phase C `npm run check:contrast` | 54 pairs, 0 failures | `docs/qa/evidence/phase-c-shell/contrast.log` |
| Phase C `npm run build` | exit 0, 98.32 kB gzip initial JS | `docs/qa/evidence/phase-c-shell/build.log` |
| Phase C `npm audit` | 0 vulnerabilities | `docs/qa/evidence/phase-c-shell/audit.log` |

Docker Compose config validated successfully, but the Docker daemon was unavailable, so full-stack E2E, Nginx CSP headers and ZAP remain `BLOCKED locally / CI required`.

## 3. Defects fixed and open

Fixed in the audited/foundation scope:

- No dark theme existed; added tinted dark/light tokens, CSP-safe theme initialization and a visible theme control.
- No reduced-motion/pause control existed; added motion preferences, a persisted pause control and CSS-only visual animation fallbacks.
- Inline-style animation approaches were replaced with CSS classes/keyframes and an SVG `stroke-dashoffset` progress line so `style-src 'self'` remains strict.
- Contrast gaps were found and corrected in both themes; the checker now guards 54 pairs.
- Missing landmarks, skip link and visible focus targets were added to the shell.

Open / blocked:

- Full-stack shopper E2E and Nginx header verification require Docker.
- Firefox/WebKit browser binaries are not installed locally.
- Baseline Lighthouse best-practice and console defects were carried into the redesign backlog; final Lighthouse remains a CI gate, not a local pass.

## 4. Traceability progress

- Phase B created all 63 rows with no empty cells.
- Phase C marked 21 foundation rows `Pass` after observed unit, contrast, build and audit evidence.
- The remaining rows were explicitly kept `Planned` or `Blocked` until real Phase D evidence existed; no blocked check was converted to a pass.

## 5. Next step

Use `docs/qa/SPEC.md` as the implementation contract, preserve the route/auth/API map, and complete Phases C and D with the parallel workers under strict file ownership. The final handoff is recorded in `docs/qa/PHASE_D_FINAL_REPORT.md`.
