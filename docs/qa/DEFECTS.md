# Defect Register

Authoritative baseline defect register: `docs/ui-redesign/AUDIT.md` (38 rows, D01–D38). This file tracks defects discovered or confirmed during the zero-defect protocol. No defects have been fixed yet because implementation has not started.

## Carried-in baseline defects

| ID | Severity | Where | Repro | Expected vs actual | Root cause | Planned fix | Regression test | Commit |
|---|---|---|---|---|---|---|---|---|
| D01 | high | `vite.config.ts`, `App.tsx` | `npm run build` | Expected ≤ 180 kB gzip initial JS; actual 310.29 kB raw / 93.75 kB gzip single chunk | All routes statically imported | `React.lazy` route chunks + lazy animation chunk | Build budget assertion | pending |
| D02 | high | `styles.css` | Inspect `:root`; toggle theme | Expected tokens, dark/light and reduced motion; actual hard-coded colours and none of those | No token layer | `tokens.css`, `base.css`, theme provider | Contrast script + theme snapshots | pending |
| D03 | high | `styles.css`, `index.html` | Network trace | Expected self-hosted fonts; actual referenced font families never loaded | No font files | `@fontsource-variable/*`, preload above-fold files | Network/test audit | pending |
| D04 | high | `api.ts` | Navigate during catalog request | Expected abort on unmount/query change; actual request continues | Only health uses `AbortSignal` | Add `signal` to all reads | Vitest abort assertions | pending |
| D05 | high | `catalog.tsx`, `orders.tsx`, `cart.tsx` | React StrictMode double mount | Expected one request per intent; actual duplicate effects | No cleanup/active guards | `AbortController` + active flags | StrictMode call-count test | pending |
| D06 | high | `cart.tsx` | Type quantity `12` | Expected one PATCH on commit; actual PATCH on every keystroke | `onChange` calls `update()` directly | Commit on blur/Enter with sequence guard | Vitest typing test | pending |
| D08 | blocker | `orders.tsx` | Checkout fails, then retry corrected lines | Expected new idempotency key per attempt and single POST; actual key reused and no in-flight guard | `useRef` key generated once per mount | Rotate key per attempt + `submitRef` guard | Vitest retry/double-submit test | pending |
| D09 | high | `orders.tsx` | Open `/admin/orders` before load | Expected loading skeleton; actual false empty message | No loading state | Explicit loading/error/retry states | Component initial-paint test | pending |
| D10 | high | `orders.tsx` | Cart request returns 503, open checkout | Expected error + Retry; actual “Nothing to check out” | Cart error ignored | Distinguish error from empty | Component 503 test | pending |
| D16–D25 | medium | Shell/a11y/UX | See `AUDIT.md` | Expected landmarks, skip link, focus, 404, titles, friendly errors; actual missing or incorrect | See audit rows | Add shell, focus management, 404, title hook, error mapper | axe + Vitest + Playwright | pending |
| D26–D27 | low | Formatting | Compare catalog/cart/orders | Expected consistent currency/date; actual mixed `$25.00 USD` / `USD 25.00` and locale-dependent dates | No formatting helpers | `Intl` helpers with fixed zone | Snapshot tests | pending |
| D29–D32 | medium | Security/types | Inspect CSP and casts | Expected unchanged CSP and validated payloads; actual broad CSP gaps and unchecked JSON | Minimal policy / compile-time casts | Keep header, add runtime guards, fail fast on cross-origin config | Header assertion + malformed JSON test | pending |
| D33–D38 | low–medium | Tests/motion/code | Run suite and view shimmer | Expected cleanup, mobile/a11y coverage, reduced motion, accessible dialogs; actual gaps | See audit rows | Add sweep specs, guards, modal primitive, split context | New Playwright/Vitest specs | pending |

## New defects found during implementation

None yet. Add rows here immediately when a phase sweep finds a defect; do not mark a defect fixed until its regression test and commit hash are recorded.
