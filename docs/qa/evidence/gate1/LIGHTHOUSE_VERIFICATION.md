# Lighthouse verification — 5-run mobile median (Step 2)

**Executed:** 2026-11-30 on `feat/mongodb-premium-redesign` @ `eca7ac3` (production build of `b402b5f` LCP work plus the Step 1 E2E test fix).
**Command:** `node scripts/run-lighthouse-median.mjs http://127.0.0.1:4320 --routes=/,/platform,/catalog --runs=5`
**Tooling:** existing cached Lighthouse + chrome-launcher (resolved from npm cache); **no new dependency installed**. Runner: `apps/web/scripts/run-lighthouse-median.mjs`.
**Preset:** mobile, 390×844 @3x, simulate throttling with default mobile network/CPU. One Chrome instance, sequential runs, one route at a time.
**Raw evidence:** `docs/qa/evidence/gate1/lighthouse-median/` (15 LHR JSON files, `median-summary.json`, `median-summary.md`).

## Environment / noise controls

- Target: detached Vite preview on `127.0.0.1:4320`; verified it served the fresh build (`index-CL26tFnO.js`, CSS `index-DJGYeTzt.css`) before measurement.
- No orphaned headless Chrome runners were found. The interactive Chrome processes, Docker Desktop, ProtonVPN and Spotify belong to the user's session and were **left running** — they were not killed without approval, so some noise remains.
- Measurement instability is visible in the data itself: `/catalog` LCP spans 1002–2907 ms and `/platform` TBT spans 63–566 ms across identical runs on one commit.

## Results (median, min, max from 5 runs)

| Route | Metric | Median | Min | Max | Spread | Target | Verdict |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| `/` | Performance | 75 | 69 | 84 | 15 | ≥ 90 | **FAIL** |
| `/` | LCP | 3787.5 ms | 3535.3 ms | 3955.4 ms | 420.1 ms | ≤ 2500 ms | **FAIL** |
| `/` | TBT | 605.7 ms | 25.0 ms | 773.6 ms | 748.6 ms | ≤ 200 ms | **FAIL** |
| `/` | CLS | 0.000 | 0.000 | 0.002 | 0.002 | ≤ 0.1 | PASS |
| `/platform` | Performance | 90 | 75 | 94 | 19 | ≥ 90 | median meets target; spread 19 → **NOT VERIFIED / CI required** |
| `/platform` | LCP | 3456.2 ms | 3030.3 ms | 3737.4 ms | 707.1 ms | ≤ 2500 ms | **FAIL** |
| `/platform` | TBT | 111.0 ms | 63.0 ms | 566.0 ms | 503.0 ms | ≤ 200 ms | median meets target; spread 503 → **NOT VERIFIED / CI required** |
| `/platform` | CLS | 0.000 | 0.000 | 0.000 | 0.000 | ≤ 0.1 | PASS |
| `/catalog` | Performance | 95 | 91 | 97 | 6 | ≥ 90 | PASS (median and range both meet target) |
| `/catalog` | LCP | 2849.7 ms | 1002.5 ms | 2907.2 ms | 1904.7 ms | ≤ 2500 ms | **FAIL** |
| `/catalog` | TBT | 34.0 ms | 11.0 ms | 389.2 ms | 378.2 ms | ≤ 200 ms | median meets target; spread 378 → **NOT VERIFIED / CI required** |
| `/catalog` | CLS | 0.000 | 0.000 | 0.000 | 0.000 | ≤ 0.1 | PASS |

## Honest conclusion

- **No overall Lighthouse PASS is claimed.** LCP fails its 2500 ms target on all three measured routes, and the home route also fails Performance and TBT on median.
- Medians that meet a target are downgraded to **NOT VERIFIED** where the run-to-run spread is large (`/platform` Performance/TBT, `/platform`/`/catalog` LCP outliers, `/catalog` TBT). Only `/` CLS, `/platform` CLS, `/catalog` CLS and `/catalog` Performance have both a passing median and a tight range.
- INP remains **BLOCKED locally / CI required**: a lab-only run has no user-interaction trace.
- These are local measurements on a shared Windows host with a noisy CPU, not field data. Hosted CI / field metrics are required before any performance gate is called PASS.
