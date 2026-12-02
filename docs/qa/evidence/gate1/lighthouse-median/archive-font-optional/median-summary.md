# Lighthouse mobile verification — 5 runs per route

Base: `http://127.0.0.1:4320` · preset: Lighthouse mobile: 390x844 @3x, simulate throttling, default mobile network/CPU · generated 2026-11-30T17:08:28.408Z

| Route | Metric | Median | Min | Max | Spread | Target | Verdict (median) |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| http://127.0.0.1:4320/ | performance | 65.000 | 64.000 | 74.000 | 10.000 | >= 90 | FAIL |
| http://127.0.0.1:4320/ | largest-contentful-paint | 3767.580 | 2972.098 | 3829.967 | 857.869 | <= 2500ms | FAIL |
| http://127.0.0.1:4320/ | total-blocking-time | 1209.000 | 582.383 | 1310.676 | 728.293 | <= 200ms | FAIL |
| http://127.0.0.1:4320/ | cumulative-layout-shift | 0.013 | 0.000 | 0.013 | 0.013 | <= 0.1 | PASS |

Raw per-run LHR files: `docs/qa/evidence/gate1/lighthouse-median/`.
